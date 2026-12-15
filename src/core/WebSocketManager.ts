import type { GameAction, SerializableGameState, Tournament } from '../types';

const WS_URL = `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`;

export interface BotConnection {
  connectionId: string;
  name: string;
}

type ServerMessage =
  | { type: 'lobbyJoined'; lobbyCode: string; organizerToken: string | null }
  | { type: 'organizerReady'; token: string }
  | { type: 'tournamentData'; tournaments: Tournament[]; selectedId: string | null }
  | { type: 'tournamentError' | 'tournamentSaveFailed'; message: string }
  | { type: 'tournamentSaved' }
  | { type: 'aiConnected'; connectionId: string; name: string }
  | { type: 'aiDisconnected'; connectionId: string }
  | { type: 'matchStarted'; players: [string, string]; gameState: SerializableGameState }
  | { type: 'noActiveMatch' }
  | ({ type: 'gameState' } & SerializableGameState)
  | { type: 'matchError'; message: string };

export interface WebSocketCallbacks {
  onLobbyJoined: (lobbyCode: string, token: string | null) => void;
  onLobbyError: (message: string) => void;
  onOrganizerReady: (token: string) => void;
  onTournamentData: (tournaments: Tournament[], selectedId: string | null) => void;
  onTournamentError: (message: string) => void;
  onTournamentSaveFailed: (message: string) => void;
  onTournamentSaved: () => void;
  onConnectionsChanged: (connections: BotConnection[]) => void;
  onStatusChanged: (connected: boolean) => void;
  onMatchStarted: (players: [string, string], state: SerializableGameState) => void;
  onNoActiveMatch: () => void;
  onGameState: (state: SerializableGameState) => void;
  onMatchError: (message: string) => void;
}

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private readonly callbacks: WebSocketCallbacks;
  private readonly bots = new Map<string, BotConnection>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private joined = false;
  private lobbyCode: string | null;
  private organizerToken: string | null;
  private organizerPassword: string;

  constructor(lobbyCode: string | null, organizerToken: string | null, organizerPassword: string, callbacks: WebSocketCallbacks) {
    this.lobbyCode = lobbyCode;
    this.organizerToken = organizerToken;
    this.organizerPassword = organizerPassword;
    this.callbacks = callbacks;
  }

  public connect(): void {
    if (this.ws || this.disposed) return;
    try {
      const ws = new WebSocket(WS_URL);
      this.ws = ws;
      ws.onopen = () => {
        ws.send(JSON.stringify(this.lobbyCode
          ? { type: 'gameClient', lobbyCode: this.lobbyCode, organizerToken: this.organizerToken, organizerPassword: this.organizerPassword }
          : { type: 'gameClient', createLobby: true }));
      };
      ws.onmessage = (event: MessageEvent<string>) => {
        try {
          this.handleMessage(JSON.parse(event.data) as ServerMessage);
        } catch (error) {
          console.error('Invalid server message:', error);
        }
      };
      ws.onclose = event => {
        if (this.ws !== ws) return;
        this.ws = null;
        this.joined = false;
        this.bots.clear();
        this.callbacks.onConnectionsChanged([]);
        this.callbacks.onStatusChanged(false);
        if (event.code === 1008) this.callbacks.onLobbyError(event.reason || 'Could not join lobby.');
        else this.scheduleReconnect();
      };
      ws.onerror = () => console.error('Game server connection failed');
    } catch (error) {
      console.error('Could not connect to game server:', error);
      this.callbacks.onStatusChanged(false);
      this.scheduleReconnect();
    }
  }

  public disconnect(): void {
    this.disposed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    this.bots.clear();
  }

  public isConnected(): boolean {
    return this.joined && this.ws?.readyState === WebSocket.OPEN;
  }

  public sendStartGame(players: [string, string], timeLimitSeconds: number | null): void {
    this.send({ type: 'startGame', players, timeLimitSeconds });
  }

  public sendHumanActions(playerId: 1 | 2, actions: GameAction[]): void {
    this.send({ type: 'humanActions', playerId, actions });
  }

  public sendPause(): void {
    this.send({ type: 'pauseGame' });
  }

  public sendResume(): void {
    this.send({ type: 'resumeGame' });
  }

  public sendEndGame(): void {
    this.send({ type: 'endGame' });
  }

  public organizerLogin(password: string): void {
    this.send({ type: 'organizerLogin', password });
  }

  public createTournament(name: string): void {
    this.send({ type: 'createTournament', name });
  }

  public selectTournament(tournamentId: string): void {
    this.send({ type: 'selectTournament', tournamentId });
  }

  public retryTournamentSave(): void {
    this.send({ type: 'retryTournamentSave' });
  }

  private handleMessage(msg: ServerMessage): void {
    if (msg.type === 'lobbyJoined') {
      this.lobbyCode = msg.lobbyCode;
      this.organizerToken = msg.organizerToken;
      this.organizerPassword = '';
      this.joined = true;
      this.callbacks.onLobbyJoined(msg.lobbyCode, msg.organizerToken);
      this.callbacks.onStatusChanged(true);
    } else if (msg.type === 'organizerReady') {
      this.organizerToken = msg.token;
      this.callbacks.onOrganizerReady(msg.token);
    } else if (msg.type === 'tournamentData') {
      this.callbacks.onTournamentData(msg.tournaments, msg.selectedId);
    } else if (msg.type === 'tournamentError') {
      this.callbacks.onTournamentError(msg.message);
    } else if (msg.type === 'tournamentSaveFailed') {
      this.callbacks.onTournamentSaveFailed(msg.message);
    } else if (msg.type === 'tournamentSaved') {
      this.callbacks.onTournamentSaved();
    } else if (msg.type === 'aiConnected') {
      this.bots.set(msg.connectionId, { connectionId: msg.connectionId, name: msg.name });
      this.callbacks.onConnectionsChanged([...this.bots.values()]);
    } else if (msg.type === 'aiDisconnected') {
      this.bots.delete(msg.connectionId);
      this.callbacks.onConnectionsChanged([...this.bots.values()]);
    } else if (msg.type === 'matchStarted') {
      this.callbacks.onMatchStarted(msg.players, msg.gameState);
    } else if (msg.type === 'noActiveMatch') {
      this.callbacks.onNoActiveMatch();
    } else if (msg.type === 'gameState') {
      this.callbacks.onGameState(msg);
    } else if (msg.type === 'matchError') {
      this.callbacks.onMatchError(msg.message);
    }
  }

  private send(msg: Record<string, unknown>): void {
    if (this.ws?.readyState !== WebSocket.OPEN) throw new Error('Game server is not connected');
    this.ws.send(JSON.stringify(msg));
  }

  private scheduleReconnect(): void {
    if (this.disposed || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 2000);
  }
}
