# JavaScript bot client

Requires Node.js 24 or newer. No npm packages.

Copy this folder, then run:

```sh
node client.mjs LOBBY_CODE
```

Optional arguments: server URL and bot name.

```sh
node client.mjs LOBBY_CODE wss://example.com/ws "My bot"
```

The URL defaults to `ws://localhost:8080/ws`; the name defaults to `name` in
`bot.mjs`.

Edit `bot.mjs`: it exports `name`, `setup(config, playerId)` and
`getActions(gameState)`. The starter bot chases the puck. Restart the client
(Ctrl+C) after changes. See the [participant guide](../README.md) for the bot
interface.

`client.test.js` runs with `npm test` from the repository root.
