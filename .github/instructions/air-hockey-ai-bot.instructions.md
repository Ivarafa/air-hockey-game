---
description: "Use when creating or editing AI bot scripts in public/ai/*.js. Defines setup(config, playerId) and getActions(gameState) for the air hockey API-vs-API mode."
applyTo: "public/ai/**/*.js"
---

# Air Hockey AI Bot Contract

Every file here is a plain ES module, loaded once by the browser (no build step). The runner calls `setup` before frame decisions and `getActions` once per server frame (~60/s). Keep both synchronous, and keep `getActions` fast — no `await`, no network calls, no heavy loops.

Required exports:
```js
export const name = 'My Bot';
export const description = 'One-liner shown in the lobby UI';
let playerId;
export function setup(config, assignedPlayerId) {
  playerId = assignedPlayerId;
  // Cache config values, compute derived constants, and reset per-game state here.
}
export function getActions(gameState) {
  return []; // any subset of 'left' | 'right' | 'up' | 'down'
}
```

`gameState` (per frame) gives you:
- `players[]` → `{ id, x, y, vx, vy }`
- `puck` → `{ x, y, vx, vy }`
- `score`, `gameState` ('ongoing'|'paused'|'done'), `frameNumber`
- `timeRemaining` (seconds left, or `null` with no time limit) and `goldenGoal` (`true` after a timed draw: next goal wins, puck speed is doubled)

`config`, passed only to `setup`, holds static geometry and physics sent once by the server at game start:
- `fieldBounds` → `{ left, right, top, bottom }`
- `goals.player1.goalLine` / `goals.player2.goalLine` → `{ x, y1, y2 }`
- `paddleBounds[playerId]` → `{ minX, maxX, minY, maxY }`
- `paddleRadius`, `puckRadius`, `baseAcceleration`, `paddleMaxSpeed`, `puckMaxSpeed`, `frictionCoefficient`, …

Never hardcode copies of game constants or geometry — read them from `config`. (`gameState` still carries `fieldBounds`/`goals`/`players[].bounds` for backward compatibility only.)

Setup runs when config and assignment become available at game start, after switching bots, and again for a new game or player reassignment. Connected bots wait unassigned until selected for a match. Reassignment without config waits for the next game start. Setup must replace cached values and reset per-game state on every call. The runner blocks decisions before setup succeeds and clears readiness on disconnect or missing config.

In `getActions`, resolve the player defensively: `const me = gameState.players.find(p => p.id === playerId); if (!me) return [];`

Derive "my side of the field" from `config.fieldBounds` / `config.goals`, never hardcode left/right by `playerId` — slots can be reassigned.

After adding or renaming a bot file, run `npm run ai:manifest` — the lobby UI only lists bots present in `public/ai/manifest.json`.

For worked examples (chaser → striker → copilots-best), physics constants, and the test workflow, use the `air-hockey-ai-bot` skill.
