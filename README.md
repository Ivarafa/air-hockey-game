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

## Tournament organizer

Set the `ORGANIZER_PASSWORD` environment variable to a strong, unique password
before starting the server. If it is unset, organizer login is disabled.
Use HTTPS/WSS for remote access: the password and organizer session token are
not protected on an unencrypted connection. Do not commit the password.

Create a lobby, open **Tournament organizer**, and sign in. Create a named
tournament or select an existing one, then close the panel. Have both bots join
that lobby with distinct names and select them for each match. Tournament
matches are bot-only. Finished matches are recorded automatically; each win
earns one point. Open the organizer panel to see results and standings. Press
Escape after a finished match to return to setup. Aborted matches are not
recorded; a disconnected bot's actions are cleared and the match continues.

The organizer controls and the tournament lobby's game page are protected by
the password; bots join with the lobby code.
An organizer can reconnect to the lobby using its code and password. The
browser stores a session token for automatic reconnect and page reload. Bot
names are self-reported, not authenticated identities: only run a tournament
with trusted participants and verify who owns each bot.

Tournament history is stored in `data/tournaments.json` (or the file named by
`TOURNAMENT_DATA_PATH`). Back it up and keep it across deployments. A failed
result save is shown in the game and must be retried before ending the match.
There is no result editing or automatic schedule yet. The file is designed for
a single server process.
