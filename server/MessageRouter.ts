import { WebSocket } from 'ws';
import { performance } from 'node:perf_hooks';
import { Game } from '../src/core/Game.ts';
import { BOT_CONFIG, GAME_CONFIG } from '../src/types.ts';
import type { GameAction, AiClient } from './types.ts';
import { VALID_ACTIONS } from './types.ts';
import type { ConnectionManager } from './ConnectionManager.ts';
import type { TournamentStore } from './TournamentStore.ts';

export class MessageRouter {
  private readonly connections: ConnectionManager;
  private game: Game | null = null;
  private players: [string, string] | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private startTime = 0;
  private pausedForDisconnect = false;
  private tournamentId: string | null = null;
  private tournamentPlayers: [string, string] | null = null;
  private resultPending = false;
  private readonly tournaments: TournamentStore | undefined;

  constructor(connections: ConnectionManager, tournaments?: TournamentStore) {
    this.connections = connections;
    this.tournaments = tournaments;
  }

  public setTournament(id: string): boolean {
    if (this.game || !this.tournaments?.has(id)) return false;
    this.tournamentId = id;
    return true;
  }

  public getTournamentId(): string | null {
    return this.tournamentId;
  }

  public hasMatch(): boolean {
    return this.game !== null;
  }

  public hasPendingResult(): boolean {
    return this.resultPending;
  }

  public clearMatch(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.game = null;
    this.players = null;
    this.pausedForDisconnect = false;
    this.tournamentPlayers = null;
    this.resultPending = false;
    for (const ai of this.connections.getConnectedAis()) {
      if (ai.playerId !== null) this.notifyAi(ai, { type: 'unassigned' });
    }
    this.connections.clearAssignments();
  }

  public syncGameClient(): void {
    if (!this.game || !this.players) {
      this.notifyGame({ type: 'noActiveMatch' });
      return;
    }
    if (this.pausedForDisconnect && this.game.getGameState() === 'paused') {
      this.game.togglePause();
      this.pausedForDisconnect = false;
    }
    this.notifyGame({
      type: 'matchStarted',
      players: this.players,
      gameState: this.game.getSerializableState(),
    });
    if (this.resultPending) this.notifyGame({ type: 'tournamentSaveFailed', message: 'Could not save result. Retry before ending the match.' });
    this.broadcastState();
  }

  public handleGameDisconnect(): void {
    if (!this.game || !this.players) return;
    this.clearHumanActions();
    if (this.players.some(player => player === 'human1' || player === 'human2') &&
        this.game.getGameState() === 'ongoing') {
      this.game.togglePause();
      this.pausedForDisconnect = true;
      this.broadcastState();
    }
  }

  public handleAiDisconnect(playerId: 1 | 2 | null): void {
    if (playerId !== null && this.game) this.game.applyApiActions(playerId, []);
  }

  public handleGameMessage(msg: Record<string, unknown>): void {
    if (msg.type === 'endGame') {
      if (this.resultPending) {
        this.notifyGame({ type: 'tournamentSaveFailed', message: 'Save the result before ending the match.' });
        return;
      }
      this.clearMatch();
    } else if (msg.type === 'startGame') {
      this.startGame(msg.players, msg.timeLimitSeconds);
    } else if (msg.type === 'humanActions') {
      if (!this.game || !this.players || this.game.getGameState() !== 'ongoing') return;
      const playerId = msg.playerId;
      if (playerId !== 1 && playerId !== 2) return;
      const player = this.players[playerId - 1];
      if (player !== 'human1' && player !== 'human2') return;
      const actions = this.validActions(msg.actions);
      if (actions) this.game.applyApiActions(playerId, actions);
    } else if (msg.type === 'pauseGame' && this.game?.getGameState() === 'ongoing') {
      this.clearHumanActions();
      this.game.togglePause();
      this.broadcastState();
    } else if (msg.type === 'resumeGame' && this.game?.getGameState() === 'paused') {
      this.pausedForDisconnect = false;
      this.game.togglePause();
      this.broadcastState();
    } else if (msg.type === 'retryTournamentSave' && this.resultPending) {
      this.saveTournamentResult();
    }
  }

  public handleAiMessage(msg: Record<string, unknown>, connectionId: string): void {
    if (msg.connectionId !== connectionId || msg.type !== 'actions' ||
        !this.game || this.game.getGameState() !== 'ongoing') return;
    const ai = this.connections.getAiByConnectionId(connectionId);
    if (!ai || ai.playerId === null) return;
    const actions = this.validActions(msg.actions);
    if (actions) this.game.applyApiActions(ai.playerId, actions);
  }

  private validActions(raw: unknown): GameAction[] | null {
    if (!Array.isArray(raw)) return null;
    return raw.slice(0, 8).filter(
      (action): action is GameAction => typeof action === 'string' && VALID_ACTIONS.has(action),
    );
  }

  private validTimeLimit(raw: unknown): number | null | undefined {
    if (raw === null || raw === undefined) return null;
    const valid = typeof raw === 'number' && Number.isInteger(raw) &&
      raw >= GAME_CONFIG.MATCH_TIME_LIMIT_MIN_SECONDS && raw <= GAME_CONFIG.MATCH_TIME_LIMIT_MAX_SECONDS;
    return valid ? raw : undefined;
  }

  private startGame(rawPlayers: unknown, rawTimeLimit: unknown): void {
    if (this.game) {
      this.notifyGame({ type: 'matchError', message: 'A match is already active' });
      return;
    }
    if (!Array.isArray(rawPlayers) || rawPlayers.length !== 2 ||
        typeof rawPlayers[0] !== 'string' || typeof rawPlayers[1] !== 'string') {
      this.notifyGame({ type: 'matchError', message: 'Invalid or disconnected player selection' });
      return;
    }
    const timeLimit = this.validTimeLimit(rawTimeLimit);
    if (timeLimit === undefined) {
      this.notifyGame({ type: 'matchError', message: `Time limit must be a whole number of seconds between ${GAME_CONFIG.MATCH_TIME_LIMIT_MIN_SECONDS} and ${GAME_CONFIG.MATCH_TIME_LIMIT_MAX_SECONDS}.` });
      return;
    }

    if (this.tournamentId) {
      const selected = rawPlayers.map(id => this.connections.getAiByConnectionId(id));
      const names = selected.map(ai => ai?.name.toLowerCase());
      const all = this.connections.getConnectedAis();
      if (!selected[0] || !selected[1] || names[0] === names[1] ||
          selected.some(ai => all.filter(other => other.name.toLowerCase() === ai?.name.toLowerCase()).length !== 1)) {
        this.notifyGame({ type: 'matchError', message: 'Select two connected bots with unique names for tournament matches.' });
        return;
      }
      this.tournamentPlayers = [selected[0].name, selected[1].name];
    }
    if (!this.connections.assignPlayers([rawPlayers[0], rawPlayers[1]])) {
      this.tournamentPlayers = null;
      this.notifyGame({ type: 'matchError', message: 'Invalid or disconnected player selection' });
      return;
    }
    this.players = [rawPlayers[0], rawPlayers[1]];
    this.game = new Game(timeLimit);
    this.startTime = performance.now();
    this.game.update(0);
    const gameState = this.game.getSerializableState();
    for (const ai of this.connections.getConnectedAis()) {
      if (ai.playerId !== null) {
        this.notifyAi(ai, { type: 'reassigned', playerId: ai.playerId, connectionId: ai.connectionId });
        this.notifyAi(ai, { type: 'gameStart', message: 'Game starting!', gameState, config: BOT_CONFIG });
      } else {
        this.notifyAi(ai, { type: 'unassigned' });
      }
    }
    this.notifyGame({ type: 'matchStarted', players: this.players, gameState });
    this.timer = setInterval(() => this.tick(), 1000 / GAME_CONFIG.TARGET_FPS);
  }

  private tick(): void {
    if (!this.game) return;
    try {
      this.game.update(performance.now() - this.startTime);
      if (this.game.getGameState() === 'done' && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
        if (this.tournamentId && this.tournamentPlayers) {
          this.resultPending = true;
          this.saveTournamentResult();
        }
      }
      if (this.game.getGameState() !== 'paused') this.broadcastState();
    } catch (error) {
      console.error('[server] Simulation failed:', error);
      this.notifyGame({ type: 'matchError', message: 'Simulation failed; match stopped' });
      this.clearMatch();
    }
  }

  private saveTournamentResult(): void {
    if (!this.game || !this.tournamentId || !this.tournamentPlayers || !this.tournaments) return;
    const score = this.game.getScore();
    try {
      this.tournaments.record(this.tournamentId, this.tournamentPlayers, [score.player1, score.player2]);
      this.resultPending = false;
      this.notifyGame({ type: 'tournamentData', tournaments: this.tournaments.list(), selectedId: this.tournamentId });
      this.notifyGame({ type: 'tournamentSaved' });
    } catch (error) {
      console.error('[server] Could not save tournament result:', error);
      this.notifyGame({ type: 'tournamentSaveFailed', message: 'Could not save result. Retry before ending the match.' });
    }
  }

  private clearHumanActions(): void {
    if (!this.game || !this.players) return;
    this.players.forEach((player, index) => {
      if (player === 'human1' || player === 'human2') this.game?.applyApiActions(index === 0 ? 1 : 2, []);
    });
  }

  private broadcastState(): void {
    if (!this.game) return;
    const message = { type: 'gameState', ...this.game.getSerializableState() };
    this.notifyGame(message);
    for (const ai of this.connections.getConnectedAis()) {
      if (ai.playerId !== null) this.notifyAi(ai, message);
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
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }
}
