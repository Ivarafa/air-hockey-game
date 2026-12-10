import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import type { ServerGameMode } from './types.ts';
import { ConnectionManager } from './ConnectionManager.ts';
import { MessageRouter } from './MessageRouter.ts';
import { createStaticHandler } from './staticFiles.ts';

const PORT = Number(process.env.PORT ?? 8080);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const connections = new ConnectionManager();
const router = new MessageRouter(connections);

const frontendDirectory = fileURLToPath(new URL('../dist/', import.meta.url));
const httpServer = createServer(await createStaticHandler(frontendDirectory));
const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 });

wss.on('connection', (ws: WebSocket) => {
  let role: 'game' | 'ai' | null = null;
  let myConnectionId: string | null = null;

  // Per-connection rate limiting (max 60 messages/second)
  let messageCount = 0;
  const rateLimitTimer = setInterval(() => { messageCount = 0; }, 1000);

  ws.on('message', (raw: Buffer) => {
    if (messageCount++ > 60) return;

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return;
    const msg = parsed as Record<string, unknown>;

    if (role === null) {
      if (msg.type === 'gameClient') {
        role = 'game';
        const rawMode = msg.mode;
        const mode: ServerGameMode =
          rawMode === 'player-vs-api' || rawMode === 'api-vs-api' ? rawMode : 'player-vs-player';

        const reassigned = connections.registerGameClient(ws, mode);
        router.clearGameConfig();
        console.log(`[server] Game client connected (mode: ${mode})`);

        // Notify reassigned AIs of their new player ID
        for (const ai of reassigned) {
          console.log(`[server] Reassigned AI to Player ${ai.playerId}`);
          router.notifyAi(ai, {
            type: 'reassigned',
            playerId: ai.playerId,
            connectionId: ai.connectionId,
            message: `Reassigned to Player ${ai.playerId}`,
          });
        }

        // Sync current AI lobby state to the game client
        for (const ai of connections.getConnectedAis()) {
          router.notifyGame({ type: 'aiConnected', playerId: ai.playerId, connectionId: ai.connectionId });
        }
      } else {
        const ai = connections.registerAi(ws);
        if (!ai) {
          ws.close(1008, 'Server full: both player slots are occupied');
          clearInterval(rateLimitTimer);
          return;
        }

        role = 'ai';
        myConnectionId = ai.connectionId;
        console.log(`[server] AI connected as Player ${ai.playerId} (${ai.connectionId})`);

        router.notifyAi(ai, {
          type: 'connected',
          connectionId: ai.connectionId,
          playerId: ai.playerId,
          message: `Connected as Player ${ai.playerId}. Waiting for game to start...`,
          config: router.getGameConfig(),
        });

        router.notifyGame({ type: 'aiConnected', playerId: ai.playerId, connectionId: ai.connectionId });
      }
      return;
    }

    if (role === 'game') {
      router.handleGameMessage(msg);
    } else if (role === 'ai' && myConnectionId !== null) {
      router.handleAiMessage(msg, myConnectionId);
    }
  });

  ws.on('close', () => {
    clearInterval(rateLimitTimer);

    if (role === 'game') {
      connections.removeGameClient();
      router.clearGameConfig();
      console.log('[server] Game client disconnected');
    } else if (role === 'ai' && myConnectionId !== null) {
      const ai = connections.removeAi(myConnectionId);
      if (ai) {
        console.log(`[server] AI Player ${ai.playerId} disconnected`);
        router.notifyGame({ type: 'aiDisconnected', playerId: ai.playerId });
      }
    }
  });

  ws.on('error', (err: Error) => {
    console.error('[server] WebSocket error:', err.message);
  });
});

// Heartbeat to detect dead connections
const heartbeatInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) ws.ping();
  });
}, 30_000);

wss.on('close', () => clearInterval(heartbeatInterval));

httpServer.listen(PORT, () => {
  console.log(`[server] Game available at http://localhost:${PORT}`);
});
