import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  getGraph,
  applyAction,
  currentPlayerId,
  setupOrder,
  score,
  legalSettlementVertices,
  legalRoadEdges,
  legalCityVertices,
  RESOURCES,
  availablePorts,
  bankTradeRatios,
  canBankTrade,
  canOfferTrade,
  canAcceptTrade,
} from './engine.js'

function setup() {
  let state = createGame()
  while (state.phase === 'setup') {
    state =
      state.setupStep === 'settlement'
        ? applyAction(state, {
            type: 'PLACE_SETTLEMENT',
            vertex: legalSettlementVertices(state)[0],
          })
        : applyAction(state, { type: 'PLACE_ROAD', edge: legalRoadEdges(state)[0] })
  }
  return state
}
function fund(state, player, resources) {
  const old = state.players[player].resources
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === player ? { ...p, resources: { ...old, ...resources } } : p,
    ),
    bank: Object.fromEntries(
      RESOURCES.map((r) => [r, state.bank[r] + old[r] - (resources[r] ?? old[r])]),
    ),
  }
}
function conservation(state) {
  for (const r of RESOURCES) {
    assert.equal(state.bank[r] + state.players.reduce((n, p) => n + p.resources[r], 0), 19, r)
    assert.ok(state.bank[r] >= 0)
    for (const p of state.players) assert.ok(p.resources[r] >= 0)
  }
}
function productionFixture() {
  const state = createGame()
  const hex = state.hexes.find((h) => h.resource !== 'desert')
  const adjacent = [...getGraph(state).vertices.values()].filter((v) => v.hexes.includes(hex.id))
  return {
    ...state,
    phase: 'play',
    hexes: state.hexes.map((h) => ({ ...h, number: h.id === hex.id ? 6 : null })),
    settlements: {
      [adjacent[0].id]: { player: 0, type: 'settlement' },
      [adjacent[2].id]: { player: 1, type: 'city' },
    },
    testHex: hex,
  }
}

test('generation and setup: topology, snake order, distance, free pieces, starting resources', () => {
  for (let run = 0; run < 20; run++) {
    let state = createGame()
    assert.equal(getGraph(state).vertices.size, 54)
    assert.equal(getGraph(state).edges.size, 72)
    const seen = []
    while (state.phase === 'setup') {
      const player = currentPlayerId(state)
      seen.push(player)
      const before = { ...state.players[player].resources }
      const vertex = legalSettlementVertices(state)[0]
      const secondRound = state.setupIndex >= 4
      state = applyAction(state, { type: 'PLACE_SETTLEMENT', vertex })
      const expected = { ...before }
      if (secondRound)
        for (const id of getGraph(state).vertices.get(vertex).hexes) {
          const hex = state.hexes.find((h) => h.id === id)
          if (hex.resource !== 'desert') expected[hex.resource]++
        }
      assert.deepEqual(state.players[player].resources, expected)
      const edge = legalRoadEdges(state)[0]
      const occupied = { ...state, roads: { ...state.roads, [edge]: 0 } }
      assert.ok(!legalRoadEdges(occupied).includes(edge), 'player zero road is occupied')
      state = applyAction(state, { type: 'PLACE_ROAD', edge })
      conservation(state)
    }
    assert.deepEqual(seen, setupOrder(4))
    assert.equal(Object.keys(state.settlements).length, 8)
    assert.equal(Object.keys(state.roads).length, 8)
    for (const id of Object.keys(state.settlements))
      for (const neighbor of getGraph(state).vertices.get(id).neighbors)
        assert.ok(!state.settlements[neighbor])
    assert.equal(state.turnStep, 'roll')
    assert.equal(state.turn, 0)
  }
})

test('JSON round trip preserves playable state and rebuilds the graph', () => {
  const state = setup()
  const restored = JSON.parse(JSON.stringify(state))
  assert.deepEqual(restored, state)
  assert.equal(getGraph(restored).edges.size, 72)
  const next = applyAction(restored, { type: 'ROLL_DICE', dice: [1, 1] })
  assert.equal(next.turnStep, 'build')
})

test('turn flow rejects early building/end turn, invalid dice, and duplicate rolls', () => {
  let state = setup()
  assert.throws(() => applyAction(state, { type: 'END_TURN' }))
  assert.equal(legalRoadEdges(state).length, 0)
  assert.throws(() => applyAction(state, { type: 'ROLL_DICE', dice: [0, 8] }))
  state = applyAction(state, { type: 'ROLL_DICE', dice: [1, 1] })
  assert.throws(() => applyAction(state, { type: 'ROLL_DICE', dice: [2, 2] }))
  state = applyAction(state, { type: 'END_TURN' })
  assert.equal(state.turn, 1)
  assert.equal(state.dice, null)
  state = { ...state, turn: 3, turnStep: 'build' }
  assert.equal(applyAction(state, { type: 'END_TURN' }).turn, 0)
})

test('production pays all players, doubles cities, blocks robber hex, and preserves input', () => {
  const state = productionFixture()
  const snapshot = JSON.stringify(state)
  const next = applyAction(state, { type: 'ROLL_DICE', dice: [3, 3] })
  const r = state.testHex.resource
  assert.equal(next.players[0].resources[r], 1)
  assert.equal(next.players[1].resources[r], 2)
  assert.equal(next.bank[r], 16)
  assert.equal(JSON.stringify(state), snapshot)
  const blocked = applyAction(
    { ...state, robber: state.testHex.id },
    { type: 'ROLL_DICE', dice: [3, 3] },
  )
  assert.equal(blocked.players[0].resources[r], 0)
  assert.equal(blocked.players[1].resources[r], 0)
  conservation(next)
})

test('bank shortages skip shared claims and partially pay a sole claimant', () => {
  let state = productionFixture()
  const r = state.testHex.resource
  state = fund(state, 2, { [r]: 18 })
  let next = applyAction(state, { type: 'ROLL_DICE', dice: [3, 3] })
  assert.equal(next.players[0].resources[r], 0)
  assert.equal(next.players[1].resources[r], 0)
  const city = Object.entries(state.settlements).find(([, s]) => s.player === 1)
  state = { ...state, settlements: { [city[0]]: city[1] } }
  next = applyAction(state, { type: 'ROLL_DICE', dice: [3, 3] })
  assert.equal(next.players[1].resources[r], 1)
  conservation(next)
})

test('paid connected roads deduct cost, cannot overwrite, and stop at enemy buildings', () => {
  let state = { ...setup(), turnStep: 'build' }
  state = fund(state, 0, { wood: 4, brick: 4 })
  const snapshot = JSON.stringify(state)
  const edge = legalRoadEdges(state)[0]
  const next = applyAction(state, { type: 'PLACE_ROAD', edge })
  assert.equal(next.players[0].resources.wood, 3)
  assert.equal(next.players[0].resources.brick, 3)
  assert.equal(next.roads[edge], 0)
  assert.equal(JSON.stringify(state), snapshot)
  assert.throws(() => applyAction(next, { type: 'PLACE_ROAD', edge }))
  conservation(next)
  const graph = getGraph(state)
  const junction = [...graph.vertices.values()].find((v) => v.neighbors.size === 3)
  const incident = [...graph.edges.values()].filter(
    (e) => e.a === junction.id || e.b === junction.id,
  )
  const blocked = {
    ...state,
    roads: { [incident[0].id]: 0 },
    settlements: { [junction.id]: { player: 1, type: 'settlement' } },
  }
  assert.ok(!legalRoadEdges(blocked).includes(incident[1].id))
  const empty = { ...blocked, settlements: {} }
  assert.ok(legalRoadEdges(empty).includes(incident[1].id))
})

test('paid settlements require a road and distance; cities upgrade and return the settlement piece', () => {
  let state = { ...setup(), turnStep: 'build' }
  state = fund(state, 0, Object.fromEntries(RESOURCES.map((r) => [r, 6])))
  const graph = getGraph(state)
  const vertex = [...graph.vertices.values()].find(
    (v) => !state.settlements[v.id] && [...v.neighbors].every((n) => !state.settlements[n]),
  )
  const edge = [...graph.edges.values()].find((e) => e.a === vertex.id || e.b === vertex.id)
  state = { ...state, roads: { ...state.roads, [edge.id]: 0 } }
  assert.ok(legalSettlementVertices(state).includes(vertex.id))
  const withoutRoads = { ...state, roads: {} }
  assert.equal(legalSettlementVertices(withoutRoads).length, 0)
  const next = applyAction(state, { type: 'PLACE_SETTLEMENT', vertex: vertex.id })
  for (const r of ['wood', 'brick', 'sheep', 'wheat']) assert.equal(next.players[0].resources[r], 5)
  assert.equal(score(next, 0), 3)
  assert.ok(legalCityVertices(next).includes(vertex.id))
  const city = applyAction(next, { type: 'UPGRADE_CITY', vertex: vertex.id })
  assert.equal(city.players[0].resources.wheat, 3)
  assert.equal(city.players[0].resources.ore, 3)
  assert.equal(city.settlements[vertex.id].type, 'city')
  assert.equal(score(city, 0), 4)
  assert.throws(() => applyAction(city, { type: 'UPGRADE_CITY', vertex: vertex.id }))
  conservation(city)
})

test('insufficient funds and physical road/settlement/city limits reject building', () => {
  let state = { ...setup(), turnStep: 'build' }
  state = fund(state, 0, Object.fromEntries(RESOURCES.map((r) => [r, 0])))
  assert.equal(legalRoadEdges(state).length, 0)
  assert.equal(legalCityVertices(state).length, 0)
  state = fund(state, 0, Object.fromEntries(RESOURCES.map((r) => [r, 6])))
  const edges = [...getGraph(state).edges.keys()]
  assert.equal(
    legalRoadEdges({ ...state, roads: Object.fromEntries(edges.slice(0, 15).map((id) => [id, 0])) })
      .length,
    0,
  )
  const vertices = [...getGraph(state).vertices.keys()]
  assert.equal(
    legalCityVertices({
      ...state,
      settlements: Object.fromEntries(
        vertices
          .slice(0, 5)
          .map((id, i) => [id, { player: 0, type: i < 4 ? 'city' : 'settlement' }]),
      ),
    }).length,
    0,
  )
  assert.equal(
    legalSettlementVertices({
      ...state,
      settlements: Object.fromEntries(
        vertices.slice(0, 5).map((id) => [id, { player: 0, type: 'settlement' }]),
      ),
    }).length,
    0,
  )
})

test('seven requires exact discards, then robber movement and eligible weighted stealing', () => {
  let state = setup()
  state = fund(state, 0, Object.fromEntries(RESOURCES.map((r) => [r, r === 'wood' ? 9 : 0])))
  state = fund(state, 1, Object.fromEntries(RESOURCES.map((r) => [r, r === 'brick' ? 8 : 0])))
  for (const id of [2, 3]) state = fund(state, id, Object.fromEntries(RESOURCES.map((r) => [r, 0])))
  state = applyAction(state, { type: 'ROLL_DICE', dice: [3, 4] })
  assert.deepEqual(state.discards, { 0: 4, 1: 4 })
  assert.throws(() => applyAction(state, { type: 'END_TURN' }))
  assert.throws(() => applyAction(state, { type: 'DISCARD', player: 0, resources: { wood: 3 } }))
  assert.throws(() =>
    applyAction(state, { type: 'DISCARD', player: 0, resources: { wood: 4, ore: -1, wheat: 1 } }),
  )
  state = applyAction(state, { type: 'DISCARD', player: 0, resources: { wood: 4 } })
  assert.equal(state.turnStep, 'discard')
  state = applyAction(state, { type: 'DISCARD', player: 1, resources: { brick: 4 } })
  assert.equal(state.turnStep, 'robber')
  assert.throws(() => applyAction(state, { type: 'MOVE_ROBBER', hex: state.robber }))
  const enemyVertex = Object.entries(state.settlements).find(([, s]) => s.player === 1)[0]
  const hex = getGraph(state)
    .vertices.get(enemyVertex)
    .hexes.find((id) => id !== state.robber)
  state = applyAction(state, { type: 'MOVE_ROBBER', hex })
  assert.equal(state.turnStep, 'steal')
  assert.ok(state.victims.includes(1))
  assert.throws(() => applyAction(state, { type: 'STEAL', victim: 0, random: 0 }))
  state = applyAction(state, { type: 'STEAL', victim: 1, random: 0.99 })
  assert.equal(state.players[0].resources.brick, 1)
  assert.equal(state.players[1].resources.brick, 3)
  assert.equal(state.turnStep, 'build')
  conservation(state)
})

test('seven with small hands and no eligible victim proceeds to building', () => {
  let state = createGame()
  state = { ...state, phase: 'play' }
  state = applyAction(state, { type: 'ROLL_DICE', dice: [1, 6] })
  assert.equal(state.turnStep, 'robber')
  state = applyAction(state, {
    type: 'MOVE_ROBBER',
    hex: state.hexes.find((h) => h.id !== state.robber).id,
  })
  assert.equal(state.turnStep, 'build')
})

test('bank trade exchanges 4:1, rejects missing funds/supply, and preserves conservation', () => {
  let state = { ...setup(), turnStep: 'build' }
  state = fund(state, 0, { wood: 4 })
  const brick = state.players[0].resources.brick
  state = applyAction(state, { type: 'BANK_TRADE', give: 'wood', receive: 'brick' })
  assert.equal(state.players[0].resources.wood, 0)
  assert.equal(state.players[0].resources.brick, brick + 1)
  assert.throws(() => applyAction(state, { type: 'BANK_TRADE', give: 'wood', receive: 'brick' }))
  assert.throws(() => applyAction(state, { type: 'BANK_TRADE', give: 'brick', receive: 'brick' }))
  conservation(state)
  state = fund(state, 0, { wood: 4 })
  state = fund(state, 1, { ore: state.players[1].resources.ore + state.bank.ore })
  assert.throws(() => applyAction(state, { type: 'BANK_TRADE', give: 'wood', receive: 'ore' }))
})

test('ports occupy nine specified coastal locations with four generic ports and survive JSON serialization', () => {
  const state = createGame()
  const graph = getGraph(state)
  assert.equal(state.ports.length, 9)
  assert.equal(state.ports.filter((p) => p.resource === null).length, 4)
  assert.deepEqual(
    state.ports
      .filter((p) => p.resource)
      .map((p) => p.resource)
      .sort(),
    [...RESOURCES].sort(),
  )
  assert.equal(new Set(state.ports.flatMap((p) => p.vertices)).size, 18)
  const ordered = [...state.hexes].sort((a, b) => a.r - b.r || a.q - b.q)
  assert.deepEqual(
    state.ports.map((port) =>
      [
        ...new Set(
          port.vertices.flatMap((id) =>
            graph.vertices.get(id).hexes.map((hex) => ordered.findIndex((h) => h.id === hex) + 1),
          ),
        ),
      ].sort((a, b) => a - b),
    ),
    [[1], [4, 8], [8, 13], [17], [18, 19], [16, 19], [12], [3, 7], [2, 3]],
  )
  for (const port of state.ports) {
    const edge = graph.edges.get(port.id)
    assert.deepEqual(port.vertices, [edge.a, edge.b])
    const a = graph.vertices.get(edge.a)
    const b = graph.vertices.get(edge.b)
    assert.equal(a.hexes.filter((id) => b.hexes.includes(id)).length, 1)
  }
  // These three ports use the other coastal edge at the same two-hex junction.
  for (const [index, tile] of [
    [2, 13],
    [5, 16],
    [7, 7],
    [8, 2],
  ]) {
    const port = state.ports[index]
    const [a, b] = port.vertices.map((id) => graph.vertices.get(id))
    assert.deepEqual(
      a.hexes.filter((id) => b.hexes.includes(id)),
      [ordered[tile - 1].id],
    )
  }
  // Label backgrounds fit within the board viewBox, including their full padding.
  for (const port of state.ports) {
    const length = Math.hypot(port.x, port.y)
    assert.ok(Math.abs(port.x + (port.x / length) * 44) + 40 < 310)
    assert.ok(Math.abs(port.y + (port.y / length) * 44) + 15 < 265)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(state)).ports, state.ports)
})

test('players can offer resources nobody else holds, even when the bank has none', () => {
  let state = { ...createGame(), phase: 'play', turnStep: 'build' }
  state = fund(state, 0, { wood: 1, ore: 19 })
  const give = { wood: 1 }
  const request = { ore: 1 }
  assert.equal(state.bank.ore, 0)
  assert.equal(canOfferTrade(state, 0, give, request), true)
  assert.equal(canBankTrade(state, 0, give, request), false)
  const next = applyAction(state, { type: 'OFFER_TRADE', player: 0, give, request })
  for (const player of [1, 2, 3]) assert.equal(canAcceptTrade(next, player), false)
  assert.equal(canOfferTrade(state, 0, { brick: 1 }, request), false)
  assert.equal(canOfferTrade(state, 0, give, {}), false)
  assert.equal(canOfferTrade(state, 1, give, request), false)
})

test('port access requires an owned settlement or city, at either endpoint', () => {
  const state = createGame()
  const generic = state.ports.find((p) => p.resource === null)
  const wood = state.ports.find((p) => p.resource === 'wood')
  assert.deepEqual(availablePorts(state, 0), [])
  state.roads[wood.id] = 0
  assert.deepEqual(bankTradeRatios(state, 0, 'wood'), [4])
  state.settlements[generic.vertices[0]] = { player: 0, type: 'settlement' }
  state.settlements[wood.vertices[1]] = { player: 0, type: 'city' }
  assert.deepEqual(bankTradeRatios(state, 0, 'wood'), [4, 3, 2])
  assert.deepEqual(bankTradeRatios(state, 0, 'ore'), [4, 3])
  assert.deepEqual(availablePorts(state, 1), [])
  assert.equal(availablePorts(JSON.parse(JSON.stringify(state)), 0).length, 2)
})

test('bank selections validate port ratios, batches, ownership, supply, and turn gates', () => {
  let state = { ...createGame(), phase: 'play', turnStep: 'build' }
  state = fund(state, 0, { wood: 12, brick: 6 })
  assert.equal(canBankTrade(state, 0, { wood: 2 }, { ore: 1 }), false)
  assert.equal(canBankTrade(state, 0, { wood: 4 }, { ore: 1 }), true)
  const generic = state.ports.find((p) => p.resource === null)
  const wood = state.ports.find((p) => p.resource === 'wood')
  state.settlements[generic.vertices[0]] = { player: 0, type: 'settlement' }
  state.settlements[wood.vertices[1]] = { player: 0, type: 'city' }
  assert.equal(canBankTrade(state, 0, { wood: 2 }, { ore: 1 }), true)
  assert.equal(canBankTrade(state, 0, { brick: 3 }, { ore: 1 }), true)
  assert.equal(canBankTrade(state, 0, { wood: 4 }, { ore: 1 }), true)
  assert.equal(canBankTrade(state, 0, { wood: 4, brick: 3 }, { ore: 2, wheat: 1 }), true)
  for (const [give, request] of [
    [{ wood: 1 }, { ore: 1 }],
    [{ wood: 2 }, { ore: 2 }],
    [{ wood: 14 }, { ore: 7 }],
    [{ wood: 2 }, { wood: 1 }],
    [{ wood: -2 }, { ore: 1 }],
    [{ wood: 2.5 }, { ore: 1 }],
    [{ gold: 4 }, { ore: 1 }],
    [{}, {}],
  ]) {
    assert.equal(canBankTrade(state, 0, give, request), false)
    assert.throws(() => applyAction(state, { type: 'BANK_TRADE', give, request }))
  }
  assert.equal(canBankTrade(state, 1, { wood: 2 }, { ore: 1 }), false)
  assert.equal(canBankTrade({ ...state, turnStep: 'roll' }, 0, { wood: 2 }, { ore: 1 }), false)
  assert.equal(
    canBankTrade({ ...state, bank: { ...state.bank, ore: 0 } }, 0, { wood: 2 }, { ore: 1 }),
    false,
  )
  const next = applyAction(state, {
    type: 'BANK_TRADE',
    give: { wood: 4, brick: 3 },
    request: { ore: 2, wheat: 1 },
  })
  assert.equal(next.players[0].resources.wood, 8)
  assert.equal(next.players[0].resources.brick, 3)
  assert.equal(next.players[0].resources.ore, 2)
  assert.equal(next.players[0].resources.wheat, 1)
  assert.equal(state.players[0].resources.wood, 12)
  conservation(next)
})

test('ten building points ends the local game and disallows further actions', () => {
  let state = { ...createGame(), phase: 'play', turnStep: 'build' }
  state = fund(state, 0, { wheat: 2, ore: 3 })
  const ids = [...getGraph(state).vertices.keys()]
  state = {
    ...state,
    settlements: Object.fromEntries(
      ids.slice(0, 6).map((id, i) => [id, { player: 0, type: i < 3 ? 'city' : 'settlement' }]),
    ),
  }
  assert.equal(score(state, 0), 9)
  state = applyAction(state, { type: 'UPGRADE_CITY', vertex: ids[3] })
  assert.equal(state.phase, 'finished')
  assert.equal(state.winner, 0)
  assert.throws(() => applyAction(state, { type: 'END_TURN' }))
  assert.throws(() => applyAction(state, { type: 'ROLL_DICE', dice: [1, 1] }))
})

test('stealing samples cards rather than resource types and keeps the bank unchanged', () => {
  let state = { ...createGame(), phase: 'play', turnStep: 'steal', victims: [1] }
  state = fund(state, 1, { wood: 1, brick: 3 })
  const snapshot = JSON.stringify(state)
  for (const [random, expected] of [
    [0, 'wood'],
    [0.249, 'wood'],
    [0.25, 'brick'],
    [0.999, 'brick'],
  ]) {
    const next = applyAction(state, { type: 'STEAL', victim: 1, random })
    assert.equal(next.players[0].resources[expected], 1)
    assert.deepEqual(next.bank, state.bank)
    conservation(next)
  }
  assert.equal(JSON.stringify(state), snapshot)
})

test('player trade transfers multiple resources atomically without using the bank', () => {
  let state = { ...createGame(), phase: 'play', turnStep: 'build' }
  state = fund(state, 0, { wood: 3, sheep: 1 })
  state = fund(state, 1, { brick: 2, ore: 1 })
  const original = JSON.stringify(state)
  const offer = {
    type: 'OFFER_TRADE',
    player: 0,
    give: { wood: 2, sheep: 1 },
    request: { brick: 2, ore: 1 },
  }
  const offered = applyAction(state, offer)
  offer.give.wood = 99
  assert.equal(offered.tradeOffer.give.wood, 2)
  assert.throws(() => applyAction(offered, { type: 'ACCEPT_TRADE', player: 0 }))
  assert.throws(() => applyAction(offered, { type: 'ACCEPT_TRADE', player: 2 }))
  assert.throws(() => applyAction(offered, { type: 'ACCEPT_TRADE', player: 99 }))
  const next = applyAction(offered, { type: 'ACCEPT_TRADE', player: 1 })
  assert.deepEqual(next.players[0].resources, { wood: 1, brick: 2, sheep: 0, wheat: 0, ore: 1 })
  assert.deepEqual(next.players[1].resources, { wood: 2, brick: 0, sheep: 1, wheat: 0, ore: 0 })
  assert.deepEqual(next.bank, state.bank)
  assert.equal(next.turn, 0)
  assert.equal(next.tradeOffer, null)
  assert.equal(JSON.stringify(state), original)
  assert.throws(() => applyAction(next, { type: 'ACCEPT_TRADE', player: 1 }))
  conservation(next)
})

test('trade validates phase, ownership, card quantities, and current affordability', () => {
  let state = fund({ ...createGame(), phase: 'play', turnStep: 'build' }, 0, { wood: 4 })
  state = fund(state, 1, { brick: 2 })
  const offer = { type: 'OFFER_TRADE', player: 0, give: { wood: 2 }, request: { brick: 2 } }
  for (const patch of [
    { give: {} },
    { give: { wood: -1 } },
    { give: { wood: 1.5 } },
    { give: { wood: 5 } },
    { request: { gold: 1 } },
    { request: { wood: 1 } },
    { player: 1 },
  ]) {
    assert.throws(() => applyAction(state, { ...offer, ...patch }))
  }
  for (const patch of [
    { phase: 'setup' },
    { phase: 'finished' },
    { turnStep: 'roll' },
    { turnStep: 'discard' },
  ]) {
    assert.throws(() => applyAction({ ...state, ...patch }, offer))
  }
  const offered = applyAction(state, offer)
  assert.throws(() =>
    applyAction(fund(offered, 1, { brick: 1 }), { type: 'ACCEPT_TRADE', player: 1 }),
  )
  const spent = applyAction(offered, { type: 'BANK_TRADE', give: 'wood', receive: 'ore' })
  assert.throws(() => applyAction(spent, { type: 'ACCEPT_TRADE', player: 1 }))
  assert.throws(() => applyAction(offered, { type: 'CANCEL_TRADE', player: 1 }))
  assert.equal(applyAction(offered, { type: 'CANCEL_TRADE', player: 0 }).tradeOffer, null)
  const ended = applyAction(offered, { type: 'END_TURN' })
  assert.equal(ended.tradeOffer, null)
  assert.throws(() => applyAction(ended, { type: 'ACCEPT_TRADE', player: 1 }))
})
