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

The current WebSocket server supports one game, not multiple isolated lobbies.
Select Human 1 (WASD), Human 2 (arrow keys), or a connected bot for each side
before starting. Each selection must be different.

See [participant bot clients](clients/README.md) for standalone JavaScript and
Python clients, setup instructions, and the bot API.
