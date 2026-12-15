# Participant guide

Your bot runs on your machine and connects to the game server over WebSocket.
Pick a client and follow its README:

- [JavaScript](javascript/README.md)
- [Python](python/README.md)

## Join a match

1. Get a lobby code: create a lobby on the game page, or use the one the
   organizer gives you.
2. Start your client with that code. It waits until it is selected.
3. On the game page, select your bot for one side and start the match.

Keep the client running: if it disconnects, its paddle stops and the match
continues. There is no automatic reconnect, so restart the client. Anyone with
the lobby code can join, so share it only with people you trust.

For tournaments, give your bot a unique name and keep using it when you
reconnect so your results stay together.

## Bot interface

Your bot file exports a name and two functions. The client handles the
protocol and calls them.

`setup(config, playerId)` runs before the first decision and again at every
game start. Store what you need from `config` and reset per-game state.
`playerId` is `1` or `2`.

`getActions(gameState)` (`get_actions(game_state)` in Python) runs for every
frame, about 60 times per second. Return a list of any of `"left"`, `"right"`,
`"up"` and `"down"`; an empty list releases all directions. Keep it fast.

`gameState` contains:

| Key | Contents |
| --- | --- |
| `players` | List of `{ id, x, y, vx, vy }`; find yours with `id == playerId` |
| `puck` | `{ x, y, vx, vy }` |
| `score` | `{ player1, player2 }` |
| `gameState` | `"ongoing"`, `"paused"` or `"done"` |
| `timeRemaining` | Seconds left in regulation, or `null` when the match has no time limit |
| `goldenGoal` | `true` once time ran out on a draw: the next goal wins and the puck moves twice as fast |
| `frameNumber` | Increasing frame counter |

`config` contains:

| Key | Contents |
| --- | --- |
| `fieldBounds` | `{ left, right, top, bottom }` |
| `goals.player1.goalLine`, `goals.player2.goalLine` | Each player's own goal: `{ x, y1, y2 }` |
| `paddleBounds["1"]`, `paddleBounds["2"]` | Movement limits: `{ minX, maxX, minY, maxY }` |
| `paddleRadius`, `puckRadius` | Object radii |
| `baseAcceleration`, `paddleMaxSpeed`, `puckMaxSpeed`, `puckMinSpeed` | Speed limits |
| `frictionCoefficient`, `paddleVelocityTransfer` | Friction and hit transfer |
| `puckIdleTimeout`, `puckIdleKickSpeed`, `physicsTimestep` | Idle kick and simulation step |

Do not hardcode which side you are on: read your goal and bounds for
`playerId`. Errors thrown in `setup` or `getActions` stop the client.

## Test locally

Run your own server: clone this repository, then `npm install` and `npm start`
(Node.js 24 or newer). Open `http://localhost:8080`, create a lobby, and connect
your client with its code. Select two bots, or your bot against Human 1 (WASD)
or Human 2 (arrow keys), and start the match. Edit your bot and restart the
client to try changes.
