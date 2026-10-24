import { WebSocket } from 'ws';
import type { GameAction, AiClient, BotConfig } from './types.ts';
import { VALID_ACTIONS, sanitizeBotConfig } from './types.ts';
import type { ConnectionManager } from './ConnectionManager.ts';

export class MessageRouter {
  private readonly connections: ConnectionManager;
  private gameConfig: BotConfig | null = null;

  constructor(connections: ConnectionManager) {
    this.connections = connections;
  }

  public getGameConfig(): BotConfig | null {
    return this.gameConfig;
  }

  public clearGameConfig(): void {
    this.gameConfig = null;
  }

  public handleGameMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'gameState') {
      const payload = JSON.stringify(msg);
      for (const ai of this.connections.getConnectedAis()) {
        if (ai.ws.readyState === WebSocket.OPEN) {
          ai.ws.send(payload);
        }
      }
    } else if (msg.type === 'startGame') {
      this.gameConfig = sanitizeBotConfig(msg.config);
      for (const ai of this.connections.getConnectedAis()) {
        if (ai.ws.readyState === WebSocket.OPEN) {
          this.sendTo(ai.ws, {
            type: 'gameStart',
            message: 'Game starting!',
            gameState: msg.gameState,
            config: this.gameConfig,
          });
        }
      }
    }
  }

  public handleAiMessage(msg: Record<string, unknown>, connectionId: string): void {
    if (msg.connectionId !== connectionId) return;

    if (msg.type === 'actions') {
      const ai = this.connections.getAiByConnectionId(connectionId);
      if (!ai) return;

      const rawActions = msg.actions;
      if (!Array.isArray(rawActions)) return;

      const actions: GameAction[] = rawActions.filter(
        (a): a is GameAction => typeof a === 'string' && VALID_ACTIONS.has(a)
      );

      this.notifyGame({ type: 'aiActions', playerId: ai.playerId, actions });
    }
  }

  public notifyGame(msg: Record<string, unknown>): void {
    const gameClient = this.connections.getGameClient();
    if (gameClient) this.sendTo(gameClient, msg);
  }

  public notifyAi(ai: AiClient, msg: Record<string, unknown>): void {
    this.sendTo(ai.ws, msg);
  }

  private sendTo(ws: WebSocket, msg: Record<string, unknown>): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }
}
