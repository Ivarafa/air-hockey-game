import argparse
import json
import sys

import bot


VALID_ACTIONS = {"left", "right", "up", "down"}


class MessageHandler:
    def __init__(self, bot_module, send, log=print):
        self.bot = bot_module
        self.send = send
        self.log = log
        self.connection_id = None
        self.player_id = None
        self.ready = False

    def send_actions(self, actions):
        self.send({"type": "actions", "connectionId": self.connection_id, "actions": actions})

    def setup(self, config):
        self.ready = False
        if not isinstance(config, dict):
            raise ValueError("Game started without a valid config")
        if self.player_id not in (1, 2):
            raise ValueError("Missing player assignment")
        self.bot.setup(config, self.player_id)
        self.ready = True
        self.log(f"Bot ready as Player {self.player_id}. Config: {json.dumps(config)}")

    def handle(self, message):
        message_type = message.get("type")
        if message_type in ("connected", "reassigned"):
            self.ready = False
            connection_id = message.get("connectionId")
            player_id = message.get("playerId")
            if not isinstance(connection_id, str) or not connection_id or (
                player_id is not None and (type(player_id) is not int or player_id not in (1, 2))
            ):
                raise ValueError("Invalid player assignment")
            self.connection_id = connection_id
            self.player_id = player_id
            if player_id is None:
                self.log(f"Connected as {connection_id}; waiting for selection")
            else:
                self.log(f"Assigned Player {player_id}")
                self.send_actions([])
                if message.get("config") is not None:
                    self.setup(message["config"])
        elif message_type == "unassigned":
            self.ready = False
            self.player_id = None
            self.log("Waiting for selection")
        elif message_type == "gameStart":
            self.ready = False
            if not self.connection_id:
                raise ValueError("Game started before player assignment")
            self.send_actions([])
            self.setup(message.get("config"))
        elif message_type == "gameState" and self.ready:
            actions = self.bot.get_actions(message)
            if not isinstance(actions, list) or any(
                not isinstance(action, str) or action not in VALID_ACTIONS for action in actions
            ):
                raise ValueError("get_actions must return a list of valid actions")
            self.send_actions(actions)


def main():
    from websockets.sync.client import connect

    parser = argparse.ArgumentParser(description="Connect an air hockey bot")
    parser.add_argument("lobby_code", help="Code of the lobby to join")
    parser.add_argument("url", nargs="?", default="ws://localhost:8080/ws", help="WebSocket server URL")
    parser.add_argument("name", nargs="?", default=bot.name, help="Name shown in the player selector")
    args = parser.parse_args()

    with connect(args.url) as websocket:
        print(f"Connected to {args.url}; registering bot", flush=True)
        websocket.send(json.dumps({"type": "aiConnect", "name": args.name, "lobbyCode": args.lobby_code}))
        handler = MessageHandler(bot, lambda message: websocket.send(json.dumps(message)))
        for raw in websocket:
            handler.handle(json.loads(raw))
    print("Connection closed")


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nStopped")
    except Exception as error:
        print(f"Bot client error: {error}", file=sys.stderr)
        sys.exit(1)
