import unittest
from unittest.mock import Mock

from client import MessageHandler


class MessageHandlerTests(unittest.TestCase):
    def test_waits_for_config_and_reassignment(self):
        bot = Mock()
        bot.get_actions.return_value = ["left", "up"]
        send = Mock()
        handler = MessageHandler(bot, send, lambda _: None)
        handler.handle({"type": "connected", "connectionId": "abc", "playerId": None, "config": None})
        handler.handle({"type": "gameState", "frameNumber": 1})
        bot.get_actions.assert_not_called()

        config = {"puckRadius": 10}
        handler.handle({"type": "reassigned", "connectionId": "abc", "playerId": 1})
        handler.handle({"type": "gameStart", "config": config})
        handler.handle({"type": "gameState", "frameNumber": 2})
        bot.setup.assert_called_with(config, 1)
        send.assert_called_with({"type": "actions", "connectionId": "abc", "actions": ["left", "up"]})

        handler.handle({"type": "reassigned", "connectionId": "abc", "playerId": 2})
        handler.handle({"type": "gameState", "frameNumber": 3})
        self.assertEqual(bot.get_actions.call_count, 1)
        send.assert_called_with({"type": "actions", "connectionId": "abc", "actions": []})
        handler.handle({"type": "gameStart", "config": config})
        bot.setup.assert_called_with(config, 2)
        handler.handle({"type": "unassigned"})
        handler.handle({"type": "gameState", "frameNumber": 4})
        self.assertEqual(bot.get_actions.call_count, 1)

    def test_midgame_join_and_invalid_actions_or_config(self):
        bot = Mock()
        bot.get_actions.return_value = ["invalid"]
        handler = MessageHandler(bot, Mock(), lambda _: None)
        handler.handle({"type": "connected", "connectionId": "abc", "playerId": 2, "config": {"puckRadius": 10}})
        bot.setup.assert_called_once()
        with self.assertRaisesRegex(ValueError, "valid actions"):
            handler.handle({"type": "gameState"})
        with self.assertRaisesRegex(ValueError, "valid config"):
            handler.handle({"type": "gameStart", "config": None})

    def test_setup_failure_does_not_enable_decisions(self):
        bot = Mock()
        bot.setup.side_effect = ValueError("setup failed")
        handler = MessageHandler(bot, Mock(), lambda _: None)
        with self.assertRaisesRegex(ValueError, "setup failed"):
            handler.handle({"type": "connected", "connectionId": "abc", "playerId": 1, "config": {}})
        handler.handle({"type": "gameState"})
        bot.get_actions.assert_not_called()


if __name__ == "__main__":
    unittest.main()
