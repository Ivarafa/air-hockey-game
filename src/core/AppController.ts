import type { AppState, SerializableGameState } from '../types';
import { GAME_CONFIG } from '../types';
import { Renderer } from './Renderer';
import { MenuManager } from '../menu/MenuManager';
import { InputManager } from './InputManager';
import { WebSocketManager } from './WebSocketManager';
import { MatchSelector } from '../menu/MatchSelector';
import { TournamentPanel } from '../menu/TournamentPanel';

const LOBBY_STORAGE_KEY = 'air-hockey-lobby';
const ORGANIZER_TOKEN_KEY = 'air-hockey-organizer-token';

export class AppController {
  private canvas: HTMLCanvasElement;
  private renderer: Renderer;
  private gameState: SerializableGameState | null = null;
  private menuManager: MenuManager;
  private matchSelector: MatchSelector;
  private tournamentPanel: TournamentPanel;
  private gameInputManager: InputManager | null = null;
  private wsManager: WebSocketManager | null = null;
  private currentState: AppState = 'menu';
  private connectionWarning = document.querySelector<HTMLElement>('#connection-warning')!;
  private lobbySelector = document.querySelector<HTMLElement>('#lobby-selector')!;
  private lobbyStatus = document.querySelector<HTMLElement>('#lobby-status')!;
  private saveWarning = document.querySelector<HTMLElement>('#save-warning')!;
  private tournamentStatus = document.querySelector<HTMLElement>('#match-tournament-status')!;
  private matchComplete = document.querySelector<HTMLElement>('#match-complete')!;
  private resultSaveFailed = false;
  
  // Event listener references kept for removal on dispose
  private keydownHandler: (event: KeyboardEvent) => void;
  private clickHandler: (event: MouseEvent) => void;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.menuManager = new MenuManager(canvas);
    this.matchSelector = new MatchSelector(
      (players, timeLimitSeconds) => this.startMatch(players, timeLimitSeconds),
      () => {
        this.matchSelector.setVisible(false);
        this.menuManager.showInstructions();
      },
    );
    this.tournamentPanel = new TournamentPanel(
      password => this.sendOrganizerAction(() => this.wsManager?.organizerLogin(password)),
      name => this.sendOrganizerAction(() => this.wsManager?.createTournament(name)),
      id => this.sendOrganizerAction(() => this.wsManager?.selectTournament(id)),
    );
    document.querySelector<HTMLButtonElement>('#retry-save')!.addEventListener('click', () => {
      if (this.wsManager?.isConnected()) this.wsManager.retryTournamentSave();
    });
    document.querySelector<HTMLButtonElement>('#create-lobby')!.addEventListener('click', () => this.connectServer(null));
    document.querySelector<HTMLButtonElement>('#join-lobby')!.addEventListener('click', () => {
      const code = document.querySelector<HTMLInputElement>('#lobby-code-input')!.value.trim();
      if (!code) {
        this.lobbyStatus.textContent = 'Enter a lobby code.';
        return;
      }
      const password = document.querySelector<HTMLInputElement>('#join-organizer-password')!;
      this.connectServer(code, password.value);
      password.value = '';
    });
    document.querySelector<HTMLButtonElement>('#leave-lobby')!.addEventListener('click', () => this.leaveLobby());
    
    this.keydownHandler = this.handleKeyDown.bind(this);
    this.clickHandler = this.handleClick.bind(this);
    
    this.setupMenuCallbacks();
    this.setupInputHandling();
  }

  private setupMenuCallbacks(): void {
    this.menuManager.setCallbacks({
      onResumeGame: () => this.resumeGame(),
      onReturnToMenu: () => this.returnToMainMenu(),
    });
  }

  private setupInputHandling(): void {
    document.addEventListener('keydown', this.keydownHandler);
    this.canvas.addEventListener('click', this.clickHandler);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disposed) return;
    
    try {
      if (this.currentState === 'menu') {
        this.handleMenuInput(event);
      } else if (this.currentState === 'game') {
        this.handleGameInput(event);
      }
    } catch (error) {
      console.error('Error handling keydown:', error);
    }
  }

  private handleClick(event: MouseEvent): void {
    if (this.disposed) return;
    
    try {
      if (this.currentState === 'game' && this.gameState?.gameState === 'paused') {
        this.handlePauseMenuClick(event);
      }
    } catch (error) {
      console.error('Error handling click:', error);
    }
  }

  private handleMenuInput(event: KeyboardEvent): void {
    if (this.menuManager.getCurrentMenu() === 'main') return;

    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        event.preventDefault();
        this.menuManager.navigateUp();
        break;
      case 'ArrowDown':
      case 'KeyS':
        event.preventDefault();
        this.menuManager.navigateDown();
        break;
      case 'Enter':
      case 'Space':
        event.preventDefault();
        this.menuManager.selectOption();
        break;
      case 'Escape':
        event.preventDefault();
        this.menuManager.handleEscape();
        if (this.menuManager.getCurrentMenu() === 'main' && this.wsManager?.isConnected()) this.matchSelector.setVisible(true);
        break;
    }
  }

  private handleGameInput(event: KeyboardEvent): void {
    if (event.code === 'Escape') {
      event.preventDefault();
      if (this.gameState?.gameState === 'paused') {
        this.resumeGame();
      } else if (this.gameState?.gameState === 'ongoing') {
        this.pauseGame();
      } else if (this.gameState?.gameState === 'done') {
        this.returnToMainMenu();
      }
      return;
    }

    if (this.gameState?.gameState === 'paused') {
      this.handlePauseMenuInput(event);
      return;
    }
  }

  private handlePauseMenuInput(event: KeyboardEvent): void {
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        event.preventDefault();
        this.menuManager.navigateUp();
        break;
      case 'ArrowDown':
      case 'KeyS':
        event.preventDefault();
        this.menuManager.navigateDown();
        break;
      case 'Enter':
      case 'Space':
        event.preventDefault();
        this.menuManager.selectOption();
        break;
    }
  }

  private handlePauseMenuClick(event: MouseEvent): void {
    try {
      const rect = this.canvas.getBoundingClientRect();
      const y = event.clientY - rect.top;
      
      const boxY = (this.canvas.height - GAME_CONFIG.MENU.PAUSE_MENU_HEIGHT) / 2;
      const startY = boxY + GAME_CONFIG.MENU.PAUSE_MENU_START_Y_OFFSET;
      const spacing = GAME_CONFIG.MENU.PAUSE_MENU_OPTION_HEIGHT;
      
      const optionIndex = Math.floor((y - startY + GAME_CONFIG.MENU.PAUSE_MENU_OPTION_PADDING) / spacing);
      
      if (optionIndex >= 0 && optionIndex < GAME_CONFIG.MENU.PAUSE_MENU_OPTION_COUNT) {
        this.menuManager.setSelectedIndex(optionIndex);
        this.menuManager.selectOption();
      }
    } catch (error) {
      console.error('Error handling pause menu click:', error);
    }
  }

  private connectServer(lobbyCode: string | null, password = ''): void {
    if (this.wsManager) return;
    this.lobbyStatus.textContent = 'Connecting...';
    const token = lobbyCode === sessionStorage.getItem(LOBBY_STORAGE_KEY)
      ? sessionStorage.getItem(ORGANIZER_TOKEN_KEY) : null;
    this.wsManager = new WebSocketManager(lobbyCode, token, password, {
      onLobbyJoined: (code, organizerToken) => {
        sessionStorage.setItem(LOBBY_STORAGE_KEY, code);
        if (organizerToken) sessionStorage.setItem(ORGANIZER_TOKEN_KEY, organizerToken);
        else sessionStorage.removeItem(ORGANIZER_TOKEN_KEY);
        this.tournamentPanel.setAuthenticated(!!organizerToken);
        document.querySelector<HTMLElement>('#current-lobby-code')!.textContent = code;
        this.lobbySelector.hidden = true;
        if (this.currentState === 'menu' && this.menuManager.getCurrentMenu() === 'main') this.matchSelector.setVisible(true);
      },
      onLobbyError: message => {
        this.leaveLobby();
        this.lobbyStatus.textContent = message;
      },
      onOrganizerReady: organizerToken => {
        sessionStorage.setItem(ORGANIZER_TOKEN_KEY, organizerToken);
        this.tournamentPanel.setAuthenticated(true);
      },
      onTournamentData: (tournaments, selectedId) => {
        this.tournamentPanel.update(tournaments, selectedId);
        const selected = tournaments.find(tournament => tournament.id === selectedId);
        this.tournamentStatus.textContent = selected ? `Tournament: ${selected.name}` : 'No tournament selected; matches are not recorded.';
        this.tournamentStatus.hidden = false;
      },
      onTournamentError: message => this.tournamentPanel.showError(message),
      onTournamentSaveFailed: message => {
        this.resultSaveFailed = true;
        this.saveWarning.hidden = false;
        document.querySelector<HTMLElement>('#save-warning-text')!.textContent = message;
      },
      onTournamentSaved: () => {
        this.resultSaveFailed = false;
        this.saveWarning.hidden = true;
      },
      onConnectionsChanged: bots => this.matchSelector.updateConnections(bots),
      onStatusChanged: connected => {
        this.matchSelector.setConnected(connected);
        if (!connected && this.currentState === 'menu') this.lobbyStatus.textContent = 'Server disconnected; reconnecting...';
        this.connectionWarning.hidden = connected || this.currentState !== 'game';
        if (!connected) {
          this.gameInputManager?.setEnabled(false);
        }
      },
      onMatchStarted: (players, state) => {
        this.matchSelector.setPending(false);
        this.launchGame(players, state);
      },
      onNoActiveMatch: () => {
        if (this.currentState === 'game') {
          this.showMainMenu();
          this.matchSelector.showError('The server no longer has the previous match.');
        }
      },
      onGameState: state => this.updateGameState(state),
      onMatchError: message => {
        if (this.currentState === 'game') this.returnToMainMenu();
        this.matchSelector.showError(message);
      },
    });
    this.wsManager.connect();
  }

  private sendOrganizerAction(action: () => void): void {
    if (!this.wsManager?.isConnected()) {
      this.tournamentPanel.showError('Connect to the server first.');
      return;
    }
    action();
  }

  private leaveLobby(): void {
    this.wsManager?.disconnect();
    this.wsManager = null;
    sessionStorage.removeItem(LOBBY_STORAGE_KEY);
    sessionStorage.removeItem(ORGANIZER_TOKEN_KEY);
    this.tournamentPanel.setAuthenticated(false);
    this.tournamentStatus.hidden = true;
    this.resultSaveFailed = false;
    this.saveWarning.hidden = true;
    if (this.currentState === 'game') this.showMainMenu();
    this.matchSelector.setVisible(false);
    this.matchSelector.setConnected(false);
    this.matchSelector.updateConnections([]);
    this.lobbySelector.hidden = false;
    this.lobbyStatus.textContent = '';
  }

  private startMatch(players: [string, string], timeLimitSeconds: number | null): void {
    if (!players[0] || !players[1] || players[0] === players[1]) return;
    if (this.wsManager?.isConnected()) {
      this.matchSelector.setPending(true);
      this.wsManager.sendStartGame(players, timeLimitSeconds);
    } else {
      this.matchSelector.showError('Connect to the server before starting a match.');
    }
  }

  private launchGame(players: [string, string], state: SerializableGameState): void {
    try {
      this.currentState = 'game';

      if (this.gameInputManager) {
        this.gameInputManager.dispose();
      }

      this.gameInputManager = new InputManager(players, (playerId, actions) => {
        if (this.wsManager?.isConnected()) this.wsManager.sendHumanActions(playerId, actions);
      });
      this.matchSelector.setVisible(false);
      this.connectionWarning.hidden = true;
      this.updateGameState(state);

      console.log('Game started', players);
    } catch (error) {
      console.error('Error starting game:', error);
      this.returnToMainMenu();
      this.matchSelector.showError('Could not display the match. Please try again.');
    }
  }

  private pauseGame(): void {
    if (this.wsManager?.isConnected()) this.wsManager.sendPause();
  }

  private resumeGame(): void {
    if (this.wsManager?.isConnected()) this.wsManager.sendResume();
  }

  private returnToMainMenu(): void {
    if (!this.wsManager?.isConnected() || this.resultSaveFailed) return;
    this.wsManager.sendEndGame();
    this.showMainMenu();
  }

  private showMainMenu(): void {
    this.currentState = 'menu';
    this.gameInputManager?.dispose();
    this.gameInputManager = null;
    this.gameState = null;
    this.matchComplete.hidden = true;
    this.connectionWarning.hidden = true;
    this.menuManager.showMainMenu();
    this.matchSelector.setVisible(true);
  }
  private updateGameState(state: SerializableGameState): void {
    const previous = this.gameState?.gameState;
    this.gameState = state;
    this.matchComplete.hidden = state.gameState !== 'done';
    if (state.gameState === 'paused' && previous !== 'paused') this.menuManager.showPauseMenu();
    this.gameInputManager?.setEnabled(state.gameState === 'ongoing' && !!this.wsManager?.isConnected());
  }

  public render(): void {
    if (this.currentState === 'menu') {
      this.menuManager.render();
    } else if (this.currentState === 'game') {
      if (this.gameState) this.renderer.drawGame(this.gameState);

      if (this.gameState?.gameState === 'paused') {
        this.menuManager.render();
      }
    }
  }

  public getCurrentState(): AppState {
    return this.currentState;
  }

  public getCurrentScore(): { player1: number; player2: number } | null {
    return this.currentState === 'game' ? this.gameState?.score ?? null : null;
  }

  public getMatchClock(): { timeRemaining: number | null; goldenGoal: boolean } | null {
    if (this.currentState !== 'game' || !this.gameState) return null;
    return { timeRemaining: this.gameState.timeRemaining, goldenGoal: this.gameState.goldenGoal };
  }

  public start(): void {
    this.menuManager.showMainMenu();
    const lobbyCode = sessionStorage.getItem(LOBBY_STORAGE_KEY);
    if (lobbyCode) this.connectServer(lobbyCode);
  }

  public dispose(): void {
    if (this.disposed) return;

    document.removeEventListener('keydown', this.keydownHandler);
    this.canvas.removeEventListener('click', this.clickHandler);

    if (this.gameInputManager) {
      this.gameInputManager.dispose();
      this.gameInputManager = null;
    }

    this.wsManager?.disconnect();
    this.wsManager = null;
    this.disposed = true;
  }
}

