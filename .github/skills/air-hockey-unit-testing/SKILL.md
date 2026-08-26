---
name: air-hockey-unit-testing
description: 'Use when writing or reviewing unit tests for the air hockey game logic (collision, physics, entities, game state, server message routing). Covers Vitest setup, what to test vs. mock, and file conventions.'
---

# Unit Testing (Vitest)

## Framework
This project uses **Vitest** for unit tests — it shares Vite's config/transform pipeline, needs no extra bundler setup, and has first-class TypeScript support.

## Check before setup
Before doing anything else, check whether Vitest is already set up: look for `vitest` in `package.json` `devDependencies` and a `test` script. If it's present, skip straight to writing tests below — do not reinstall or reconfigure anything.

Only if it's genuinely missing, set it up once:
```bash
npm install -D vitest
```
Add to `package.json` scripts:
```json
"test": "vitest run",
"test:watch": "vitest"
```
No separate `vitest.config.ts` is needed unless you must diverge from `vite.config` — Vitest reads it automatically.

## File convention
Co-locate tests next to the module they cover: `Foo.ts` → `Foo.test.ts` in the same folder. This matches the existing one-class-per-file structure in `src/core/`, `src/entities/`, and `server/`.

## What to test (per `copilot-instructions.md`: test game logic, not rendering)
- `CollisionSystem.ts` — circle-circle (paddle-puck), circle-rect (puck-wall), goal-pocket opening detection, edge cases (tunneling at high speed, simultaneous collisions)
- `Puck.ts` / `Player.ts` — acceleration/friction integration, max-speed clamping, paddle boundary/goal-area clamping
- `Game.ts` — state transitions (`ongoing` ↔ `paused` ↔ `done`), score/goal handling, reset positions after a goal
- `ConnectionManager.ts` / `MessageRouter.ts` (server) — AI/game client registration, player slot (re)assignment, message routing, rate limiting
- Pure helper functions anywhere (vector math, normalization, clamping)

## What NOT to unit test
- `Renderer.ts` / `MenuRenderer.ts` — canvas drawing calls. If a seam must be verified, assert *what* is drawn by mocking a minimal `CanvasRenderingContext2D` stub (a plain object with the handful of methods used), not real canvas output.
- `WebSocketManager.ts` end-to-end wire behavior — mock the `WebSocket` interface (see `AiClient`/`ws` usage in [server/types.ts](../../../server/types.ts)) instead of opening real sockets in unit tests.

## Physics test style
Physics constants live in `GAME_CONFIG` ([src/types.ts](../../../src/types.ts)) — import them rather than re-hardcoding magic numbers in assertions, so tests stay correct if constants change intentionally. For edge cases like "puck never exceeds max speed" or "friction never reverses velocity direction," prefer a handful of explicit boundary-value cases over building out a property-based testing setup (e.g. fast-check) — only reach for that if the user specifically asks for broader physics invariant coverage.

## Running
```bash
npm test          # single run
npm run test:watch
```
