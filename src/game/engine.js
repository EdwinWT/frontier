import { createBoard, buildGraph } from './board'

export const PLAYER_COLORS = ['#d32f2f', '#1976d2', '#ef8f00', '#f5f5f5']
const EMPTY_HAND = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }

export function createGame(playerCount = 4) {
  const hexes = createBoard()
  return {
    hexes,
    graph: buildGraph(hexes),          // never changes after this
    players: Array.from({ length: playerCount }, (_, id) => ({
      id,
      resources: { ...EMPTY_HAND },
    })),
    settlements: {},                   // vertexId -> { player, type }
    roads: {},                         // edgeId -> playerId
    phase: 'setup',                    // 'setup' | 'play'
    setupIndex: 0,                     // 0 .. 2n-1
    setupStep: 'settlement',           // 'settlement' | 'road'
    lastSettlement: null,              // road must touch this
    turn: 0,
  }
}

export function setupOrder(n) {
  const forward = [...Array(n).keys()]
  return [...forward, ...[...forward].reverse()]   // 0,1,2,3,3,2,1,0
}

export function currentPlayerId(state) {
  return state.phase === 'setup'
    ? setupOrder(state.players.length)[state.setupIndex]
    : state.turn
}

// Distance rule: spot is empty and no neighboring vertex is occupied
export function legalSettlementVertices(state) {
  if (state.phase !== 'setup' || state.setupStep !== 'settlement') return []
  return [...state.graph.vertices.values()]
    .filter(v =>
      !state.settlements[v.id] &&
      [...v.neighbors].every(n => !state.settlements[n])
    )
    .map(v => v.id)
}

// Setup road: empty edge touching the settlement just placed
export function legalRoadEdges(state) {
  if (state.phase !== 'setup' || state.setupStep !== 'road') return []
  return [...state.graph.edges.values()]
    .filter(e =>
      !state.roads[e.id] &&
      (e.a === state.lastSettlement || e.b === state.lastSettlement)
    )
    .map(e => e.id)
}

export function applyAction(state, action) {
  switch (action.type) {
    case 'PLACE_SETTLEMENT': {
      if (!legalSettlementVertices(state).includes(action.vertex)) {
        throw new Error('Illegal settlement spot')
      }
      const player = currentPlayerId(state)
      let players = state.players

      // second round: collect one resource per adjacent hex
      if (state.setupIndex >= state.players.length) {
        const vertex = state.graph.vertices.get(action.vertex)
        const hand = { ...players[player].resources }
        for (const hexId of vertex.hexes) {
          const hex = state.hexes.find(h => h.id === hexId)
          if (hex.resource !== 'desert') hand[hex.resource] += 1
        }
        players = players.map(p => (p.id === player ? { ...p, resources: hand } : p))
      }

      return {
        ...state,
        players,
        settlements: { ...state.settlements, [action.vertex]: { player, type: 'settlement' } },
        setupStep: 'road',
        lastSettlement: action.vertex,
      }
    }

    case 'PLACE_ROAD': {
      if (!legalRoadEdges(state).includes(action.edge)) {
        throw new Error('Illegal road spot')
      }
      const player = currentPlayerId(state)
      const nextIndex = state.setupIndex + 1
      const done = nextIndex >= state.players.length * 2
      return {
        ...state,
        roads: { ...state.roads, [action.edge]: player },
        setupIndex: nextIndex,
        setupStep: 'settlement',
        lastSettlement: null,
        phase: done ? 'play' : 'setup',
        turn: 0,
      }
    }

    default:
      throw new Error(`Unknown action: ${action.type}`)
  }
}