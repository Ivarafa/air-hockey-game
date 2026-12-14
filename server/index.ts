import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'node:http';
import type { IncomingMessage } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { LobbyManager } from './LobbyManager.ts';
import type { Lobby } from './LobbyManager.ts';
import { createStaticHandler } from './staticFiles.ts';
import { TournamentStore } from './TournamentStore.ts';

const PORT = Number(process.env.PORT ?? 8080);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}

const tournamentFile = process.env.TOURNAMENT_DATA_PATH ?? fileURLToPath(new URL('../data/tournaments.json', import.meta.url));
const tournaments = new TournamentStore(tournamentFile);
const lobbies = new LobbyManager(tournaments);
const organizerPassword = process.env.ORGANIZER_PASSWORD;
const authAttempts = new Map<string, { count: number; expires: number }>();

// Fly's proxy terminates TLS and sets Fly-Client-IP; the header is only trusted on Fly,
// where FLY_APP_NAME is set, so a direct client cannot spoof it to dodge the login limit.
const trustFlyProxy = Boolean(process.env.FLY_APP_NAME);

function clientAddress(request: IncomingMessage): string {
  const forwarded = trustFlyProxy ? request.headers['fly-client-ip'] : undefined;
  if (typeof forwarded === 'string' && forwarded.length > 0 && forwarded.length <= 45) return forwarded;
  return request.socket.remoteAddress ?? 'unknown';
}

function authenticate(password: unknown, address: string): boolean {
  const now = Date.now();
  const previous = authAttempts.get(address);
  const attempt = previous && previous.expires > now ? previous : { count: 0, expires: now + 60_000 };
  attempt.count++;
  authAttempts.set(address, attempt);
  if (attempt.count > 5 || !organizerPassword || typeof password !== 'string' || password.length > 256) return false;
  const expected = createHash('sha256').update(organizerPassword).digest();
  const actual = createHash('sha256').update(password).digest();
  return timingSafeEqual(expected, actual);
}

const frontendDirectory = fileURLToPath(new URL('../dist/', import.meta.url));
const httpServer = createServer(await createStaticHandler(frontendDirectory));
const wss = new WebSocketServer({ server: httpServer, maxPayload: 64 * 1024 });

wss.on('connection', (ws: WebSocket, request) => {
  let role: 'game' | 'ai' | null = null;
  let myConnectionId: string | null = null;
  let lobby: Lobby | null = null;
  const address = clientAddress(request);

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
        if (selected.organizerToken &&
            msg.organizerToken !== selected.organizerToken &&
            !authenticate(msg.organizerPassword, address)) {
          ws.close(1008, 'Organizer access required for this lobby.');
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
        router.notifyGame({ type: 'lobbyJoined', lobbyCode: lobby.code, organizerToken: lobby.organizerToken });
        if (lobby.organizerToken) {
          router.notifyGame({ type: 'tournamentData', tournaments: tournaments.list(), selectedId: router.getTournamentId() });
        }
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
      const { router } = lobby;
      if (msg.type === 'organizerLogin') {
        if (router.hasMatch()) {
          router.notifyGame({ type: 'tournamentError', message: 'End the current match before organizer login.' });
        } else if (!organizerPassword) {
          router.notifyGame({ type: 'tournamentError', message: 'Organizer password is not configured on the server.' });
        } else if (!authenticate(msg.password, address)) {
          router.notifyGame({ type: 'tournamentError', message: 'Organizer authentication failed or temporarily rate-limited.' });
        } else {
          lobby.organizerToken = randomBytes(32).toString('hex');
          router.notifyGame({ type: 'organizerReady', token: lobby.organizerToken });
          router.notifyGame({ type: 'tournamentData', tournaments: tournaments.list(), selectedId: router.getTournamentId() });
        }
      } else if (msg.type === 'createTournament' || msg.type === 'selectTournament') {
        if (!lobby.organizerToken) {
          router.notifyGame({ type: 'tournamentError', message: 'Organizer login required.' });
        } else if (router.hasMatch()) {
          router.notifyGame({ type: 'tournamentError', message: 'End the current match before changing tournaments.' });
        } else {
          try {
            const id = msg.type === 'createTournament' ? tournaments.create(msg.name).id : msg.tournamentId;
            if (typeof id !== 'string' || !router.setTournament(id)) {
              router.notifyGame({ type: 'tournamentError', message: 'Tournament not found.' });
            } else {
              router.notifyGame({ type: 'tournamentData', tournaments: tournaments.list(), selectedId: id });
            }
          } catch (error) {
            console.error('[server] Could not update tournaments:', error);
            const invalidName = msg.type === 'createTournament' &&
              (typeof msg.name !== 'string' || !msg.name.trim() || msg.name.trim().length > 80 || /[\u0000-\u001f\u007f]/.test(msg.name));
            router.notifyGame({ type: 'tournamentError', message: invalidName
              ? 'Tournament name must be 1-80 characters without control characters.'
              : 'Could not update tournaments. Check server logs.' });
          }
        }
      } else {
        router.handleGameMessage(msg);
      }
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
  const now = Date.now();
  for (const [address, attempt] of authAttempts) if (attempt.expires <= now) authAttempts.delete(address);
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
