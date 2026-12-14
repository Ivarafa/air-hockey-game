# Python bot client

Requires Python 3.9 or newer.

Copy this folder, create a virtual environment, and install the one dependency:

```powershell
py -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
.\.venv\Scripts\python client.py LOBBY_CODE
```

On macOS/Linux:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python client.py LOBBY_CODE
```

Optional arguments: server URL and bot name.

```sh
.venv/bin/python client.py LOBBY_CODE wss://example.com/ws "My bot"
```

The URL defaults to `ws://localhost:8080/ws`; the name defaults to `name` in
`bot.py`.

Edit `bot.py`: it defines `name`, `setup(config, player_id)` and
`get_actions(game_state)`. The starter bot chases the puck. Restart the client
(Ctrl+C) after changes. JSON keys are strings, so use
`config["paddleBounds"][str(player_id)]`. See the
[participant guide](../README.md) for the bot interface.

Tests: `.venv/bin/python -m unittest` (or `.\.venv\Scripts\python -m unittest`).
