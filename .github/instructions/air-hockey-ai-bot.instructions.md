---
description: "Use when creating or editing AI bot scripts in public/ai/*.js. Defines the getActions(gameState, playerId) contract for the air hockey API-vs-API mode."
applyTo: "public/ai/**/*.js"
---

# Air Hockey AI Bot Contract

Every file here is a plain ES module, loaded directly by the browser (no build step) and re-evaluated once per server frame (~60/s). Keep `getActions` synchronous and fast — no `await`, no network calls, no heavy loops.

Required exports:
```js
export const name = 'My Bot';
export const description = 'One-liner shown in the lobby UI';
export function getActions(gameState, playerId) {
  return []; // any subset of 'left' | 'right' | 'up' | 'down'
}
```

`gameState` gives you:
- `players[]` → `{ id, x, y, vx, vy, bounds }`
- `puck` → `{ x, y, vx, vy }`
- `fieldBounds` → `{ left, right, top, bottom }`
- `goals.player1.goalLine` / `goals.player2.goalLine` → `{ x, y1, y2 }`
- `score`, `gameState` ('ongoing'|'paused'|'done'), `frameNumber`

Always guard: `const me = gameState.players.find(p => p.id === playerId); if (!me) return [];`

Derive "my side of the field" from `gameState.fieldBounds`, never hardcode left/right by `playerId` — slots can be reassigned.

After adding or renaming a bot file, run `npm run ai:manifest` — the lobby UI only lists bots present in `public/ai/manifest.json`.

For worked examples (chaser → striker → copilots-best), physics constants, and the test workflow, use the `air-hockey-ai-bot` skill.
