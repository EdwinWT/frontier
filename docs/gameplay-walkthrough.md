# Building the local gameplay milestone

## Try it

Run `npm run dev`, open the printed local URL, and click **Play**. This is a four-player local pass-and-play game; all hands are visible.

1. Each player places a settlement and an adjacent road. The second round reverses player order. Your second settlement grants one card from each adjacent resource tile.
2. Roll the dice. All eligible settlements and cities produce, including those owned by other players.
3. On a seven, each player holding more than seven cards selects half their hand, rounded down, to discard. The current player moves the robber and chooses an eligible neighbor to steal from.
4. Select a building action, then a highlighted board target. Buildings require resources and a valid connection. Bank trades exchange four identical cards for one available card.
5. End the turn to pass to the next player. The first player to reach ten building points wins this prototype.

Use Tab and Enter or Space to activate highlighted board targets. The turn panel shows costs; an unavailable build button means you lack resources, have reached a piece limit, or have no legal spot.

## 1. Put rules in plain JavaScript

`src/game/engine.js` owns the rules. It does not import React or artwork. The main interface is:

```js
const nextState = applyAction(state, {
  type: 'PLACE_ROAD',
  edge: selectedEdgeId,
})
```

The engine validates the request before it changes anything. It returns a new state rather than changing the old object. For example, a road action checks that the edge is empty, connected, affordable, and within the 15-road limit. Only then does it pay the cost and insert the road.

That separation makes the rules testable without a browser. It also gives a future multiplayer server the same rule implementation to run.

## 2. Represent phases explicitly

`phase` distinguishes `setup`, `play`, and `finished`. During normal play, `turnStep` distinguishes `roll`, `discard`, `robber`, `steal`, and `build`.

An ordinary turn is:

```text
roll -> build -> end turn -> next player's roll
```

A seven takes this route, skipping steps that are unnecessary:

```text
roll -> discard -> robber -> steal -> build
```

The engine checks these steps. Disabling a UI button helps explain the rules, but the engine still rejects an early end-turn or a second roll. `END_TURN` advances the player with `(turn + 1) % players.length` and clears the dice.

## 3. Derive board geometry from saved data

The game stores hexes, players, bank cards, placed pieces, and turn information. `getGraph(state)` derives the vertices and edges from the hexes, caching the result in a `WeakMap`.

This avoids putting `Map` and `Set` inside game state: those structures do not survive ordinary JSON serialization. Now `JSON.parse(JSON.stringify(state))` preserves a playable game, and the graph can be rebuilt afterward. This prepares the data for saves and networking; automatic save/load is not implemented yet.

The original rounded pixel-coordinate vertex IDs are retained. Keeping `HEX_SIZE` and the geometry algorithm stable is therefore important for interpreting these IDs.

## 4. Calculate legal moves in one place

`legalSettlementVertices`, `legalRoadEdges`, and `legalCityVertices` serve two callers:

- React uses their results to show available actions and highlight targets.
- `applyAction` uses them to validate the requested placement again.

A settlement requires an empty intersection with no adjacent building; after setup, it also requires your road. A road must connect to your building or an existing road, and an opponent's building blocks continuation through that intersection. A city replaces one of your settlements, which returns that settlement piece to your supply.

Road ownership must use an explicit existence check: `Object.hasOwn(state.roads, edgeId)`. A truthiness check would incorrectly treat player zero's road as empty because its stored owner is `0`.

## 5. Keep resource transfers balanced

`exchange` updates a player's hand and the bank together. Positive amounts take cards from the bank; negative amounts return cards. `pay` turns a building cost into negative amounts.

`produce` checks the hexes touching each occupied vertex. A matching settlement claims one card and a city claims two. The robber blocks production on its hex. Claims are collected before payout so bank shortages can be handled across all affected players.

Second-settlement grants, purchases, bank trades, and discards use the same transfer helper. Stealing moves a card from the victim to the current player, leaving the bank unchanged overall.

The bank begins with 19 cards per resource. Tests verify that bank cards plus all player hands always total 19 for each resource.

## 6. Resolve randomness outside the reducer

The click handlers generate dice values and a random selection value for stealing, then include them in actions. Given the same state and action, `applyAction` always returns the same result.

This matters because React Strict Mode can run a reducer more than once during development. Rolling inside the reducer could produce different results for the same action. Recording resolved outcomes also makes future replay support easier.

This is appropriate for a local game. In online play, the server must generate and validate random outcomes itself; clients must never choose their own dice or stolen cards.

## 7. Connect the engine to React

`src/pages/Game.jsx` uses `useReducer` for game state. The reducer calls `applyAction` and turns rejected actions into a visible error message.

UI-only choices such as the selected build mode and trade dropdowns use `useState`. Selecting the road button does not change the game. Clicking a highlighted edge sends `PLACE_ROAD`, which does.

One complete path is:

```text
Choose Build road
  -> setBuildMode('road')
  -> legalRoadEdges(state) supplies highlighted edges
  -> click an edge
  -> dispatch({ type: 'PLACE_ROAD', edge })
  -> reducer calls applyAction
  -> engine validates and pays the cost
  -> React renders the returned state
```

Discard selection has its own small form component. It resets its selection when the next player must discard. The engine enforces both the exact discard count and ownership of the selected cards.

## 8. Render downloaded artwork

`src/game/assets.js` imports image files and maps them to resource names, piece types, and player IDs. Vite resolves these imports into asset URLs for development and production.

`src/components/Board.jsx` keeps the existing SVG board:

- Settlements and cities use SVG `<image>` elements centered on vertices.
- Roads use `<image>` elements centered between their endpoints. `atan2` finds the edge angle; subtracting 90 degrees accounts for the downloaded road artwork being vertical.
- The robber uses its downloaded image on the selected tile.
- A separate interaction layer sits above the images, so targets can stay easy to activate regardless of artwork shape.

Resource cards are displayed using ordinary HTML `<img>` elements in the player panels. The fourth player now uses green to match the available piece artwork.

Board targets have labels, focus support, and Enter/Space handlers. CSS adapts the board and turn panel to a single column on narrower screens.

## 9. Verify behavior

Run:

```sh
npm test
npm run lint
npm run build
```

`src/game/engine.test.js` uses Node's built-in test runner, so no test dependency was added. It covers setup, graph reconstruction, turn gates, payouts, shortages, road blocking, costs, piece limits, sevens, stealing, bank trades, resource conservation, and victory.

The tests exercise the game rules. They do not replace checking layout, keyboard behavior, and a complete game in a browser.

## Current boundaries

This milestone includes local gameplay, a finite bank, basic 4:1 bank trades, and ten-point victory from buildings. Ports, player-to-player trades, development cards, longest road, largest army, and online multiplayer remain future work. Games reset on refresh.

For multiplayer, the next architectural step is a Node server that accepts authenticated action requests, processes them sequentially per game, runs this engine, and returns player-specific state views. Keep private hands on the server, add reconnect identities and action IDs, and persist snapshots plus resolved events for recovery and replays.
