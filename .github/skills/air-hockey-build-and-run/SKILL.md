---
name: air-hockey-build-and-run
description: 'Use whenever building, testing, or running the air hockey app — starting the dev server, the WebSocket server, producing a production build, or verifying a change before considering it done. Covers the npm scripts, correct startup order/ports, and a pre-completion checklist.'
---

# Building, Testing & Running the App

## npm scripts (from `package.json`)
| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server for the client only (default `http://localhost:5173`) |
| `npm run server` | Serves the existing frontend build and WebSockets at `http://localhost:8080` via `node --experimental-strip-types`; run `npm run build` first |
| `npm start` | Builds the frontend and starts the combined HTTP and WebSocket server |
| `npm run dev:full` | Builds once, then runs Vite and the server concurrently; Vite proxies WebSockets for frontend hot reload |
| `npm run build` | `tsc` (type-check, no emit) then `vite build` — a `tsc` error is a build failure, not a warning |
| `npm run preview` | Serves the production build locally |
| `npm run ai:manifest` | Regenerates `public/ai/manifest.json` from files in `public/ai/` — required after adding/renaming/removing an AI bot script |

## Startup order
1. If the task only touches client-only UI/rendering/menu logic with no AI/API mode involved, `npm run dev` alone is enough to smoke-test.
2. If the task touches anything AI/API/WebSocket-related (bots, lobby, `WebSocketManager.ts`, `server/**`), use `npm start` for the combined server or `npm run dev:full` for frontend hot reload.
3. The WS server has no hot reload (`--experimental-strip-types` runs the file directly) — restart it after any `server/**` change before re-testing.

## Testing
Use the `air-hockey-unit-testing` skill for Vitest (`npm test`) and the `air-hockey-playwright-testing` skill for Playwright (`npx playwright test`) conventions in this repo.

## Pre-completion checklist
Before considering a code change done:
1. `npm run build` succeeds (catches TypeScript errors across `src/`; note `server/` has its own [tsconfig.json](../../server/tsconfig.json) and isn't covered by the root build — type-check it separately if you changed server code).
2. `npm test` passes, if unit tests exist for the area touched.
3. If behavior actually changed (not just internal refactor), do one manual smoke pass via `npm start` for the relevant mode.
4. If `public/ai/*.js` changed, confirm `npm run ai:manifest` was run.
