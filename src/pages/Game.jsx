import { useReducer, useState } from 'react'
import Board from '../components/Board'
import { RESOURCE_IMAGES } from '../game/assets.js'
import {
  createGame, applyAction, currentPlayerId, getGraph, score, RESOURCES, COSTS,
  legalSettlementVertices, legalRoadEdges, legalCityVertices, PLAYER_COLORS,
} from '../game/engine.js'

function reducer(state, action) {
  if (action.type === 'NEW_GAME') return action.state
  try {
    return { ...applyAction(state, action), message: null }
  } catch (error) {
    return { ...state, message: error.message }
  }
}
const rollDie = () => Math.floor(Math.random() * 6) + 1

function DiscardForm({ state, dispatch }) {
  const player = Number(Object.keys(state.discards)[0])
  return <DiscardSelection key={player} player={player} hand={state.players[player].resources} required={state.discards[player]} dispatch={dispatch} />
}
function DiscardSelection({ player, hand, required, dispatch }) {
  const [selected, setSelected] = useState(Object.fromEntries(RESOURCES.map(r => [r, 0])))
  const total = Object.values(selected).reduce((a, b) => a + b, 0)
  return (
    <form className="discard-form" onSubmit={event => { event.preventDefault(); dispatch({ type: 'DISCARD', player, resources: selected }) }}>
      <p>Player {player + 1}: discard {required} cards ({total} selected).</p>
      <div className="discard-inputs">{RESOURCES.map(r => <label key={r}>{r}
        <input type="number" min="0" max={hand[r]} value={selected[r]}
          onChange={event => setSelected({ ...selected, [r]: Number(event.target.value) })} />
      </label>)}</div>
      <button disabled={total !== required}>Discard selected cards</button>
    </form>
  )
}

export default function Game() {
  const [state, dispatch] = useReducer(reducer, 4, createGame)
  const [buildMode, setBuildMode] = useState(null)
  const [give, setGive] = useState('wood')
  const [receive, setReceive] = useState('brick')
  const player = currentPlayerId(state)
  const building = state.phase === 'play' && state.turnStep === 'build'
  const settlements = legalSettlementVertices(state)
  const roads = legalRoadEdges(state)
  const cities = legalCityVertices(state)
  const options = { road: roads, settlement: settlements, city: cities }
  const status = state.phase === 'setup' ? `Player ${player + 1}: place a ${state.setupStep}`
    : state.phase === 'finished' ? `Player ${state.winner + 1} wins!`
      : `Player ${player + 1}: ${({ roll: 'roll the dice', build: 'build, trade, or end turn', discard: 'resolve discards', robber: 'move the robber', steal: 'choose a victim' })[state.turnStep]}`
  function send(action) {
    dispatch(action)
    setBuildMode(null)
  }
  return (
    <main className="game">
      <div className="game-heading">
        <div><p className="eyebrow">Local game · 4 players</p><p className="status" role="status" style={{ borderColor: PLAYER_COLORS[player] }}>{status}</p></div>
        <button onClick={() => send({ type: 'NEW_GAME', state: createGame(4) })}>New game</button>
      </div>
      <p className="notice" aria-live="polite">{state.notice}</p>
      {state.message && <p className="error" role="alert">{state.message}</p>}
      <div className="game-layout">
        <div className="board-panel">
          <Board hexes={state.hexes} graph={getGraph(state)} settlements={state.settlements} roads={state.roads} robber={state.robber}
            legalVertices={state.phase === 'setup' ? settlements : building && buildMode === 'settlement' ? settlements : building && buildMode === 'city' ? cities : []}
            legalEdges={state.phase === 'setup' ? roads : building && buildMode === 'road' ? roads : []}
            legalHexes={state.phase === 'play' && state.turnStep === 'robber' ? state.hexes.filter(h => h.id !== state.robber).map(h => h.id) : []}
            vertexAction={buildMode}
            onVertexClick={vertex => send({ type: building && buildMode === 'city' ? 'UPGRADE_CITY' : 'PLACE_SETTLEMENT', vertex })}
            onEdgeClick={edge => send({ type: 'PLACE_ROAD', edge })}
            onHexClick={hex => send({ type: 'MOVE_ROBBER', hex })} />
          <p className="board-help">{state.phase === 'setup' ? 'Select a highlighted spot. Setup runs forward, then backward.' : buildMode && building ? `Select a highlighted ${buildMode === 'road' ? 'edge' : 'intersection'} to build a ${buildMode}.` : 'Choose an action in the turn panel. Highlighted moves also support Tab and Enter.'}</p>
        </div>
        <aside className="turn-panel" aria-label="Turn actions">
          <h2>Your turn</h2>
          <div className="dice" aria-label={state.dice ? `Dice: ${state.dice.join(' and ')}, total ${state.dice[0] + state.dice[1]}` : 'Dice not rolled'}>
            <span>{state.dice?.[0] ?? '–'}</span><span>{state.dice?.[1] ?? '–'}</span>
            {state.dice && <strong>= {state.dice[0] + state.dice[1]}</strong>}
          </div>
          <button className="primary" disabled={state.phase !== 'play' || state.turnStep !== 'roll'}
            onClick={() => send({ type: 'ROLL_DICE', dice: [rollDie(), rollDie()] })}>Roll dice</button>
          <div className="build-actions">{Object.entries(COSTS).map(([type, cost]) => (
            <button key={type} disabled={!building || !options[type].length} aria-pressed={buildMode === type}
              onClick={() => setBuildMode(buildMode === type ? null : type)}>
              <strong>{type === 'city' ? 'Upgrade to city' : `Build ${type}`}</strong>
              <small>{Object.entries(cost).map(([r, n]) => `${n} ${r}`).join(' + ')}</small>
            </button>
          ))}</div>
          {building && <form className="bank-trade" onSubmit={event => { event.preventDefault(); send({ type: 'BANK_TRADE', give, receive }) }}>
            <h3>Bank trade · 4:1</h3>
            <label>Give 4 <select value={give} onChange={event => setGive(event.target.value)}>{RESOURCES.map(r => <option key={r}>{r}</option>)}</select></label>
            <label>Get 1 <select value={receive} onChange={event => setReceive(event.target.value)}>{RESOURCES.map(r => <option key={r}>{r}</option>)}</select></label>
            <button disabled={give === receive || state.players[player].resources[give] < 4 || state.bank[receive] < 1}>Trade with bank</button>
          </form>}
          {state.turnStep === 'steal' && state.phase === 'play' && <div className="victims"><p>Steal one random card from:</p>{state.victims.map(victim => <button key={victim} onClick={() => send({ type: 'STEAL', victim, random: Math.random() })}>Player {victim + 1}</button>)}</div>}
          <button disabled={!building} onClick={() => send({ type: 'END_TURN' })}>End turn</button>
        </aside>
      </div>
      {state.phase === 'play' && state.turnStep === 'discard' && <DiscardForm state={state} dispatch={dispatch} />}
      <section className="players" aria-label="Player hands">
        {state.players.map(p => <article key={p.id} className={`player-card ${p.id === player ? 'active' : ''}`} style={{ '--player-color': PLAYER_COLORS[p.id] }}>
          <div className="player-heading"><strong>Player {p.id + 1}{p.id === player ? ' · current' : ''}</strong><span>{score(state, p.id)} points</span></div>
          <div className="resource-hand">{RESOURCES.map(r => <div key={r} className="resource" title={`${r}: ${p.resources[r]}`}>
            <img src={RESOURCE_IMAGES[r]} alt={r} /><strong>{p.resources[r]}</strong><small>{r}</small>
          </div>)}</div>
          <small>{Object.values(state.roads).filter(id => id === p.id).length}/15 roads · {Object.values(state.settlements).filter(s => s.player === p.id && s.type === 'settlement').length}/5 settlements · {Object.values(state.settlements).filter(s => s.player === p.id && s.type === 'city').length}/4 cities</small>
        </article>)}
      </section>
      <p className="bank-supply">Bank: {RESOURCES.map(r => `${r} ${state.bank[r]}`).join(' · ')}</p>
      <p className="game-scope">Local pass-and-play: all hands are visible. First to 10 building points wins. Ports, player trades, development cards, longest road, largest army, and online play are future additions.</p>
    </main>
  )
}
