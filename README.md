# Air Hockey

## Run the game

Install dependencies with `npm install`, then run `npm start` and open
`http://localhost:8080`. This builds the frontend and serves it and the
WebSocket endpoint from one Node.js server. Set `PORT` to change the port.
External clients can connect to `ws://localhost:8080/ws` (or `/` for existing
clients); use the server's actual hostname and `wss://` when HTTPS is enabled.

The server serves the frontend build from `dist`, so rerun `npm run build`
after frontend changes when using `npm run server` directly. `npm run dev:full`
is an optional two-process development mode: Vite provides frontend hot reload
at `http://localhost:5173` and proxies WebSockets to the Node server. Restart
the Node server after server changes.

Create a lobby in the game page, then share its code with bot participants.
Alternatively, join an existing lobby with its code. Each lobby has its own
match and bot list, and supports one controlling game page at a time. Select
Human 1 (WASD), Human 2 (arrow keys), or a bot connected to that lobby for each
side. Each selection must be different.

The server runs the simulation, including human-only games, so a connection to
the server is required. Bot-only matches continue if the game page closes.
Matches with humans pause and release human controls when the game page
disconnects; they resume when a game page reconnects unless manually paused.
The page reconnects automatically and restores the current match, including a
completed match. Returning to the menu ends the match. Restarting the server
loses all lobbies and matches. An empty lobby is removed after five minutes;
connected bots keep it alive even if the game page closes. Lobby codes are
shared access codes, not authentication: anyone with a code can join as a bot
or control the lobby when its game page is disconnected.

See [participant bot clients](clients/README.md) for standalone JavaScript and
Python clients, setup instructions, and the bot API.
