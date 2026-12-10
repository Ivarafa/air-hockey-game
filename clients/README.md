# Participant bot clients

Choose either `javascript` or `python` and copy that folder to your machine.
Your bot runs on your machine, not on the game server. Edit `bot.mjs` or
`bot.py`; the client handles the WebSocket protocol. Both starter bots chase
the puck and can be changed freely.

## JavaScript

Install Node.js 24 or newer, then:

```sh
cd clients/javascript
node client.mjs
```

No npm packages are required. Pass a server URL as an optional argument:
`node client.mjs wss://example.com/ws`.

## Python

Install Python 3.9 or newer, then create a virtual environment and install the
client dependency:

```powershell
cd clients\python
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python client.py
```

On macOS/Linux, use `python3 -m venv .venv`, then
`.venv/bin/python -m pip install -r requirements.txt` and
`.venv/bin/python client.py`. Pass a server URL as an optional argument, for
example `.venv/bin/python client.py wss://example.com/ws`.

## Develop and test

1. Start a game server, either locally with `npm start` in the project root or
   using the hosted URL supplied by the organizer.
2. Open the game website, select Player vs API or API vs API, and run one client
   for each bot slot. Start the game in the lobby when the slots are filled.
   The current server supports one game at a time; it does not yet have
   separate participant lobbies.
3. Edit the bot file and restart its client to try changes. Use Ctrl+C to stop.

The client defaults to `ws://localhost:8080/ws`. For a hosted HTTPS server,
use its `wss://` URL. There is no automatic reconnect; restart the client if
the connection closes.

The current game does not clear a paddle's last actions when its bot
disconnects. Pause or restart the game when stopping a bot during a match.

## Bot interface

- JavaScript: `setup(config, playerId)` and `getActions(gameState)`.
- Python: `setup(config, player_id)` and `get_actions(game_state)`.

`setup` receives the assigned player ID (1 or 2) and the server's configuration.
Store the values your strategy needs. It runs before decisions, again at each
game start, and when a new assignment has configuration available. Reset any
per-game state there. The client also prints the config when setup succeeds.
When joining before a game starts, config is not available until it starts;
after reassignment, decisions wait for the next config.

Each state update calls `getActions`/`get_actions` with a dictionary-like
object containing `players`, `puck`, `score`, `gameState`, and `frameNumber`.
Players have `id`, `x`, `y`, `vx`, and `vy`; the puck has `x`, `y`, `vx`, and
`vy`. Find your player using the ID from setup. Return an array/list containing
any of `"left"`, `"right"`, `"up"` and `"down"`, or an empty array/list to
release all directions. Keep decisions fast; they run for each received frame.

The config contains:

| Key | Meaning |
| --- | --- |
| `fieldBounds` | Wall coordinates: `left`, `right`, `top`, `bottom` |
| `goals.player1.goalLine`, `goals.player2.goalLine` | Each player's own goal: `x`, `y1`, `y2` |
| `paddleBounds` | Movement limits for players `"1"` and `"2"`: `minX`, `maxX`, `minY`, `maxY` |
| `paddleRadius`, `puckRadius` | Object radii |
| `baseAcceleration`, `paddleMaxSpeed`, `puckMaxSpeed`, `puckMinSpeed` | Physics values |
| `frictionCoefficient`, `paddleVelocityTransfer` | Friction and collision velocity transfer |
| `puckIdleTimeout`, `puckIdleKickSpeed`, `physicsTimestep` | Idle recovery and simulation timestep |

In Python, JSON object keys are strings: use `config["paddleBounds"][str(player_id)]`.
Do not hardcode which side you are on; use the assigned player's goal and bounds.
Setup and decision errors are reported and stop the client rather than silently
continuing with stale actions.
