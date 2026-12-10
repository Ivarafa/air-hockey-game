import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as bot from './bot.mjs';

const VALID_ACTIONS = new Set(['left', 'right', 'up', 'down']);

export function createMessageHandler(bot, send, log = console.log) {
  let connectionId = null;
  let playerId = null;
  let ready = false;

  function sendActions(actions) {
    send({ type: 'actions', connectionId, actions });
  }

  function setup(config) {
    ready = false;
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error('Game started without a valid config');
    }
    if (playerId !== 1 && playerId !== 2) throw new Error('Missing player assignment');
    bot.setup(config, playerId);
    ready = true;
    log(`Bot ready as Player ${playerId}. Config: ${JSON.stringify(config)}`);
  }

  return (message) => {
    switch (message.type) {
      case 'connected':
      case 'reassigned':
        ready = false;
        if (typeof message.connectionId !== 'string' || !message.connectionId ||
            (message.playerId !== null && message.playerId !== 1 && message.playerId !== 2)) {
          throw new Error('Invalid player assignment');
        }
        connectionId = message.connectionId;
        playerId = message.playerId;
        log(playerId === null ? `Connected as ${connectionId}; waiting for selection` : `Assigned Player ${playerId}`);
        if (playerId !== null) {
          sendActions([]);
          if (message.config != null) setup(message.config);
        }
        break;
      case 'unassigned':
        ready = false;
        playerId = null;
        log('Waiting for selection');
        break;
      case 'gameStart':
        ready = false;
        if (!connectionId) throw new Error('Game started before player assignment');
        sendActions([]);
        setup(message.config);
        break;
      case 'gameState': {
        if (!ready) break;
        const actions = bot.getActions(message);
        if (!Array.isArray(actions) || actions.some(action => !VALID_ACTIONS.has(action))) {
          throw new Error('getActions must return an array of valid actions');
        }
        sendActions(actions);
        break;
      }
    }
  };
}

function run(url, name, lobbyCode) {
  const ws = new WebSocket(url);
  const handleMessage = createMessageHandler(bot, message => ws.send(JSON.stringify(message)));
  let failed = false;
  ws.addEventListener('open', () => {
    console.log(`Connected to ${url}; registering bot`);
    ws.send(JSON.stringify({ type: 'aiConnect', name, lobbyCode }));
  });
  ws.addEventListener('message', event => {
    try {
      handleMessage(JSON.parse(event.data));
    } catch (error) {
      console.error('Bot client error:', error);
      failed = true;
      process.exitCode = 1;
      ws.close();
    }
  });
  ws.addEventListener('error', () => {
    console.error(`WebSocket connection error: ${url}`);
    failed = true;
    process.exitCode = 1;
  });
  ws.addEventListener('close', event => {
    if (event.code !== 1000 && !failed) {
      console.error(`Connection closed (${event.code}): ${event.reason || 'No reason provided'}`);
      process.exitCode = 1;
    } else {
      console.log('Connection closed');
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const lobbyCode = process.argv[2];
  if (!lobbyCode) {
    console.error('Usage: node client.mjs <lobby-code> [server-url] [bot-name]');
    process.exitCode = 1;
  } else {
    run(process.argv[3] ?? 'ws://localhost:8080/ws', process.argv[4] ?? bot.name ?? 'JavaScript bot', lobbyCode);
  }
}
