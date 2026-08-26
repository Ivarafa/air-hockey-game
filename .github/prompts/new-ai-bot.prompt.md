---
description: "Scaffold a new AI bot for the air hockey API-vs-API mode and register it in the manifest."
argument-hint: "botName=MyBot strategy=..."
---
Create a new AI bot for the air hockey game, following the `air-hockey-ai-bot` skill's protocol.

Bot name: ${input:botName:Name shown in the lobby UI}
Strategy: ${input:strategy:Short description of how it should play}

Steps:
1. Read [template.js](../../public/ai/template.js) for the required exports and `gameState` shape, and skim [chaser.js](../../public/ai/chaser.js) / [striker.js](../../public/ai/striker.js) for patterns appropriate to the requested strategy's complexity.
2. Create `public/ai/<kebab-case-name>.js` exporting `name`, `description`, and `getActions(gameState, playerId)` implementing the requested strategy. Guard against `me` being undefined, keep the function synchronous, and derive "my side of the field" from `gameState.fieldBounds` rather than hardcoding coordinates by `playerId`.
3. Run `npm run ai:manifest` to register the bot.
4. Tell the user how to test it: run `npm start`, open `public/test-ai.html`, and select the new bot from the AI grid.

Do not modify existing bot files unless asked.
