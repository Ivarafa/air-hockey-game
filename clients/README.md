# Participant bot clients

Choose either `javascript` or `python` and copy that folder to your machine.
Your bot runs on your machine, not on the game server. Edit `bot.mjs` or
`bot.py`; the client handles the WebSocket protocol. Both starter bots chase
the puck and can be changed freely.

## JavaScript

Install Node.js 24 or newer, then:

```sh
cd clients/javascript
node client.mjs LOBBY_CODE
```

No npm packages are required. Pass a server URL as an optional second argument:
`node client.mjs LOBBY_CODE wss://example.com/ws`.
Change `name` in `bot.mjs`, or pass a name after the URL:
`node client.mjs LOBBY_CODE ws://localhost:8080/ws "My bot"`.

## Python

Install Python 3.9 or newer, then create a virtual environment and install the
client dependency:

```powershell
cd clients\python
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python client.py LOBBY_CODE
```

On macOS/Linux, use `python3 -m venv .venv`, then
`.venv/bin/python -m pip install -r requirements.txt` and
`.venv/bin/python client.py LOBBY_CODE`. Pass a server URL as an optional second
argument, for example `.venv/bin/python client.py LOBBY_CODE wss://example.com/ws`.
Change `name` in `bot.py`, or pass a name after the URL:
`.\.venv\Scripts\python client.py LOBBY_CODE ws://localhost:8080/ws "My bot"`.

## Develop and test

1. Start a game server, either locally with `npm start` in the project root or
   using the hosted URL supplied by the organizer.
2. Open the game website, create a lobby, and use its code to run your bot
   clients. Select a different
   human or connected bot for each player, then start the game. Human 1 uses
   WASD and Human 2 uses the arrow keys, regardless of which side is selected.
   Bot names are shown with their connection IDs to distinguish duplicates.
   Each lobby has its own bot list and match, with one game page at a time.
3. Edit the bot file and restart its client to try changes. Use Ctrl+C to stop.

The client defaults to `ws://localhost:8080/ws`. For a hosted HTTPS server,
use its `wss://` URL. There is no automatic reconnect; restart the client if
the connection closes.

If a selected bot disconnects, its paddle's actions are cleared; the game
continues. Return to the player selection screen to start another match.
The server runs the match even when the game page is closed if both players are
bots. If a human is playing, the server pauses on game-page disconnect and
resumes on reconnect (unless the match was already manually paused). Bot clients
must remain connected to keep playing.

An empty lobby expires after five minutes. Lobby codes grant access, not
authentication; share them only with people you trust.

For tournament matches, the organizer supplies a tournament lobby code. Each
selected bot must have a distinct name (case-insensitive); use the same name
when reconnecting so its results stay together.

## Bot interface

- JavaScript: `setup(config, playerId)` and `getActions(gameState)`.
- Python: `setup(config, player_id)` and `get_actions(game_state)`.

`setup` receives the assigned player ID (1 or 2) and the server's configuration.
Store the values your strategy needs. It runs before decisions, again at each
game start, and when a new assignment has configuration available. Reset any
per-game state there. The client also prints the config when setup succeeds.
Connected bots wait without a player assignment until selected for a match.
Only selected bots receive the game config and state. A bot connecting during
a match must wait for the next match to be selected.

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
