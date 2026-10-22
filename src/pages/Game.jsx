import { useReducer } from 'react'
import Board from '../components/Board'
import {
  createGame, applyAction, currentPlayerId,
  legalSettlementVertices, legalRoadEdges, PLAYER_COLORS,
} from '../game/engine'

function reducer(state, action) {
  if (action.type === 'NEW_GAME') return createGame(state.players.length)
  try {
    return { ...applyAction(state, action), message: null }
  } catch (e) {
    return { ...state, message: e.message }
  }
}

export default function Game() {
  const [state, dispatch] = useReducer(reducer, 4, createGame)
  const player = currentPlayerId(state)

  const status = state.phase === 'setup'
    ? `Player ${player + 1}: place a ${state.setupStep}`
    : 'Setup complete!'

  return (
    <>
      <p className="status" style={{ borderColor: PLAYER_COLORS[player] }}>{status}</p>
      {state.message && <p className="error">{state.message}</p>}

      <Board
        hexes={state.hexes}
        graph={state.graph}
        settlements={state.settlements}
        roads={state.roads}
        legalVertices={legalSettlementVertices(state)}
        legalEdges={legalRoadEdges(state)}
        onVertexClick={vertex => dispatch({ type: 'PLACE_SETTLEMENT', vertex })}
        onEdgeClick={edge => dispatch({ type: 'PLACE_ROAD', edge })}
      />

      <ul className="hands">
        {state.players.map(p => (
          <li key={p.id} style={{ color: PLAYER_COLORS[p.id] }}>
            P{p.id + 1}: {Object.entries(p.resources).map(([r, n]) => `${r} ${n}`).join(', ')}
          </li>
        ))}
      </ul>

      <button onClick={() => dispatch({ type: 'NEW_GAME' })}>New game</button>
    </>
  )
}