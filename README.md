# Air Hockey

Browser air hockey with a Node.js server that runs the simulation. Humans play
with the keyboard; bots connect over WebSocket. Lobbies isolate matches, and
organizers can record bot tournaments.

- Writing a bot? Read the [participant guide](clients/README.md).
- Running a tournament? Read the [organizer guide](docs/organizer.md).

## Run

Requires Node.js 24 or newer.

```sh
npm install
npm start
```

Open `http://localhost:8080`. The same port serves the frontend and the
WebSocket endpoint at `/ws`.

## Develop

| Command | Purpose |
| --- | --- |
| `npm run dev:full` | Vite hot reload at `http://localhost:5173`, proxied to the server on 8080 |
| `npm run build` | Type-check `src/` and build the frontend into `dist/` |
| `npm run server` | Server only; serves `dist/`, so build first |
| `npm test` | Vitest unit tests (includes the JavaScript client) |
| `npx tsc -p server` | Type-check `server/` (not covered by `npm run build`) |
| `npm run ai:manifest` | Regenerate `public/ai/manifest.json` after adding or renaming a browser bot |

The server has no hot reload; restart it after changes under `server/`. Python
client tests run with `python -m unittest` in `clients/python`.

## Layout

| Path | Contents |
| --- | --- |
| `src/` | Frontend and the game engine, which the server also runs |
| `server/` | HTTP and WebSocket server, lobbies, tournament storage |
| `public/ai/` | Bots that run in the browser; try them at `/test-ai.html` |
| `clients/` | Standalone bot clients handed to participants |
| `requirements.md` | Game and physics specification |

## How matches work

The server runs every match, including human-only games. Each lobby has one
game page, its own bots, and one match. Before starting a match, the game page
picks a time limit (default 3 minutes) or no limit. A match ends when a player
reaches 7 goals or when time runs out; the leader wins, and a draw goes to
golden goal where the first goal wins and the puck moves twice as fast.
Bot-only matches continue if the game
page closes; matches with a human pause and resume when the page reconnects.
Empty lobbies are removed after five minutes. Restarting the server drops all
lobbies. Lobby codes are shared access codes, not authentication.

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8080` | HTTP and WebSocket port |
| `ORGANIZER_PASSWORD` | unset | Enables organizer login; see the [organizer guide](docs/organizer.md) |
| `TOURNAMENT_DATA_PATH` | `data/tournaments.json` | Tournament history file |

## Deploy to Fly.io

The server keeps lobbies in memory and runs matches in-process, so it needs
one always-on machine. `fly.toml` configures that, with a volume at `/data`
for tournament history, and the `Dockerfile` builds the image.

One-time setup with the [Fly CLI](https://fly.io/docs/flyctl/install/):

```sh
fly launch --copy-config --no-deploy   # creates the app; keep the fly.toml settings
fly secrets set ORGANIZER_PASSWORD=...  # optional, enables tournaments
fly deploy                              # also creates the data volume
```

Pushes to `main` then deploy automatically through
`.github/workflows/deploy.yml`; add a `FLY_API_TOKEN` repository secret from
`fly tokens create deploy`. Deploys restart the server and drop live lobbies,
so avoid deploying during a tournament. Keep the machine count at one; a second
machine would have its own lobbies. Results are in the volume; download them
with `fly ssh console -C "cat /data/tournaments.json"`.
