import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import type { AiClient } from './types.ts';

export class ConnectionManager {
  private gameClient: WebSocket | null = null;
  private readonly aiByConnectionId = new Map<string, AiClient>();

  public registerGameClient(ws: WebSocket): boolean {
    if (this.gameClient) return false;
    this.gameClient = ws;
    return true;
  }

  public removeGameClient(ws: WebSocket): boolean {
    if (this.gameClient !== ws) return false;
    this.gameClient = null;
    return true;
  }

  public getGameClient(): WebSocket | null {
    return this.gameClient;
  }

  public registerAi(ws: WebSocket, name = 'Bot'): AiClient {
    const ai: AiClient = { ws, connectionId: randomUUID(), name, playerId: null };
    this.aiByConnectionId.set(ai.connectionId, ai);
    return ai;
  }

  public removeAi(connectionId: string): AiClient | null {
    const ai = this.aiByConnectionId.get(connectionId);
    if (!ai) return null;
    this.aiByConnectionId.delete(connectionId);
    return ai;
  }

  public getAiByConnectionId(connectionId: string): AiClient | undefined {
    return this.aiByConnectionId.get(connectionId);
  }

  public getConnectedAis(): AiClient[] {
    return [...this.aiByConnectionId.values()];
  }

  public assignPlayers(players: [string, string]): boolean {
    if (players[0] === players[1]) return false;
    for (const player of players) {
      if (player === 'human1' || player === 'human2') continue;
      const ai = this.aiByConnectionId.get(player);
      if (!ai || ai.ws.readyState !== WebSocket.OPEN) return false;
    }
    for (const ai of this.aiByConnectionId.values()) {
      const index = players.indexOf(ai.connectionId);
      ai.playerId = index === 0 ? 1 : index === 1 ? 2 : null;
    }
    return true;
  }

  public clearAssignments(): void {
    for (const ai of this.aiByConnectionId.values()) ai.playerId = null;
  }
}
