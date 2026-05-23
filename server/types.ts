import type { WebSocket } from 'ws';

export type GameAction = 'left' | 'right' | 'up' | 'down';
export const VALID_ACTIONS = new Set<string>(['left', 'right', 'up', 'down']);

export type ServerGameMode = 'player-vs-player' | 'player-vs-api' | 'api-vs-api';

export interface AiClient {
  ws: WebSocket;
  connectionId: string;
  playerId: 1 | 2;
}
