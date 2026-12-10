/**
 * Manual AI test client
 * Usage:  node scripts/test-ai.mjs <lobby-code> [server-url]
 *
 * Commands (type and press Enter):
 *   left up         → send actions ["left", "up"]
 *   right           → send action  ["right"]
 *   stop  (or "")   → send empty actions []
 *   state           → print last received game state summary
 *   quit            → disconnect and exit
 */

import { WebSocket } from 'ws';
import readline from 'readline';

const lobbyCode = process.argv[2];
if (!lobbyCode) {
  console.error('Usage: node scripts/test-ai.mjs <lobby-code> [server-url]');
  process.exit(1);
}
const WS_URL = process.argv[3] ?? 'ws://localhost:8080/ws';

const ws = new WebSocket(WS_URL);
let connectionId = null;
let playerId = null;
let lastState = null;

ws.on('open', () => {
  console.log(`[client] Connected to ${WS_URL}`);
  // Send initial message so server assigns a player slot and responds with connectionId
  ws.send(JSON.stringify({ type: 'aiConnect', lobbyCode }));
  console.log('[client] Waiting for server handshake...\n');
});

ws.on('message', (raw) => {
  let msg;
  try {
    msg = JSON.parse(raw.toString());
  } catch {
    console.log('[client] Non-JSON message:', raw.toString());
    return;
  }

  switch (msg.type) {
    case 'reassigned':
      connectionId = msg.connectionId;
      playerId = msg.playerId;
      console.log(`\n[server] Reassigned → now Player ${playerId}`);
      printPrompt();
      break;

    case 'connected':
      connectionId = msg.connectionId;
      playerId = msg.playerId;
      console.log(`\n[server] Connected as Player ${playerId}`);
      console.log(`         connectionId: ${connectionId}`);
      console.log(`         ${msg.message}\n`);
      printPrompt();
      break;

    case 'gameStart':
      console.log('\n[server] *** GAME STARTED ***');
      lastState = msg.gameState;
      printStateSummary(msg.gameState);
      console.log('  Config:', msg.config ? JSON.stringify(msg.config) : '(none)');
      printPrompt();
      break;

    case 'gameState':
      lastState = msg;
      // Only print a dot to avoid flooding the terminal
      process.stdout.write('.');
      break;

    default:
      console.log('\n[server]', JSON.stringify(msg, null, 2));
      printPrompt();
  }
});

ws.on('close', (code, reason) => {
  console.log(`\n[client] Connection closed (${code}): ${reason}`);
  process.exit(code === 1000 ? 0 : 1);
});

ws.on('error', (err) => {
  console.error('[client] Error:', err.message);
  process.exit(1);
});

// --- Readline interface ---

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });

function printPrompt() {
  process.stdout.write('\n> ');
}

rl.on('line', (line) => {
  const input = line.trim().toLowerCase();

  if (input === 'quit' || input === 'exit') {
    ws.close();
    return;
  }

  if (input === 'state') {
    if (lastState) {
      printStateSummary(lastState);
    } else {
      console.log('[client] No state received yet');
    }
    printPrompt();
    return;
  }

  if (!connectionId) {
    console.log('[client] Not yet connected — no connectionId received');
    printPrompt();
    return;
  }

  const VALID = new Set(['left', 'right', 'up', 'down']);
  const tokens = input === 'stop' || input === '' ? [] : input.split(/\s+/);
  const actions = tokens.filter(t => VALID.has(t));

  const invalidTokens = tokens.filter(t => !VALID.has(t));
  if (invalidTokens.length > 0) {
    console.log(`[client] Unknown actions ignored: ${invalidTokens.join(', ')}`);
  }

  const msg = JSON.stringify({ type: 'actions', connectionId, actions, timestamp: Date.now() });
  ws.send(msg);
  console.log(`[client] Sent actions: [${actions.join(', ') || '(none)'}]`);
  printPrompt();
});

rl.on('close', () => ws.close());

// --- Helpers ---

function printStateSummary(state) {
  if (!state) return;
  const p = state.players ?? [];
  const puck = state.puck ?? {};
  const score = state.score ?? {};
  console.log('\n--- Game State ---');
  console.log(`  Score:  P1 ${score.player1 ?? '?'} — P2 ${score.player2 ?? '?'}`);
  console.log(`  State:  ${state.gameState ?? '?'}`);
  console.log(`  Puck:   x=${fmt(puck.x)} y=${fmt(puck.y)} vx=${fmt(puck.vx)} vy=${fmt(puck.vy)}`);
  for (const pl of p) {
    console.log(`  P${pl.id}:     x=${fmt(pl.x)} y=${fmt(pl.y)} vx=${fmt(pl.vx)} vy=${fmt(pl.vy)} actions=[${(pl.activeActions ?? []).join(',')}]`);
  }
  console.log('------------------');
}

function fmt(n) {
  return n != null ? Number(n).toFixed(1) : '?';
}

console.log('Air Hockey — manual AI test client');
console.log('Commands: left / right / up / down  (space-separated), stop, state, quit\n');
