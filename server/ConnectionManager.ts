import { WebSocket } from 'ws';
import { randomUUID } from 'crypto';
import type { AiClient, ServerGameMode } from './types.ts';

export class ConnectionManager {
  private gameClient: WebSocket | null = null;
  private gameMode: ServerGameMode = 'player-vs-player';
  private readonly playerSlots: [AiClient | null, AiClient | null] = [null, null];
  private readonly humanSlots = new Set<number>();
  private readonly aiByConnectionId = new Map<string, AiClient>();

  public registerGameClient(ws: WebSocket, mode: ServerGameMode): AiClient[] {
    this.gameClient = ws;
    this.gameMode = mode;

    this.humanSlots.clear();
    if (mode === 'player-vs-api') this.humanSlots.add(0); // slot 0 = player 1 = human

    return this.reassignMisplacedAis();
  }

  public removeGameClient(): void {
    this.gameClient = null;
  }

  public getGameClient(): WebSocket | null {
    return this.gameClient;
  }

  public registerAi(ws: WebSocket): AiClient | null {
    const slotIndex = this.findFreeSlot();
    if (slotIndex === -1) return null;

    const connectionId = randomUUID();
    const playerId = (slotIndex + 1) as 1 | 2;
    const ai: AiClient = { ws, connectionId, playerId };

    this.playerSlots[slotIndex] = ai;
    this.aiByConnectionId.set(connectionId, ai);
    return ai;
  }

  public removeAi(connectionId: string): AiClient | null {
    const ai = this.aiByConnectionId.get(connectionId);
    if (!ai) return null;

    this.playerSlots[ai.playerId - 1] = null;
    this.aiByConnectionId.delete(connectionId);
    return ai;
  }

  public getAiByConnectionId(connectionId: string): AiClient | undefined {
    return this.aiByConnectionId.get(connectionId);
  }

  public getConnectedAis(): AiClient[] {
    return [...this.aiByConnectionId.values()];
  }

  // --- Helpers ---

  private findFreeSlot(): number {
    if (this.playerSlots[0] === null && !this.humanSlots.has(0)) return 0;
    if (this.playerSlots[1] === null && !this.humanSlots.has(1)) return 1;
    return -1;
  }

  private reassignMisplacedAis(): AiClient[] {
    const reassigned: AiClient[] = [];

    for (const ai of [...this.aiByConnectionId.values()]) {
      const currentSlot = ai.playerId - 1;
      if (!this.humanSlots.has(currentSlot)) continue;

      const newSlot = this.findFreeSlot();
      if (newSlot === -1) {
        ai.ws.close(1008, 'Your slot is reserved for a human player');
        this.playerSlots[currentSlot] = null;
        this.aiByConnectionId.delete(ai.connectionId);
      } else {
        this.playerSlots[currentSlot] = null;
        this.playerSlots[newSlot] = ai;
        ai.playerId = (newSlot + 1) as 1 | 2;
        reassigned.push(ai);
      }
    }

    return reassigned;
  }
}
