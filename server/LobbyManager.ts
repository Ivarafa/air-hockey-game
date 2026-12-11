import { randomBytes } from 'node:crypto';
import { ConnectionManager } from './ConnectionManager.ts';
import { MessageRouter } from './MessageRouter.ts';
import type { TournamentStore } from './TournamentStore.ts';

const EMPTY_LOBBY_GRACE_MS = 5 * 60 * 1000;

export interface Lobby {
  code: string;
  connections: ConnectionManager;
  router: MessageRouter;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
  organizerToken: string | null;
}

export class LobbyManager {
  private readonly lobbies = new Map<string, Lobby>();
  private readonly tournaments: TournamentStore | undefined;

  constructor(tournaments?: TournamentStore) {
    this.tournaments = tournaments;
  }

  public create(): Lobby {
    let code: string;
    do {
      code = randomBytes(6).toString('hex').toUpperCase();
    } while (this.lobbies.has(code));
    const connections = new ConnectionManager();
    const lobby: Lobby = {
      code, connections, router: new MessageRouter(connections, this.tournaments), cleanupTimer: null, organizerToken: null,
    };
    this.lobbies.set(code, lobby);
    return lobby;
  }

  public get(code: unknown): Lobby | undefined {
    if (typeof code !== 'string' || !/^[0-9a-f]{12}$/i.test(code)) return undefined;
    return this.lobbies.get(code.toUpperCase());
  }

  public retain(lobby: Lobby): void {
    if (lobby.cleanupTimer) clearTimeout(lobby.cleanupTimer);
    lobby.cleanupTimer = null;
  }

  public releaseIfEmpty(lobby: Lobby): void {
    if (lobby.connections.getGameClient() || lobby.connections.getConnectedAis().length ||
        lobby.cleanupTimer || lobby.router.hasPendingResult()) return;
    lobby.cleanupTimer = setTimeout(() => {
      lobby.cleanupTimer = null;
      if (lobby.router.hasPendingResult()) return;
      lobby.router.clearMatch();
      this.lobbies.delete(lobby.code);
    }, EMPTY_LOBBY_GRACE_MS);
  }

  public dispose(): void {
    for (const lobby of this.lobbies.values()) {
      if (lobby.cleanupTimer) clearTimeout(lobby.cleanupTimer);
      lobby.router.clearMatch();
    }
    this.lobbies.clear();
  }
}
