import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { LobbyManager } from './LobbyManager.ts';
import type { Lobby } from './LobbyManager.ts';
import { createStaticHandler } from './staticFiles.ts';

const PORT = Number(process.env.PORT ?? 8080);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const lobbies = new LobbyManager();

const frontendDirectory = fileURLToPath(new URL('../dist/', import.meta.url));
const httpServer = createServer(await createStaticHandler(frontendDirectory));
const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 });

wss.on('connection', (ws: WebSocket) => {
  let role: 'game' | 'ai' | null = null;
  let myConnectionId: string | null = null;
  let lobby: Lobby | null = null;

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
        const selected = msg.createLobby === true ? lobbies.create() : lobbies.get(msg.lobbyCode);
        if (!selected) {
          ws.close(1008, 'Lobby not found. Check the code or create a new lobby.');
          return;
        }
        if (!selected.connections.registerGameClient(ws)) {
          ws.close(1008, 'This lobby already has a game client.');
          return;
        }
        lobby = selected;
        lobbies.retain(lobby);
        role = 'game';
        const { connections, router } = lobby;
        console.log(`[server] Game client connected to lobby ${lobby.code}`);
        router.notifyGame({ type: 'lobbyJoined', lobbyCode: lobby.code });
        for (const ai of connections.getConnectedAis()) {
          router.notifyGame({ type: 'aiConnected', connectionId: ai.connectionId, name: ai.name });
        }
        router.syncGameClient();
      } else if (msg.type === 'aiConnect') {
        const name = typeof msg.name === 'string' ? msg.name.trim() : '';
        if (name.length > 40 || /[\u0000-\u001f\u007f]/.test(name)) {
          ws.close(1008, 'Bot name must be at most 40 characters and contain no control characters');
          return;
        }
        const selected = lobbies.get(msg.lobbyCode);
        if (!selected) {
          ws.close(1008, 'Lobby not found. Check the lobby code.');
          return;
        }
        lobby = selected;
        lobbies.retain(lobby);
        const { connections, router } = lobby;
        const ai = connections.registerAi(ws, name || 'Bot');
        role = 'ai';
        myConnectionId = ai.connectionId;
        console.log(`[server] AI connected: ${ai.name} (${ai.connectionId})`);

        router.notifyAi(ai, {
          type: 'connected',
          connectionId: ai.connectionId,
          playerId: null,
          message: 'Connected. Waiting to be selected...',
          config: null,
        });

        router.notifyGame({ type: 'aiConnected', connectionId: ai.connectionId, name: ai.name });
      } else {
        ws.close(1008, 'Expected gameClient or aiConnect');
      }
      return;
    }

    if (role === 'game' && lobby) {
      lobby.router.handleGameMessage(msg);
    } else if (role === 'ai' && myConnectionId !== null && lobby) {
      lobby.router.handleAiMessage(msg, myConnectionId);
    }
  });

  ws.on('close', () => {
    clearInterval(rateLimitTimer);

    if (!lobby) return;
    const { connections, router } = lobby;
    if (role === 'game') {
      if (connections.removeGameClient(ws)) {
        router.handleGameDisconnect();
        console.log('[server] Game client disconnected');
      }
    } else if (role === 'ai' && myConnectionId !== null) {
      const ai = connections.removeAi(myConnectionId);
      if (ai) {
        router.handleAiDisconnect(ai.playerId);
        console.log(`[server] AI disconnected: ${ai.name} (${ai.connectionId})`);
        router.notifyGame({ type: 'aiDisconnected', connectionId: ai.connectionId, playerId: ai.playerId });
      }
    }
    lobbies.releaseIfEmpty(lobby);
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

wss.on('close', () => {
  clearInterval(heartbeatInterval);
  lobbies.dispose();
});

httpServer.listen(PORT, () => {
  console.log(`[server] Game available at http://localhost:${PORT}`);
});
