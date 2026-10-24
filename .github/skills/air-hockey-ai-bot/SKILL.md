---
name: air-hockey-ai-bot
description: 'Use when writing, reviewing, testing, or debugging AI bot scripts for the air hockey game (public/ai/*.js), or when asked to create a new AI, improve bot strategy, or explain how AI bots plug into the game. Covers the getActions(gameState, playerId) protocol, valid actions, manifest registration, and the test-ai testing workflow.'
---

# Air Hockey AI Bot Protocol

## What This Covers
Bots plug into "API vs API" / "Player vs API" modes over the WebSocket server. Each bot is a plain ES module in `public/ai/` with no build step — it's loaded directly in the browser and re-evaluated every server frame.

## Contract

Required exports:
```js
export const name = 'My Bot';           // shown in the lobby UI
export const description = 'One-liner'; // shown in the lobby UI
export function getActions(gameState, playerId) {
  // return any subset of: 'left' | 'right' | 'up' | 'down'
  return [];
}
```

`getActions` is called once per server frame (~60/s). It must be fast and synchronous — no network calls, no `await`, no heavy loops. Invalid action strings are silently dropped by the server (`VALID_ACTIONS` in [server/types.ts](../../../server/types.ts)).

## `gameState` shape

```
gameState.players[]    { id, x, y, vx, vy, bounds: { minX, maxX, minY, maxY } }
gameState.puck         { x, y, vx, vy }
gameState.score        { player1, player2 }
gameState.gameState    'ongoing' | 'paused' | 'done'
gameState.fieldBounds  { left, right, top, bottom }        — wall positions
gameState.goals.player1.goalLine  { x, y1, y2 }            — P1's own goal (defend this)
gameState.goals.player2.goalLine  { x, y1, y2 }            — P2's own goal (defend this)
gameState.frameNumber
```

Always resolve players defensively:
```js
const me = gameState.players.find(p => p.id === playerId);
if (!me) return [];
```

## Key physics constants (mirror `GAME_CONFIG` in [src/types.ts](../../../src/types.ts))
- `PADDLE_RADIUS = 20`, `PUCK_RADIUS = 10` → contact distance = 30
- `BASE_ACCELERATION = 1800 px/s²`, `PADDLE_MAX_SPEED = 300 px/s`
- `PUCK_MAX_SPEED = 600 px/s`; paddle hits add 40% of paddle velocity after the collision impulse
- Friction retains 85% of speed per second (`0.85^deltaTime`): always for the puck, only with no active actions for paddles
- Braking distance formula: `v² / (2 * accel)` — use it to decide when to reverse-thrust instead of overshooting a target (see `axisInput` pattern below)

## Reference implementations (study in this order)
1. [chaser.js](../../../public/ai/chaser.js) — simplest possible bot: move toward the puck on both axes with a deadzone. Start here to understand the basics.
2. [striker.js](../../../public/ai/striker.js) — adds a reusable `axisInput()` helper that avoids overshoot using the braking-distance formula, plus a "return to home position when the puck moves away" behavior.
3. [copilots-best.js](../../../public/ai/copilots-best.js) — advanced: predictive interception (`predictPuckY` simulates wall bounces), shot-angle selection aiming at the far post, emergency goal-line blocking, and corner-deadlock escape. Read this for patterns once the basics work — it's not a good starting template.

## Creating a new bot
1. Copy [template.js](../../../public/ai/template.js) to `public/ai/<your-bot-name>.js`.
2. Implement `getActions`, keeping it a pure function of `gameState`/`playerId` (avoid module-level mutable state unless intentional — it persists across frames but not across page reloads).
3. Run `npm run ai:manifest` to regenerate `public/ai/manifest.json` — bots not listed there won't appear in the lobby UI. ([scripts/generate-ai-manifest.mjs](../../../scripts/generate-ai-manifest.mjs) auto-discovers any `.js` file exporting `getActions`.)
4. Test it: run `npm start` (dev server + WS server), open `public/test-ai.html`, connect, and select the bot from the AI grid — or drive actions manually with `node scripts/test-ai.mjs`.

## Common pitfalls
- Forgetting step 3 (manifest regeneration) — the bot exists but never shows up in the UI.
- Blocking the frame (heavy synchronous math/loops) — bots run on the same event-loop tick as the server's game loop.
- Not clamping targets to `me.bounds` before comparing positions — causes jittery movement decisions even though the server clamps the final position anyway.
- Hardcoding "my side" as `playerId === 1 ? left-side : right-side` coordinates instead of deriving it from `gameState.fieldBounds` — paddles can be reassigned between P1/P2 slots mid-session.

For the full physics/collision spec (energy transfer coefficients, goal pocket geometry, edge cases), see [requirements.md](../../../requirements.md).
