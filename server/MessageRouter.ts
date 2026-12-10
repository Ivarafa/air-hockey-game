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

  public clearMatch(): void {
    this.gameConfig = null;
    for (const ai of this.connections.getConnectedAis()) {
      if (ai.playerId !== null) this.notifyAi(ai, { type: 'unassigned' });
    }
    this.connections.clearAssignments();
  }

  public handleGameMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'endGame') {
      this.clearMatch();
    } else if (msg.type === 'gameState' && this.gameConfig) {
      const payload = JSON.stringify(msg);
      for (const ai of this.connections.getConnectedAis()) {
        if (ai.playerId !== null && ai.ws.readyState === WebSocket.OPEN) {
          ai.ws.send(payload);
        }
      }
    } else if (msg.type === 'startGame') {
      const players = msg.players;
      const config = sanitizeBotConfig(msg.config);
      if (!Array.isArray(players) || players.length !== 2 ||
          typeof players[0] !== 'string' || typeof players[1] !== 'string' ||
          !config || !this.connections.assignPlayers([players[0], players[1]])) {
        this.notifyGame({ type: 'matchError', message: 'Invalid or disconnected player selection' });
        return;
      }
      this.gameConfig = config;
      for (const ai of this.connections.getConnectedAis()) {
        if (ai.playerId !== null && ai.ws.readyState === WebSocket.OPEN) {
          this.notifyAi(ai, {
            type: 'reassigned',
            playerId: ai.playerId,
            connectionId: ai.connectionId,
          });
          this.sendTo(ai.ws, {
            type: 'gameStart',
            message: 'Game starting!',
            gameState: msg.gameState,
            config: this.gameConfig,
          });
        } else {
          this.notifyAi(ai, { type: 'unassigned' });
        }
      }
      this.notifyGame({ type: 'matchStarted' });
    }
  }

  public handleAiMessage(msg: Record<string, unknown>, connectionId: string): void {
    if (msg.connectionId !== connectionId) return;

    if (msg.type === 'actions') {
      const ai = this.connections.getAiByConnectionId(connectionId);
      if (!ai || ai.playerId === null) return;

      const rawActions = msg.actions;
      if (!Array.isArray(rawActions)) return;

      const actions: GameAction[] = rawActions.slice(0, 8).filter(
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
