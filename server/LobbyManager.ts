import { randomBytes } from 'node:crypto';
import { ConnectionManager } from './ConnectionManager.ts';
import { MessageRouter } from './MessageRouter.ts';

const EMPTY_LOBBY_GRACE_MS = 5 * 60 * 1000;

export interface Lobby {
  code: string;
  connections: ConnectionManager;
  router: MessageRouter;
  cleanupTimer: ReturnType<typeof setTimeout> | null;
}

export class LobbyManager {
  private readonly lobbies = new Map<string, Lobby>();

  public create(): Lobby {
    let code: string;
    do {
      code = randomBytes(6).toString('hex').toUpperCase();
    } while (this.lobbies.has(code));
    const connections = new ConnectionManager();
    const lobby: Lobby = { code, connections, router: new MessageRouter(connections), cleanupTimer: null };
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
    if (lobby.connections.getGameClient() || lobby.connections.getConnectedAis().length || lobby.cleanupTimer) return;
    lobby.cleanupTimer = setTimeout(() => {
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
