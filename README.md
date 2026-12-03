# Frontier

Frontier is a browser-based strategy board game inspired by Settlers of Catan, built with React and Vite. Players collect resources, trade, and expand their roads, settlements, and cities to reach ten points.

The long-term goal is an alternative to services such as Colonist.io for playing online with friends, including features such as game replays and Rush mode. The current implementation is a **four-player local pass-and-play prototype**. Online multiplayer, replays, and Rush mode are planned features.

## Getting started

Use Node.js 22.12 or newer and npm. From the project directory:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite and click **Play**, or navigate directly to `/game`.

No backend, account, API key, or environment variables are required. Game state lives in memory: refreshing the page or leaving the game route starts over. **New game** also resets the board and progress.

## Features

- Generated hex board with resource tiles, number tokens, and a robber.
- Four local players with distinct piece colors.
- Initial settlement and road placement in snake order.
- Dice-based resource production for every eligible player.
- Roads, settlements, and city upgrades with resource costs, placement rules, and piece limits.
- Finite bank starting with 19 cards of each resource.
- Bank trades at 4:1, generic ports at 3:1, and resource-specific ports at 2:1.
- Player-to-player trade offers with multiple resource types and quantities.
- Seven-roll discards, robber movement, and random card stealing.
- Victory when the current player reaches ten points from buildings.

## How to play

### Initial placement

Each player places a settlement on a highlighted intersection, followed by a road on an adjacent highlighted edge. Placement proceeds from Player 1 to Player 4, then reverses from Player 4 to Player 1.

Your second settlement grants starting resources from its adjacent resource tiles. Settlements must obey the distance rule: no neighboring intersection may already contain a settlement or city.

### Taking a turn

1. **Roll dice** in the sidebar. Matching tiles produce one card for each adjacent settlement and two for each adjacent city, including buildings owned by other players. The robber blocks production on its tile.
2. **Build or trade.** Choose a build button in the sidebar, then select a highlighted board target. You may also trade with the bank or offer cards to other players.
3. **End turn** using the hotbar button directly below **Offer trade**.

Building requires enough resources, an available piece, and a legal target. Roads must connect to your network; an opponent's building blocks continuation through its intersection. New settlements require your road after setup. A city upgrades one of your settlements and returns the settlement piece to your supply.

| Build action    | Resource cost                        | Piece limit per player | Points                                      |
| --------------- | ------------------------------------ | ---------------------- | ------------------------------------------- |
| Road            | 1 wood + 1 brick                     | 15                     | 0                                           |
| Settlement      | 1 wood + 1 brick + 1 sheep + 1 wheat | 5                      | 1                                           |
| Upgrade to city | 2 wheat + 3 ore                      | 4                      | 2 total, replacing the settlement's 1 point |

### Rolling a seven

A seven produces no resources. Every player holding more than seven cards must discard half their hand, rounded down.

The hotbar switches to each player who needs to discard. Use the small **−** and **+** buttons to select the required number of cards, then confirm. After all discards are resolved, the current player moves the robber to a different tile and, when possible, chooses an adjacent opponent to steal one random resource card from.

### Trading

**Bank trades and ports:** During the build/trade portion of your turn, open **Offer trade** in the hotbar and select cards to give and request. The **Trade with bank** button beside **Offer trade to all players** enables when your selection matches a valid exchange and the bank has enough cards. The default rate is four identical cards for one card of another resource. You can exchange multiple complete bundles, including bundles of different resources.

Nine ports (four generic 3:1 ports and one 2:1 port for each resource) are marked with plain text along the coast, with lines pointing to their two adjacent building spots. A settlement or city at either spot grants access: generic **Any 3:1** ports exchange three identical cards for any other resource, while resource-specific **2:1** ports exchange two cards of the named resource for any other resource. Roads alone do not grant access. The trading menu lists your available ports and best rate for each resource. Port placement is fixed for the current board layout.

**Player trades:** Select **Offer trade** in the hotbar. Use the **−** and **+** buttons to choose what you give and request. Each side must contain at least one card, and a resource cannot appear on both sides of the offer.

Other players can accept the offer. In this local prototype, use **Debug: player view** to view another player's hand and accept as that player. Both players must still have the required cards when the trade is accepted. The offering player can cancel the offer.

### Winning

The first player to reach ten building points on their turn wins. Settlements count as one point and cities as two. Development-card points, longest road, and largest army are not implemented.

## Interface and controls

| Area              | Purpose                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------ |
| Board             | Tiles, number tokens, pieces, robber, and highlighted legal targets                                    |
| Sidebar           | Dice, build actions and costs, bank resource supply, and robbery victims                               |
| Bottom hotbar     | Viewed player's resources, points, remaining pieces, trade and end-turn buttons, and discard selection |
| Player cards      | All players' scores and placed-piece counts                                                            |
| Debug player view | Switches the viewed hand without changing whose turn it is; also enables local trade responses         |

The hotbar normally follows the current turn. During discards, it follows the player whose discard is being resolved. This is a shared-device prototype: the debug selector exposes other players' hands and does not provide private player views.

Highlighted board targets support mouse interaction and keyboard navigation with **Tab**, then **Enter** or **Space**. The layout adapts to narrower screens, placing the sidebar below the board.

## Development commands

| Command                | Purpose                                                |
| ---------------------- | ------------------------------------------------------ |
| `npm run dev`          | Start the Vite development server                      |
| `npm run build`        | Create a production build in `dist/`                   |
| `npm run preview`      | Serve the production build locally after building      |
| `npm test`             | Run game-engine tests with Node's built-in test runner |
| `npm run lint`         | Check code with Oxlint                                 |
| `npm run format`       | Format project files with Prettier                     |
| `npm run format:check` | Check formatting without changing files                |

Before submitting changes, run:

```sh
npm run format:check
npm run lint
npm test
npm run build
```

Automated tests cover setup, turn progression, legal construction, resource production and shortages, piece limits, discards, robber behavior, bank and player trades, resource conservation, victory, and JSON state round trips. Browser layout and interaction still need manual verification.

## Project structure

```text
src/
  pages/
    Home.jsx              Home page and play entry point
    Game.jsx              Game controller, hotbar, and action interfaces
  components/
    Board.jsx             SVG board and accessible interaction targets
    Layout.jsx            Shared page layout
  game/
    engine.js             Rules, action validation, scoring, and legal moves
    engine.test.js        Automated game-rule tests
    board.js              Board generation and intersection/edge graph
    hex.js                Hex-coordinate and geometry helpers
    assets.js             Resource and player-piece image mappings
  assets/                 SVG artwork
  App.jsx                 Routes for / and /game
  main.jsx                React entry point
  index.css               Global and gameplay styles
  App.css                 Additional styles, currently not imported
docs/
  gameplay-walkthrough.md Local gameplay implementation walkthrough
```

The UI uses React and React Router. Vite handles development and production builds; Oxlint and Prettier provide linting and formatting.

Game rules live in plain JavaScript independently of React. The UI dispatches actions to `applyAction(state, action)`, which validates them and returns the next state. Legal-move helpers supply board highlights and placement validation.

Game state is JSON-serializable, with board geometry derived separately. Dice rolls and random stealing choices are supplied as resolved action inputs so rule processing stays deterministic. This provides a foundation for future persistence, replays, and a shared server-side rules engine; those features are not exposed by the current app.

For a deeper explanation, see [the gameplay walkthrough](docs/gameplay-walkthrough.md). It documents an earlier milestone; the feature list above includes subsequent UI and trading additions.

## Current limitations and future direction

The prototype does not yet include:

- Online multiplayer, lobbies, accounts, or reconnect support.
- Persistent saves, loading games, or game replays.
- Rush mode or configurable game modes.
- Development cards, longest road, or largest army.
- A player-count selector; the UI starts four-player games, although the engine supports two to four players.

Future online play will need a server that validates actions, controls randomness, protects private hands, and persists game state. The current debug controls and client-generated random outcomes are intended for local shared-device play.
