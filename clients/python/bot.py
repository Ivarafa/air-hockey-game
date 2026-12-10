name = "Python bot"

player_id = None
deadzone = 0


def setup(config, assigned_player_id):
    global player_id, deadzone
    player_id = assigned_player_id
    deadzone = config["puckRadius"] / 2


def get_actions(game_state):
    me = next((player for player in game_state["players"] if player["id"] == player_id), None)
    if me is None:
        return []

    puck = game_state["puck"]
    actions = []
    if puck["x"] > me["x"] + deadzone:
        actions.append("right")
    elif puck["x"] < me["x"] - deadzone:
        actions.append("left")
    if puck["y"] > me["y"] + deadzone:
        actions.append("down")
    elif puck["y"] < me["y"] - deadzone:
        actions.append("up")
    return actions
