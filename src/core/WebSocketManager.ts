import type { GameAction, GameMode, LobbyStatus, SerializableGameState } from '../types';

const WS_URL = 'ws://localhost:8080';

export type WsConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface WebSocketCallbacks {
  onAiConnected: (playerId: 1 | 2) => void;
  onAiDisconnected: (playerId: 1 | 2) => void;
  onAiActions: (playerId: 1 | 2, actions: GameAction[]) => void;
}

// Reflection: WebSocketManager follows SRP — it handles only the browser-side
// WebSocket connection to the relay server. The game and AppController react
// to its callbacks; this class knows nothing about game logic.
export class WebSocketManager {
  private ws: WebSocket | null = null;
  private status: WsConnectionStatus = 'disconnected';
  private readonly mode: GameMode;
  private readonly callbacks: WebSocketCallbacks;
  private lobbyStatus: LobbyStatus = { player1Connected: false, player2Connected: false };

  constructor(mode: GameMode, callbacks: WebSocketCallbacks) {
    this.mode = mode;
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.status !== 'disconnected') return;
    this.status = 'connecting';

    try {
      this.ws = new WebSocket(WS_URL);
    } catch {
      this.status = 'disconnected';
      return;
    }

    this.ws.onopen = () => {
      this.status = 'connected';
      this.send({ type: 'gameClient', mode: this.mode });
    };

    this.ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as Record<string, unknown>;
        this.handleMessage(msg);
      } catch {
        // Ignore malformed messages
      }
    };

    this.ws.onclose = () => {
      this.status = 'disconnected';
      this.ws = null;
    };

    this.ws.onerror = () => {
      // Will trigger onclose — no action needed here
    };
  }

  public disconnect(): void {
    this.ws?.close();
    this.ws = null;
    this.status = 'disconnected';
    this.lobbyStatus = { player1Connected: false, player2Connected: false };
  }

  // Called every frame while game is ongoing — sends state to relay server
  public sendGameState(state: SerializableGameState): void {
    this.send({ type: 'gameState', ...state });
  }

  // Called when game master confirms start — notifies AIs via relay server
  public sendStartGame(state: SerializableGameState): void {
    this.send({ type: 'startGame', gameState: state });
  }

  public getStatus(): WsConnectionStatus {
    return this.status;
  }

  public getMode(): GameMode {
    return this.mode;
  }

  public getLobbyStatus(): LobbyStatus {
    return { ...this.lobbyStatus };
  }

  // Returns true when all required AI players have connected
  public isReadyToStart(): boolean {
    if (this.mode === 'api-vs-api') {
      return this.lobbyStatus.player1Connected && this.lobbyStatus.player2Connected;
    }
    if (this.mode === 'player-vs-api') {
      return this.lobbyStatus.player2Connected; // Player 2 is always the API slot
    }
    return false;
  }

  private handleMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'aiConnected') {
      const playerId = msg.playerId as 1 | 2;
      if (playerId === 1) this.lobbyStatus.player1Connected = true;
      if (playerId === 2) this.lobbyStatus.player2Connected = true;
      this.callbacks.onAiConnected(playerId);
    } else if (msg.type === 'aiDisconnected') {
      const playerId = msg.playerId as 1 | 2;
      if (playerId === 1) this.lobbyStatus.player1Connected = false;
      if (playerId === 2) this.lobbyStatus.player2Connected = false;
      this.callbacks.onAiDisconnected(playerId);
    } else if (msg.type === 'aiActions') {
      const playerId = msg.playerId as 1 | 2;
      const actions = (msg.actions as GameAction[]) ?? [];
      this.callbacks.onAiActions(playerId, actions);
    }
  }

  private send(msg: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}
