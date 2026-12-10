import type { BotConfig, GameAction, SerializableGameState } from '../types';

const WS_URL = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;

export interface BotConnection {
  connectionId: string;
  name: string;
}

export interface WebSocketCallbacks {
  onConnectionsChanged: (connections: BotConnection[]) => void;
  onStatusChanged: (connected: boolean) => void;
  onAiDisconnected: (playerId: 1 | 2 | null) => void;
  onAiActions: (playerId: 1 | 2, actions: GameAction[]) => void;
  onMatchStarted: () => void;
  onMatchError: (message: string) => void;
}

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private readonly callbacks: WebSocketCallbacks;
  private readonly bots = new Map<string, BotConnection>();

  constructor(callbacks: WebSocketCallbacks) {
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.ws) return;
    try {
      const ws = new WebSocket(WS_URL);
      this.ws = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'gameClient' }));
        this.callbacks.onStatusChanged(true);
      };
      ws.onmessage = (event: MessageEvent<string>) => {
        try {
          this.handleMessage(JSON.parse(event.data) as Record<string, unknown>);
        } catch (error) {
          console.error('Invalid server message:', error);
        }
      };
      ws.onclose = () => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.bots.clear();
        this.callbacks.onConnectionsChanged([]);
        this.callbacks.onStatusChanged(false);
      };
      ws.onerror = () => console.error('Game server connection failed');
    } catch (error) {
      console.error('Could not connect to game server:', error);
      this.callbacks.onStatusChanged(false);
    }
  }

  public disconnect(): void {
    this.ws?.close();
    this.ws = null;
    this.bots.clear();
  }

  public isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  public sendGameState(state: SerializableGameState): void {
    this.send({ type: 'gameState', ...state });
  }

  public sendStartGame(players: [string, string], state: SerializableGameState, config: BotConfig): void {
    this.send({ type: 'startGame', players, gameState: state, config });
  }

  public sendEndGame(): void {
    this.send({ type: 'endGame' });
  }

  private handleMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'aiConnected' && typeof msg.connectionId === 'string' && typeof msg.name === 'string') {
      this.bots.set(msg.connectionId, { connectionId: msg.connectionId, name: msg.name });
      this.callbacks.onConnectionsChanged([...this.bots.values()]);
    } else if (msg.type === 'aiDisconnected' && typeof msg.connectionId === 'string') {
      this.bots.delete(msg.connectionId);
      this.callbacks.onConnectionsChanged([...this.bots.values()]);
      this.callbacks.onAiDisconnected(msg.playerId === 1 || msg.playerId === 2 ? msg.playerId : null);
    } else if (msg.type === 'aiActions' && (msg.playerId === 1 || msg.playerId === 2) && Array.isArray(msg.actions)) {
      this.callbacks.onAiActions(msg.playerId, msg.actions as GameAction[]);
    } else if (msg.type === 'matchStarted') {
      this.callbacks.onMatchStarted();
    } else if (msg.type === 'matchError' && typeof msg.message === 'string') {
      this.callbacks.onMatchError(msg.message);
    }
  }

  private send(msg: Record<string, unknown>): void {
    if (this.ws?.readyState !== WebSocket.OPEN) throw new Error('Game server is not connected');
    this.ws.send(JSON.stringify(msg));
  }
}
