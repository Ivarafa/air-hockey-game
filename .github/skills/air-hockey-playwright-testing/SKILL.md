---
name: air-hockey-playwright-testing
description: 'Use when writing or reviewing Playwright end-to-end tests for the air hockey game (menu flows, gameplay, WebSocket/AI modes). Covers Playwright setup, how to test a canvas-based game, and server/dev-server orchestration.'
---

# End-to-End Testing (Playwright)

## Framework
This project uses **Playwright** for end-to-end tests.

## Check before setup
Before doing anything else, check whether Playwright is already set up: look for `@playwright/test` in `package.json` `devDependencies` and a `playwright.config.ts` at the repo root. If both are present, skip straight to writing specs below — do not reinstall or overwrite the existing config.

Only if it's genuinely missing, set it up once:
```bash
npm install -D @playwright/test
```
Create `playwright.config.ts` at the repo root with a `webServer` entry that starts the Vite dev server (and the WebSocket server if the test needs API/AI modes):
```ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
  },
  use: { baseURL: 'http://localhost:5173' },
});
```
For scenarios needing the WebSocket server too (Player-vs-API, API-vs-API lobby), either add a second `webServer` entry running `npm run server`, or start it in a `globalSetup` script — check the actual port/URL in [server/index.ts](../../../server/index.ts) (currently 8080) before wiring this up.

## File convention
Place specs under `e2e/*.spec.ts`.

## Testing a canvas game
The game renders to a single `<canvas id="gameCanvas">` — you can't query paddle/puck positions from the DOM. Prefer asserting on the things that *are* real DOM: menu text/buttons, the score display div (`#scoreDisplay`), and keyboard-driven state changes, rather than pixel/image comparisons unless the user explicitly wants visual regression tests.

Useful patterns:
- Menu navigation: click menu options or send `ArrowDown`/`ArrowUp`/`Enter` and assert the resulting menu/game screen via visible text.
- Gameplay smoke test: start a Player-vs-Player game, send WASD/Arrow key events via `page.keyboard.press`, and assert the score display updates `expect(locator).toHaveText(...)` — let Playwright's auto-retry handle timing instead of fixed `waitForTimeout`.
- Pause flow: press `Escape` mid-game and assert the pause menu appears; press again and assert it resumes.
- API/AI modes: these depend on the WebSocket server being up — treat as a separate, slower test suite rather than mixing into fast UI smoke tests.

## Determinism
Physics runs on `requestAnimationFrame` with continuous motion — don't assert exact paddle/puck coordinates. Assert discrete, observable outcomes (score changed, state changed, an element became visible) and let Playwright's built-in waiting/retry handle timing.

## Running
```bash
npx playwright test
npx playwright test --ui   # interactive debugging
```
