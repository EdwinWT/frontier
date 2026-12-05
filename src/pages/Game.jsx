import { useReducer, useState } from 'react'
import Board from '../components/Board'
import { RESOURCE_IMAGES } from '../game/assets.js'
import {
  createGame,
  applyAction,
  currentPlayerId,
  getGraph,
  score,
  RESOURCES,
  COSTS,
  legalSettlementVertices,
  legalRoadEdges,
  legalCityVertices,
  PLAYER_COLORS,
  canAcceptTrade,
  canOfferTrade,
  availablePorts,
  bankTradeRatios,
  canBankTrade,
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

const emptySelection = () => Object.fromEntries(RESOURCES.map((r) => [r, 0]))
const describeCards = (cards) =>
  RESOURCES.filter((r) => cards[r])
    .map((r) => `${cards[r]} ${r}`)
    .join(' + ')

function CardCounter({ label, value, max, onChange }) {
  return (
    <div className="card-counter" role="group" aria-label={label}>
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output aria-label={label} aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  )
}

function TradeMenu({ state, hand, player, onOffer, onBankTrade, onClose }) {
  const [give, setGive] = useState(emptySelection)
  const [request, setRequest] = useState(emptySelection)
  const ports = availablePorts(state, player)
  const bankValid = canBankTrade(state, player, give, request)
  const valid = canOfferTrade(state, player, give, request)
  return (
    <section className="trade-menu" aria-labelledby="trade-title">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (valid) onOffer(give, request)
        }}
      >
        <h2 id="trade-title">Player {player + 1}: trade</h2>
        <p>
          Choose cards to trade with other players or the bank. You can offer a player trade
          regardless of what other players hold.
        </p>
        <section className="trade-ports" aria-label="Available ports">
          <h3>Your ports</h3>
          <p>
            {ports.length
              ? [
                  ...new Set(
                    ports.map((port) =>
                      port.resource ? `${port.resource} 2:1` : 'Any resource 3:1',
                    ),
                  ),
                ].join(' · ')
              : 'No ports yet. Build a settlement at a marked coastal port to gain access.'}
          </p>
          <p>
            Bank rates:{' '}
            {RESOURCES.map((r) => `${r} ${Math.min(...bankTradeRatios(state, player, r))}:1`).join(
              ' · ',
            )}
          </p>
        </section>
        {[
          ['You give', give, setGive],
          ['You request', request, setRequest],
        ].map(([label, cards, setCards], side) => (
          <fieldset key={label}>
            <legend>{label}</legend>
            <div className="trade-inputs">
              {RESOURCES.map((r) => (
                <div className="trade-resource" key={r}>
                  <img src={RESOURCE_IMAGES[r]} alt="" />
                  <span>{r}</span>
                  {side === 0 && <small>{hand[r]} available</small>}
                  {side === 1 && <small>{state.bank[r]} in bank</small>}
                  <CardCounter
                    label={`${label}: ${r}`}
                    value={cards[r]}
                    max={side === 0 ? hand[r] : 19}
                    onChange={(value) => setCards({ ...cards, [r]: value })}
                  />
                </div>
              ))}
            </div>
          </fieldset>
        ))}
        <p>
          Select different resources on each side. Bank trades require complete 4:1 bundles or an
          available port rate, with enough cards in the bank.
        </p>
        <div className="trade-buttons">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={!valid}>
            Offer trade to all players
          </button>
          <button
            type="button"
            className="primary"
            disabled={!bankValid}
            onClick={() => onBankTrade(give, request)}
          >
            Trade with bank
          </button>
        </div>
      </form>
    </section>
  )
}

function DiscardForm({ state, dispatch }) {
  const player = Number(Object.keys(state.discards)[0])
  return (
    <DiscardSelection
      key={player}
      player={player}
      hand={state.players[player].resources}
      required={state.discards[player]}
      dispatch={dispatch}
    />
  )
}
function DiscardSelection({ player, hand, required, dispatch }) {
  const [selected, setSelected] = useState(Object.fromEntries(RESOURCES.map((r) => [r, 0])))
  const total = Object.values(selected).reduce((a, b) => a + b, 0)
  return (
    <form
      className="discard-form"
      onSubmit={(event) => {
        event.preventDefault()
        dispatch({ type: 'DISCARD', player, resources: selected })
      }}
    >
      <p>
        Player {player + 1}: discard {required} cards ({total} selected).
      </p>
      <div className="discard-inputs">
        {RESOURCES.map((r) => (
          <div className="discard-resource" key={r}>
            <img src={RESOURCE_IMAGES[r]} alt="" />
            <span>{r}</span>
            <small>{hand[r]} in hand</small>
            <CardCounter
              label={`Discard ${r}`}
              value={selected[r]}
              max={Math.min(hand[r], selected[r] + required - total)}
              onChange={(value) => setSelected({ ...selected, [r]: value })}
            />
          </div>
        ))}
      </div>
      <button disabled={total !== required}>Discard selected cards</button>
    </form>
  )
}

export default function Game() {
  const [state, dispatch] = useReducer(reducer, 4, createGame)
  const [buildMode, setBuildMode] = useState(null)
  const [viewOverride, setViewOverride] = useState(null)
  const [tradeMenu, setTradeMenu] = useState(false)
  const player = currentPlayerId(state)
  const discarding = state.phase === 'play' && state.turnStep === 'discard'
  const viewer = discarding ? Number(Object.keys(state.discards)[0]) : (viewOverride ?? player)
  const ownTurn = viewer === player
  const hand = state.players[viewer].resources
  const building = ownTurn && state.phase === 'play' && state.turnStep === 'build'
  const settlements = legalSettlementVertices(state)
  const roads = legalRoadEdges(state)
  const cities = legalCityVertices(state)
  const options = { road: roads, settlement: settlements, city: cities }
  const status =
    state.phase === 'setup'
      ? `Player ${player + 1}: place a ${state.setupStep}`
      : state.phase === 'finished'
        ? `Player ${state.winner + 1} wins!`
        : `Player ${player + 1}: ${{ roll: 'roll the dice', build: 'build, trade, or end turn', discard: 'resolve discards', robber: 'move the robber', steal: 'choose a victim' }[state.turnStep]}`
  function send(action) {
    dispatch(action)
    setBuildMode(null)
    setTradeMenu(false)
    if (action.type === 'NEW_GAME' || action.type === 'END_TURN') setViewOverride(null)
  }
  return (
    <main className="game">
      <div className="board-panel">
        <Board
          hexes={state.hexes}
          ports={state.ports}
          graph={getGraph(state)}
          settlements={state.settlements}
          roads={state.roads}
          robber={state.robber}
          legalVertices={
            ownTurn && state.phase === 'setup'
              ? settlements
              : building && buildMode === 'settlement'
                ? settlements
                : building && buildMode === 'city'
                  ? cities
                  : []
          }
          legalEdges={
            ownTurn && state.phase === 'setup'
              ? roads
              : building && buildMode === 'road'
                ? roads
                : []
          }
          legalHexes={
            ownTurn && state.phase === 'play' && state.turnStep === 'robber'
              ? state.hexes.filter((h) => h.id !== state.robber).map((h) => h.id)
              : []
          }
          vertexAction={buildMode}
          onVertexClick={(vertex) =>
            send({
              type: building && buildMode === 'city' ? 'UPGRADE_CITY' : 'PLACE_SETTLEMENT',
              vertex,
            })
          }
          onEdgeClick={(edge) => send({ type: 'PLACE_ROAD', edge })}
          onHexClick={(hex) => send({ type: 'MOVE_ROBBER', hex })}
        />
      </div>
      <aside className="game-sidebar" aria-label="Game controls" tabIndex={0}>
        <div className="game-heading">
          <div>
            <p className="eyebrow">Local game · 4 players</p>
            <p className="status" role="status" style={{ borderColor: PLAYER_COLORS[player] }}>
              {status}
            </p>
          </div>
          <button onClick={() => send({ type: 'NEW_GAME', state: createGame(4) })}>New game</button>
        </div>
        <label className="debug-view">
          Debug: player view{' '}
          <select
            value={viewOverride ?? 'turn'}
            onChange={(event) => {
              setViewOverride(event.target.value === 'turn' ? null : Number(event.target.value))
              setBuildMode(null)
              setTradeMenu(false)
            }}
          >
            <option value="turn">Follow current turn</option>
            {state.players.map((p) => (
              <option key={p.id} value={p.id}>
                Player {p.id + 1}
              </option>
            ))}
          </select>
          <small>Turn stays with Player {player + 1}.</small>
        </label>
        <p className="notice" aria-live="polite">
          {state.notice}
        </p>
        {state.message && (
          <p className="error" role="alert">
            {state.message}
          </p>
        )}
        <p className="board-help">
          {state.phase === 'setup'
            ? 'Select a highlighted spot. Setup runs forward, then backward.'
            : buildMode && building
              ? `Select a highlighted ${buildMode === 'road' ? 'edge' : 'intersection'} to build a ${buildMode}.`
              : 'Choose an action in the turn panel. Highlighted moves also support Tab and Enter.'}
        </p>
        <section className="turn-panel" aria-label="Turn actions">
          <h2>Player {player + 1}'s turn</h2>
          <div
            className="dice"
            aria-label={
              state.dice
                ? `Dice: ${state.dice.join(' and ')}, total ${state.dice[0] + state.dice[1]}`
                : 'Dice not rolled'
            }
          >
            <span>{state.dice?.[0] ?? '–'}</span>
            <span>{state.dice?.[1] ?? '–'}</span>
            {state.dice && <strong>= {state.dice[0] + state.dice[1]}</strong>}
          </div>
          <button
            className="primary"
            disabled={!ownTurn || state.phase !== 'play' || state.turnStep !== 'roll'}
            onClick={() => send({ type: 'ROLL_DICE', dice: [rollDie(), rollDie()] })}
          >
            Roll dice
          </button>
          <div className="build-actions">
            {Object.entries(COSTS).map(([type, cost]) => (
              <button
                key={type}
                disabled={!building || !options[type].length}
                aria-pressed={buildMode === type}
                onClick={() => setBuildMode(buildMode === type ? null : type)}
              >
                <strong>{type === 'city' ? 'Upgrade to city' : `Build ${type}`}</strong>
                <small>
                  {Object.entries(cost)
                    .map(([r, n]) => `${n} ${r}`)
                    .join(' + ')}
                </small>
              </button>
            ))}
          </div>
          <section className="bank-supply" aria-label="Bank resource supply">
            <h3>Bank resources</h3>
            <div className="bank-resources">
              {RESOURCES.map((r) => (
                <div className="bank-resource" key={r}>
                  <img src={RESOURCE_IMAGES[r]} alt="" />
                  <span>{r}</span>
                  <strong>{state.bank[r]}</strong>
                </div>
              ))}
            </div>
          </section>
          {ownTurn && state.turnStep === 'steal' && state.phase === 'play' && (
            <div className="victims">
              <p>Steal one random card from:</p>
              {state.victims.map((victim) => (
                <button
                  key={victim}
                  onClick={() => send({ type: 'STEAL', victim, random: Math.random() })}
                >
                  Player {victim + 1}
                </button>
              ))}
            </div>
          )}
        </section>
        <section
          className="hand-hotbar"
          aria-label={`Player ${viewer + 1} hand`}
          style={{ '--player-color': PLAYER_COLORS[viewer] }}
        >
          <div
            className="hotbar-stats"
            aria-label={`Player ${viewer + 1} score and remaining pieces`}
          >
            <strong>
              Player {viewer + 1} · {score(state, viewer)} points
            </strong>
            <span>
              <b>{15 - Object.values(state.roads).filter((id) => id === viewer).length}</b> roads
              remaining
            </span>
            <span>
              <b>
                {5 -
                  Object.values(state.settlements).filter(
                    (s) => s.player === viewer && s.type === 'settlement',
                  ).length}
              </b>{' '}
              settlements remaining
            </span>
            <span>
              <b>
                {4 -
                  Object.values(state.settlements).filter(
                    (s) => s.player === viewer && s.type === 'city',
                  ).length}
              </b>{' '}
              cities remaining
            </span>
          </div>
          {discarding ? (
            <DiscardForm state={state} dispatch={dispatch} />
          ) : (
            <div className="resource-hand">
              {RESOURCES.map((r) => (
                <div key={r} className="resource" title={`${r}: ${hand[r]}`}>
                  <img src={RESOURCE_IMAGES[r]} alt={r} />
                  <strong>{hand[r]}</strong>
                  <small>{r}</small>
                </div>
              ))}
            </div>
          )}
          <div className="hotbar-actions">
            <button className="primary" disabled={!building} onClick={() => setTradeMenu(true)}>
              Offer trade
            </button>
            <button disabled={!building} onClick={() => send({ type: 'END_TURN' })}>
              End turn
            </button>
          </div>
        </section>
        {tradeMenu && building && (
          <TradeMenu
            state={state}
            hand={hand}
            player={viewer}
            onClose={() => setTradeMenu(false)}
            onOffer={(give, request) =>
              send({ type: 'OFFER_TRADE', player: viewer, give, request })
            }
            onBankTrade={(give, request) => send({ type: 'BANK_TRADE', give, request })}
          />
        )}
        {state.tradeOffer && (
          <aside className="trade-popup" aria-label="Trade offer" aria-live="polite">
            <h3>Player {state.tradeOffer.player + 1} offers a trade</h3>
            <p>
              Gives: <strong>{describeCards(state.tradeOffer.give)}</strong>
            </p>
            <p>
              Requests: <strong>{describeCards(state.tradeOffer.request)}</strong>
            </p>
            {viewer === state.tradeOffer.player ? (
              <>
                <p>Waiting for another player. Switch debug view to respond.</p>
                <button onClick={() => send({ type: 'CANCEL_TRADE', player: viewer })}>
                  Cancel offer
                </button>
              </>
            ) : (
              <>
                <button
                  className="primary"
                  disabled={!canAcceptTrade(state, viewer)}
                  onClick={() => send({ type: 'ACCEPT_TRADE', player: viewer })}
                >
                  Accept as Player {viewer + 1}
                </button>
                {!canAcceptTrade(state, viewer) && (
                  <p>Both players must still have all required cards.</p>
                )}
              </>
            )}
          </aside>
        )}
        <section className="players" aria-label="Player scores">
          {state.players.map((p) => (
            <article
              key={p.id}
              className={`player-card ${p.id === player ? 'active' : ''}`}
              style={{ '--player-color': PLAYER_COLORS[p.id] }}
            >
              <div className="player-heading">
                <strong>
                  Player {p.id + 1}
                  {p.id === player ? ' · current' : ''}
                </strong>
                <span>{score(state, p.id)} points</span>
              </div>
              <small>
                {Object.values(state.roads).filter((id) => id === p.id).length}/15 roads ·{' '}
                {
                  Object.values(state.settlements).filter(
                    (s) => s.player === p.id && s.type === 'settlement',
                  ).length
                }
                /5 settlements ·{' '}
                {
                  Object.values(state.settlements).filter(
                    (s) => s.player === p.id && s.type === 'city',
                  ).length
                }
                /4 cities
              </small>
            </article>
          ))}
        </section>
        <p className="game-scope">
          Local pass-and-play: the hand follows the current turn. Use the debug menu to view another
          hand and accept trades. First to 10 building points wins. Development cards, longest road,
          largest army, and online play are future additions.
        </p>
        <p className="game-scope">
          Local pass-and-play: the hand follows the current turn. Use the debug menu to view another
          hand and accept trades. First to 10 building points wins. Development cards, longest road,
          largest army, and online play are future additions.
        </p>
      </aside>
    </main>
  )
}
