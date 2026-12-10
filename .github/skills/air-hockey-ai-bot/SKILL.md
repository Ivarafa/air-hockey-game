---
name: air-hockey-ai-bot
description: 'Use when writing, reviewing, testing, or debugging AI bot scripts for the air hockey game (public/ai/*.js), or when asked to create a new AI, improve bot strategy, or explain how AI bots plug into the game. Covers setup(config, playerId), getActions(gameState), valid actions, manifest registration, and the test-ai testing workflow.'
---

# Air Hockey AI Bot Protocol

## What This Covers
Bots connect over WebSockets and are selected for either player slot before a match. Each bot is a plain ES module in `public/ai/` with no build step. It is imported once per browser page, set up when config is available, and called for decisions each server frame.

## Contract

Required exports:
```js
export const name = 'My Bot';           // shown in the lobby UI
export const description = 'One-liner'; // shown in the lobby UI
let playerId;
let acceleration;
export function setup(config, assignedPlayerId) {
  playerId = assignedPlayerId;
  acceleration = config.baseAcceleration;
  // Compute derived constants and reset per-game state here.
}
export function getActions(gameState) {
  // return any subset of: 'left' | 'right' | 'up' | 'down'
  return [];
}
```

Both functions must be synchronous. `setup` receives static config and the assigned player ID; store what the bot needs and compute derived constants there, not in the frame loop. `getActions` is called once per server frame (~60/s). It must be fast — no network calls, no `await`, no heavy loops. Invalid action strings are silently dropped by the server (`VALID_ACTIONS` in [server/types.ts](../../../server/types.ts)).

The runner calls setup when config and assignment become available at game start, when selecting a bot, and again on new games or reassignment. Connected bots wait unassigned until selected for a match. Reassignment without config clears readiness and waits for the next game start. Setup must replace cached values and reset per-game strategy state on every call. Disconnects/missing config invalidate readiness; setup failures are logged and block decisions. No `getActions` calls run before successful setup. This replaces the older multi-argument `getActions` contract.

## `gameState` shape (per frame)

```
gameState.players[]    { id, x, y, vx, vy }
gameState.puck         { x, y, vx, vy }
gameState.score        { player1, player2 }
gameState.gameState    'ongoing' | 'paused' | 'done'
gameState.frameNumber
```

`gameState` also still carries `fieldBounds`, `goals` and `players[].bounds` for backward compatibility. New bots should read geometry from `config`.

Resolve players defensively in `getActions` using the ID stored by setup:
```js
const me = gameState.players.find(p => p.id === playerId);
if (!me) return [];
```

## `config` (static geometry + physics — never hardcode them)
The game sends a static `config` once with `startGame`. The server validates it against a fixed schema (allowlisted keys, own properties, finite numbers at every leaf), caches it, and delivers it in the `gameStart` message to selected bots. The runner in [test-ai.html](../../../public/test-ai.html) passes it to `setup(config, playerId)` only when non-null; it is never passed to `getActions`. Values come from `GAME_CONFIG` in [src/types.ts](../../../src/types.ts) via `BOT_CONFIG`:

```
config.fieldBounds  { left, right, top, bottom }         — wall positions
config.goals.player1.goalLine  { x, y1, y2 }             — P1's own goal (defend this)
config.goals.player2.goalLine  { x, y1, y2 }             — P2's own goal (defend this)
config.paddleBounds[playerId]  { minX, maxX, minY, maxY } — where that paddle can move
config.paddleRadius, config.puckRadius        — contact distance = paddleRadius + puckRadius
config.baseAcceleration, config.paddleMaxSpeed
config.puckMaxSpeed, config.puckMinSpeed
config.paddleVelocityTransfer                 — fraction of paddle velocity added to the puck on a hit
config.frictionCoefficient                    — speed retained per second (v *= coef^dt): always for the puck, only with no active actions for paddles
config.puckIdleTimeout, config.puckIdleKickSpeed — idle puck gets a random kick after this many seconds
config.physicsTimestep                        — fixed physics step (seconds)
```

Braking distance formula: `v² / (2 * config.baseAcceleration)` — use it to decide when to reverse-thrust instead of overshooting a target (see `axisInput` pattern below).

To expose a new constant: add it to `BotConfig`/`BOT_CONFIG` in [src/types.ts](../../../src/types.ts) **and** to `BOT_CONFIG_SCHEMA` in [server/types.ts](../../../server/types.ts) — the server drops the whole config if the shape doesn't match (a unit test guards this).

## Reference implementations (study in this order)
1. [chaser.js](../../../public/ai/chaser.js) — simplest possible bot: move toward the puck on both axes with a deadzone. Start here to understand the basics.
2. [striker.js](../../../public/ai/striker.js) — adds a reusable `axisInput()` helper that avoids overshoot using the braking-distance formula, plus a "return to home position when the puck moves away" behavior.
3. [copilots-best.js](../../../public/ai/copilots-best.js) — advanced: predictive interception (`predictPuckY` simulates wall bounces), shot-angle selection aiming at the far post, emergency goal-line blocking, and corner-deadlock escape. Read this for patterns once the basics work — it's not a good starting template.

## Creating a new bot
1. Copy [template.js](../../../public/ai/template.js) to `public/ai/<your-bot-name>.js`.
2. Implement `setup(config, playerId)` to cache configuration and reset state, and `getActions(gameState)` for frame decisions. Module-level setup values persist across frames; reset strategy state in setup for each game. Each browser page runs one selected bot.
3. Run `npm run ai:manifest` to regenerate `public/ai/manifest.json` — bots not listed there won't appear in the lobby UI. ([scripts/generate-ai-manifest.mjs](../../../scripts/generate-ai-manifest.mjs) discovers `.js` files exporting `getActions` and requires them to export `setup` too.)
4. Test it: run `npm start` (combined game and WebSocket server), open `http://localhost:8080/test-ai.html`, connect, and select the bot from the AI grid — or drive actions manually with `node scripts/test-ai.mjs`.

## Common pitfalls
- Forgetting step 3 (manifest regeneration) — the bot exists but never shows up in the UI.
- Blocking the frame (heavy synchronous math/loops) — bots run on the same event-loop tick as the server's game loop.
- Not clamping targets to `config.paddleBounds[playerId]` before comparing positions — causes jittery movement decisions even though the server clamps the final position anyway.
- Hardcoding "my side" as `playerId === 1 ? left-side : right-side` coordinates instead of deriving it from `config.fieldBounds` / `config.goals` — paddles can be reassigned between P1/P2 slots mid-session.

For the full physics/collision spec (energy transfer coefficients, goal pocket geometry, edge cases), see [requirements.md](../../../requirements.md).
