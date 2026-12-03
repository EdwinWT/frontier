import { createBoard, buildGraph, createPorts } from './board.js'

export const PLAYER_COLORS = ['#d32f2f', '#1976d2', '#ef8f00', '#298647']
export const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore']
export const COSTS = {
  road: { wood: 1, brick: 1 },
  settlement: { wood: 1, brick: 1, sheep: 1, wheat: 1 },
  city: { wheat: 2, ore: 3 },
}
const emptyHand = () => Object.fromEntries(RESOURCES.map((r) => [r, 0]))
const graphs = new WeakMap()

// Derived geometry stays outside JSON-safe game state.
export function getGraph(state) {
  if (!graphs.has(state.hexes)) graphs.set(state.hexes, buildGraph(state.hexes))
  return graphs.get(state.hexes)
}

export function createGame(playerCount = 4) {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 4)
    throw new Error('Choose between 2 and 4 players')
  const hexes = createBoard()
  return {
    hexes,
    ports: createPorts(hexes),
    players: Array.from({ length: playerCount }, (_, id) => ({ id, resources: emptyHand() })),
    bank: Object.fromEntries(RESOURCES.map((r) => [r, 19])),
    settlements: {},
    roads: {},
    phase: 'setup',
    setupIndex: 0,
    setupStep: 'settlement',
    lastSettlement: null,
    turn: 0,
    turnStep: 'roll',
    dice: null,
    robber: hexes.find((h) => h.resource === 'desert').id,
    discards: {},
    victims: [],
    winner: null,
    tradeOffer: null,
    notice: 'Place your first settlement on a highlighted intersection.',
  }
}

export function setupOrder(n) {
  const forward = [...Array(n).keys()]
  return [...forward, ...[...forward].reverse()]
}
export function currentPlayerId(state) {
  return state.phase === 'setup' ? setupOrder(state.players.length)[state.setupIndex] : state.turn
}
export function score(state, player) {
  return Object.values(state.settlements).reduce(
    (n, s) => n + (s.player === player ? (s.type === 'city' ? 2 : 1) : 0),
    0,
  )
}
export function canAfford(state, type) {
  const hand = state.players[currentPlayerId(state)].resources
  return Object.entries(COSTS[type]).every(([r, n]) => hand[r] >= n)
}
const canBuild = (state) => state.phase === 'play' && state.turnStep === 'build'

export function availablePorts(state, player) {
  return (state.ports ?? []).filter((port) =>
    port.vertices.some((vertex) => state.settlements[vertex]?.player === player),
  )
}

export function bankTradeRatios(state, player, resource) {
  const ports = availablePorts(state, player)
  return [
    4,
    ...(ports.some((port) => port.resource === null) ? [3] : []),
    ...(ports.some((port) => port.resource === resource) ? [2] : []),
  ]
}

// Count complete exchange bundles; the same validation powers the menu and engine.
export function canBankTrade(state, player, give, request) {
  if (!canBuild(state) || player !== state.turn || !state.players[player]) return false
  if (
    !give ||
    !request ||
    [give, request].some(
      (cards) =>
        Object.keys(cards).some((r) => !RESOURCES.includes(r)) ||
        RESOURCES.some((r) => !Number.isSafeInteger(cards[r] ?? 0) || (cards[r] ?? 0) < 0),
    )
  )
    return false
  if (
    RESOURCES.some(
      (r) =>
        (give[r] ?? 0) > state.players[player].resources[r] ||
        (request[r] ?? 0) > state.bank[r] ||
        (give[r] && request[r]),
    )
  )
    return false
  const requested = RESOURCES.reduce((sum, r) => sum + (request[r] ?? 0), 0)
  if (!requested) return false
  let totals = new Set([0])
  for (const resource of RESOURCES) {
    const count = give[resource] ?? 0
    const bundles = Array.from({ length: count + 1 }, () => new Set())
    bundles[0].add(0)
    for (let cards = 1; cards <= count; cards++) {
      for (const ratio of bankTradeRatios(state, player, resource)) {
        if (cards >= ratio) {
          for (const units of bundles[cards - ratio]) bundles[cards].add(units + 1)
        }
      }
    }
    totals = new Set([...totals].flatMap((total) => [...bundles[count]].map((n) => total + n)))
  }
  return totals.has(requested)
}
// Offers depend only on the offering player's hand, never on opponents or the bank.
export function canOfferTrade(state, player, give, request) {
  if (!canBuild(state) || player !== state.turn || !state.players[player]) return false
  try {
    const offered = tradeCards(give)
    const requested = tradeCards(request)
    return RESOURCES.every(
      (r) => offered[r] <= state.players[player].resources[r] && !(offered[r] && requested[r]),
    )
  } catch {
    return false
  }
}

export function canAcceptTrade(state, player) {
  const offer = state.tradeOffer
  return Boolean(
    canBuild(state) &&
    offer &&
    offer.player === state.turn &&
    Number.isInteger(player) &&
    state.players[player] &&
    player !== offer.player &&
    RESOURCES.every(
      (r) =>
        state.players[player].resources[r] >= offer.request[r] &&
        state.players[offer.player].resources[r] >= offer.give[r],
    ),
  )
}

function tradeCards(cards) {
  if (
    !cards ||
    typeof cards !== 'object' ||
    Array.isArray(cards) ||
    Object.keys(cards).some((r) => !RESOURCES.includes(r)) ||
    RESOURCES.some((r) => !Number.isSafeInteger(cards[r] ?? 0) || (cards[r] ?? 0) < 0) ||
    !RESOURCES.some((r) => cards[r] > 0)
  )
    throw new Error('Select positive whole card quantities on both sides of the trade')
  return Object.fromEntries(RESOURCES.map((r) => [r, cards[r] ?? 0]))
}
const pieceCount = (state, player, type) =>
  type === 'road'
    ? Object.values(state.roads).filter((p) => p === player).length
    : Object.values(state.settlements).filter((s) => s.player === player && s.type === type).length
function hasRoad(state, vertex, player) {
  return [...getGraph(state).edges.values()].some(
    (e) => (e.a === vertex || e.b === vertex) && state.roads[e.id] === player,
  )
}
export function legalSettlementVertices(state) {
  const setup = state.phase === 'setup' && state.setupStep === 'settlement'
  const player = currentPlayerId(state)
  if (!setup && (!canBuild(state) || !canAfford(state, 'settlement'))) return []
  if (pieceCount(state, player, 'settlement') >= 5) return []
  return [...getGraph(state).vertices.values()]
    .filter(
      (v) =>
        !state.settlements[v.id] &&
        [...v.neighbors].every((n) => !state.settlements[n]) &&
        (setup || hasRoad(state, v.id, player)),
    )
    .map((v) => v.id)
}
export function legalRoadEdges(state) {
  const setup = state.phase === 'setup' && state.setupStep === 'road'
  const player = currentPlayerId(state)
  if (!setup && (!canBuild(state) || !canAfford(state, 'road'))) return []
  if (pieceCount(state, player, 'road') >= 15) return []
  const connects = (vertex) => {
    const building = state.settlements[vertex]
    // Opponents block continuation through their intersection.
    return building ? building.player === player : hasRoad(state, vertex, player)
  }
  return [...getGraph(state).edges.values()]
    .filter(
      (e) =>
        !Object.hasOwn(state.roads, e.id) &&
        (setup
          ? e.a === state.lastSettlement || e.b === state.lastSettlement
          : connects(e.a) || connects(e.b)),
    )
    .map((e) => e.id)
}
export function legalCityVertices(state) {
  const player = currentPlayerId(state)
  if (!canBuild(state) || !canAfford(state, 'city') || pieceCount(state, player, 'city') >= 4)
    return []
  return Object.entries(state.settlements)
    .filter(([, s]) => s.player === player && s.type === 'settlement')
    .map(([id]) => id)
}
function exchange(state, player, changes) {
  const hand = { ...state.players[player].resources }
  const bank = { ...state.bank }
  for (const [r, amount] of Object.entries(changes)) {
    hand[r] += amount
    bank[r] -= amount
    if (hand[r] < 0 || bank[r] < 0) throw new Error('Not enough resources')
  }
  return {
    ...state,
    bank,
    players: state.players.map((p) => (p.id === player ? { ...p, resources: hand } : p)),
  }
}
function pay(state, type) {
  return exchange(
    state,
    currentPlayerId(state),
    Object.fromEntries(Object.entries(COSTS[type]).map(([r, n]) => [r, -n])),
  )
}
function checkWinner(state) {
  return score(state, state.turn) >= 10
    ? {
        ...state,
        phase: 'finished',
        winner: state.turn,
        notice: `Player ${state.turn + 1} wins with 10 building points!`,
      }
    : state
}
function produce(state, total) {
  const claims = state.players.map(() => emptyHand())
  for (const [vertex, building] of Object.entries(state.settlements)) {
    for (const id of getGraph(state).vertices.get(vertex).hexes) {
      const hex = state.hexes.find((h) => h.id === id)
      if (hex.number === total && hex.id !== state.robber && hex.resource !== 'desert') {
        claims[building.player][hex.resource] += building.type === 'city' ? 2 : 1
      }
    }
  }
  for (const r of RESOURCES) {
    const recipients = claims
      .map((hand, id) => ({ id, amount: hand[r] }))
      .filter((p) => p.amount > 0)
    const needed = recipients.reduce((n, p) => n + p.amount, 0)
    // Short supply: no payout to multiple claimants; a sole claimant gets what remains.
    if (needed > state.bank[r] && recipients.length > 1) continue
    for (const { id, amount } of recipients)
      state = exchange(state, id, { [r]: Math.min(amount, state.bank[r]) })
  }
  return state
}

// Resolved random outcomes come from the controller so reducers remain deterministic.
// A future online server must generate outcomes itself rather than trust clients.
export function applyAction(state, action) {
  const player = currentPlayerId(state)
  switch (action.type) {
    case 'PLACE_SETTLEMENT': {
      if (!legalSettlementVertices(state).includes(action.vertex))
        throw new Error('Illegal settlement spot or insufficient resources')
      let next = state.phase === 'setup' ? state : pay(state, 'settlement')
      if (state.phase === 'setup' && state.setupIndex >= state.players.length) {
        const grant = emptyHand()
        for (const id of getGraph(state).vertices.get(action.vertex).hexes) {
          const hex = state.hexes.find((h) => h.id === id)
          if (hex.resource !== 'desert') grant[hex.resource]++
        }
        next = exchange(next, player, grant)
      }
      next = {
        ...next,
        settlements: { ...next.settlements, [action.vertex]: { player, type: 'settlement' } },
        notice: `Player ${player + 1} built a settlement.`,
      }
      return state.phase === 'setup'
        ? { ...next, setupStep: 'road', lastSettlement: action.vertex }
        : checkWinner(next)
    }
    case 'PLACE_ROAD': {
      if (!legalRoadEdges(state).includes(action.edge))
        throw new Error('Illegal road spot or insufficient resources')
      const next = state.phase === 'setup' ? state : pay(state, 'road')
      const roads = { ...next.roads, [action.edge]: player }
      if (state.phase !== 'setup')
        return { ...next, roads, notice: `Player ${player + 1} built a road.` }
      const setupIndex = state.setupIndex + 1
      const done = setupIndex === state.players.length * 2
      return {
        ...next,
        roads,
        setupIndex,
        setupStep: 'settlement',
        lastSettlement: null,
        phase: done ? 'play' : 'setup',
        notice: done ? 'Setup complete. Player 1 rolls first.' : 'Place your next settlement.',
      }
    }
    case 'UPGRADE_CITY': {
      if (!legalCityVertices(state).includes(action.vertex))
        throw new Error('Choose your own settlement and pay 2 wheat + 3 ore')
      return checkWinner({
        ...pay(state, 'city'),
        settlements: { ...state.settlements, [action.vertex]: { player, type: 'city' } },
        notice: `Player ${player + 1} built a city.`,
      })
    }
    case 'ROLL_DICE': {
      if (state.phase !== 'play' || state.turnStep !== 'roll')
        throw new Error('You can only roll once at the start of your turn')
      if (
        !Array.isArray(action.dice) ||
        action.dice.length !== 2 ||
        action.dice.some((d) => !Number.isInteger(d) || d < 1 || d > 6)
      )
        throw new Error('Invalid dice')
      const total = action.dice[0] + action.dice[1]
      const next = {
        ...state,
        dice: [...action.dice],
        turnStep: 'build',
        notice: `Rolled ${total}. Resources distributed to eligible buildings.`,
      }
      if (total !== 7) return produce(next, total)
      const discards = {}
      for (const p of state.players) {
        const count = Object.values(p.resources).reduce((a, b) => a + b, 0)
        if (count > 7) discards[p.id] = Math.floor(count / 2)
      }
      return {
        ...next,
        discards,
        turnStep: Object.keys(discards).length ? 'discard' : 'robber',
        notice: 'Seven! Resolve discards, then move the robber.',
      }
    }
    case 'DISCARD': {
      if (
        state.phase !== 'play' ||
        state.turnStep !== 'discard' ||
        !Object.hasOwn(state.discards, action.player)
      )
        throw new Error('This player does not need to discard')
      const cards = action.resources
      const invalidCards =
        !cards ||
        Object.keys(cards).some((r) => !RESOURCES.includes(r)) ||
        RESOURCES.some((r) => !Number.isInteger(cards[r] ?? 0) || (cards[r] ?? 0) < 0)
      if (
        invalidCards ||
        Object.values(cards).reduce((a, b) => a + b, 0) !== state.discards[action.player]
      ) {
        throw new Error('Select exactly the required number of cards')
      }
      const next = exchange(
        state,
        Number(action.player),
        Object.fromEntries(Object.entries(cards).map(([r, n]) => [r, -n])),
      )
      const discards = { ...state.discards }
      delete discards[action.player]
      return { ...next, discards, turnStep: Object.keys(discards).length ? 'discard' : 'robber' }
    }
    case 'MOVE_ROBBER': {
      if (
        state.phase !== 'play' ||
        state.turnStep !== 'robber' ||
        action.hex === state.robber ||
        !state.hexes.some((h) => h.id === action.hex)
      )
        throw new Error('Move the robber to a different hex')
      const victims = [
        ...new Set(
          Object.entries(state.settlements)
            .filter(
              ([id, s]) =>
                s.player !== player &&
                getGraph(state).vertices.get(id).hexes.includes(action.hex) &&
                Object.values(state.players[s.player].resources).some((n) => n > 0),
            )
            .map(([, s]) => s.player),
        ),
      ]
      return {
        ...state,
        robber: action.hex,
        victims,
        turnStep: victims.length ? 'steal' : 'build',
        notice: victims.length
          ? 'Choose a neighboring player to steal a random card.'
          : 'Robber moved. You may build or end your turn.',
      }
    }
    case 'STEAL': {
      if (
        state.phase !== 'play' ||
        state.turnStep !== 'steal' ||
        !state.victims.includes(action.victim) ||
        !Number.isFinite(action.random) ||
        action.random < 0 ||
        action.random >= 1
      )
        throw new Error('Choose an eligible victim')
      const hand = state.players[action.victim].resources
      const cards = RESOURCES.flatMap((r) => Array(hand[r]).fill(r))
      const resource = cards[Math.floor(action.random * cards.length)]
      const next = exchange(exchange(state, action.victim, { [resource]: -1 }), player, {
        [resource]: 1,
      })
      return {
        ...next,
        victims: [],
        turnStep: 'build',
        notice: `Player ${player + 1} stole one card.`,
      }
    }
    case 'BANK_TRADE': {
      // Retain the original single-resource action shape for existing callers.
      const give = typeof action.give === 'string' ? { [action.give]: 4 } : action.give
      const request = action.request ?? { [action.receive]: 1 }
      if (!canBankTrade(state, player, give, request))
        throw new Error('Select a valid bank or port exchange with available resources')
      return {
        ...exchange(
          state,
          player,
          Object.fromEntries(RESOURCES.map((r) => [r, (request[r] ?? 0) - (give[r] ?? 0)])),
        ),
        notice: 'Traded selected cards with the bank.',
      }
    }
    case 'OFFER_TRADE': {
      if (!canOfferTrade(state, action.player, action.give, action.request))
        throw new Error('Offer cards you own and request different resources during the build step')
      const give = tradeCards(action.give)
      const request = tradeCards(action.request)
      return {
        ...state,
        tradeOffer: { player, give, request },
        notice: `Player ${player + 1} offered a trade to all players.`,
      }
    }
    case 'CANCEL_TRADE': {
      if (!canBuild(state) || !state.tradeOffer || action.player !== state.tradeOffer.player)
        throw new Error('Only the offering player may cancel this trade')
      return { ...state, tradeOffer: null, notice: 'Trade offer canceled.' }
    }
    case 'ACCEPT_TRADE': {
      if (!canAcceptTrade(state, action.player))
        throw new Error('Trade unavailable: both players must have all required resources')
      const offer = state.tradeOffer
      const players = state.players.map((p) => {
        if (p.id !== offer.player && p.id !== action.player) return p
        const direction = p.id === offer.player ? 1 : -1
        return {
          ...p,
          resources: Object.fromEntries(
            RESOURCES.map((r) => [
              r,
              p.resources[r] + direction * (offer.request[r] - offer.give[r]),
            ]),
          ),
        }
      })
      return {
        ...state,
        players,
        tradeOffer: null,
        notice: `Player ${action.player + 1} accepted Player ${offer.player + 1}'s trade.`,
      }
    }
    case 'END_TURN': {
      if (!canBuild(state))
        throw new Error('Roll and finish pending actions before ending your turn')
      const turn = (state.turn + 1) % state.players.length
      return {
        ...state,
        turn,
        turnStep: 'roll',
        dice: null,
        tradeOffer: null,
        notice: `Player ${turn + 1}: roll the dice.`,
      }
    }
    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}
