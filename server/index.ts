import { WebSocketServer, WebSocket } from 'ws';
import { randomUUID } from 'crypto';

const PORT = 8080;

// --- Types ---

type GameAction = 'left' | 'right' | 'up' | 'down';
const VALID_ACTIONS = new Set<string>(['left', 'right', 'up', 'down']);

type ServerGameMode = 'player-vs-player' | 'player-vs-api' | 'api-vs-api';

interface AiClient {
  ws: WebSocket;
  connectionId: string;
  playerId: 1 | 2;
}

// --- State ---

let gameClient: WebSocket | null = null;
let gameMode: ServerGameMode = 'player-vs-player';
// playerSlots[0] = player 1, playerSlots[1] = player 2
const playerSlots: [AiClient | null, AiClient | null] = [null, null];
// Slots reserved for human players (not available for AI connections)
const humanSlots = new Set<number>();
const aiByConnectionId = new Map<string, AiClient>();

// --- Server ---

const wss = new WebSocketServer({ port: PORT });

wss.on('connection', (ws: WebSocket) => {
  let role: 'game' | 'ai' | null = null;
  let myConnectionId: string | null = null;

  // Per-connection rate limiting (max 60 messages/second)
  let messageCount = 0;
  const rateLimitTimer = setInterval(() => { messageCount = 0; }, 1000);

  ws.on('message', (raw: Buffer) => {
    if (messageCount++ > 60) return;

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw.toString()) as Record<string, unknown>;
    } catch {
      return; // Ignore malformed JSON
    }

    if (role === null) {
      // First message determines role
      if (msg.type === 'gameClient') {
        role = 'game';
        gameClient = ws;
        const rawMode = msg.mode;
        gameMode = (rawMode === 'player-vs-api' || rawMode === 'api-vs-api') ? rawMode : 'player-vs-player';

        // Reserve human slots based on mode
        humanSlots.clear();
        if (gameMode === 'player-vs-api') humanSlots.add(0); // slot 0 = player 1 = human
        // api-vs-api: no human slots reserved

        console.log(`[server] Game client connected (mode: ${gameMode})`);

        // Reassign any AI that landed in a human slot (e.g. connected before browser set mode)
        for (const ai of [...aiByConnectionId.values()]) {
          const currentSlot = ai.playerId - 1;
          if (humanSlots.has(currentSlot)) {
            // Find a free non-human slot
            const newSlot = playerSlots[0] === null && !humanSlots.has(0) ? 0
              : playerSlots[1] === null && !humanSlots.has(1) ? 1
              : -1;
            if (newSlot === -1) {
              // No valid slot — disconnect the AI
              ai.ws.close(1008, 'Your slot is reserved for a human player');
              playerSlots[currentSlot] = null;
              aiByConnectionId.delete(ai.connectionId);
            } else {
              // Move AI to correct slot
              playerSlots[currentSlot] = null;
              playerSlots[newSlot] = ai;
              const newPlayerId = (newSlot + 1) as 1 | 2;
              ai.playerId = newPlayerId;
              console.log(`[server] Reassigned AI from Player ${currentSlot + 1} to Player ${newPlayerId}`);
              // Notify AI of new player ID
              sendTo(ai.ws, {
                type: 'reassigned',
                playerId: newPlayerId,
                connectionId: ai.connectionId,
                message: `Reassigned to Player ${newPlayerId}`,
              });
            }
          }
        }

        // Send current AI lobby status to game
        for (const ai of aiByConnectionId.values()) {
          sendTo(ws, { type: 'aiConnected', playerId: ai.playerId, connectionId: ai.connectionId });
        }
      } else {
        // Treat as AI — claim a player slot
        // Claim the first available non-human slot
        const slotIndex = playerSlots[0] === null && !humanSlots.has(0) ? 0
          : playerSlots[1] === null && !humanSlots.has(1) ? 1
          : -1;
        if (slotIndex === -1) {
          ws.close(1008, 'Server full: both player slots are occupied');
          clearInterval(rateLimitTimer);
          return;
        }

        role = 'ai';
        const connectionId = randomUUID();
        const playerId = (slotIndex + 1) as 1 | 2;
        myConnectionId = connectionId;

        const ai: AiClient = { ws, connectionId, playerId };
        playerSlots[slotIndex] = ai;
        aiByConnectionId.set(connectionId, ai);

        console.log(`[server] AI connected as Player ${playerId} (${connectionId})`);

        sendTo(ws, {
          type: 'connected',
          connectionId,
          playerId,
          message: `Connected as Player ${playerId}. Waiting for game to start...`,
        });

        notifyGame({ type: 'aiConnected', playerId, connectionId });
      }
      return;
    }

    // Route subsequent messages by role
    if (role === 'game') {
      handleGameMessage(msg);
    } else if (role === 'ai' && myConnectionId !== null) {
      handleAiMessage(msg, myConnectionId);
    }
  });

  ws.on('close', () => {
    clearInterval(rateLimitTimer);

    if (role === 'game') {
      gameClient = null;
      console.log('[server] Game client disconnected');
    } else if (role === 'ai' && myConnectionId !== null) {
      const ai = aiByConnectionId.get(myConnectionId);
      if (ai) {
        playerSlots[ai.playerId - 1] = null;
        aiByConnectionId.delete(myConnectionId);
        console.log(`[server] AI Player ${ai.playerId} disconnected`);
        notifyGame({ type: 'aiDisconnected', playerId: ai.playerId });
      }
    }
  });

  ws.on('error', (err: Error) => {
    console.error('[server] WebSocket error:', err.message);
  });
});

// --- Message handlers ---

function handleGameMessage(msg: Record<string, unknown>): void {
  if (msg.type === 'gameState') {
    // Relay game state to all connected AIs
    const payload = JSON.stringify(msg);
    for (const ai of aiByConnectionId.values()) {
      if (ai.ws.readyState === WebSocket.OPEN) {
        ai.ws.send(payload);
      }
    }
  } else if (msg.type === 'startGame') {
    // Broadcast game start notification to all AIs
    for (const ai of aiByConnectionId.values()) {
      if (ai.ws.readyState === WebSocket.OPEN) {
        sendTo(ai.ws, {
          type: 'gameStart',
          message: 'Game starting!',
          gameState: msg.gameState,
        });
      }
    }
  }
}

function handleAiMessage(msg: Record<string, unknown>, connectionId: string): void {
  // All AI messages must include a matching connectionId
  if (msg.connectionId !== connectionId) return;

  if (msg.type === 'actions') {
    const ai = aiByConnectionId.get(connectionId);
    if (!ai) return;

    const rawActions = msg.actions;
    if (!Array.isArray(rawActions)) return;

    const actions: GameAction[] = rawActions.filter(
      (a): a is GameAction => typeof a === 'string' && VALID_ACTIONS.has(a)
    );

    notifyGame({ type: 'aiActions', playerId: ai.playerId, actions });
  }
}

// --- Helpers ---

function sendTo(ws: WebSocket, msg: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function notifyGame(msg: Record<string, unknown>): void {
  if (gameClient !== null) {
    sendTo(gameClient, msg);
  }
}

// --- Heartbeat to detect dead connections ---

const heartbeatInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  });
}, 30_000);

wss.on('close', () => clearInterval(heartbeatInterval));

console.log(`[server] WebSocket server running on ws://localhost:${PORT}`);
