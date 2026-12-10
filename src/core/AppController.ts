import type { AppState } from '../types';
import { BOT_CONFIG, GAME_CONFIG } from '../types';
import { Game } from '../core/Game';
import { MenuManager } from '../menu/MenuManager';
import { InputManager } from './InputManager';
import { WebSocketManager } from './WebSocketManager';
import { MatchSelector } from '../menu/MatchSelector';

export class AppController {
  private canvas: HTMLCanvasElement;
  private game: Game;
  private menuManager: MenuManager;
  private matchSelector: MatchSelector;
  private gameInputManager: InputManager | null = null;
  private wsManager: WebSocketManager | null = null;
  private currentState: AppState = 'menu';
  private pendingPlayers: [string, string] | null = null;
  private activePlayers: [string, string] | null = null;
  
  // Event listener references kept for removal on dispose
  private keydownHandler: (event: KeyboardEvent) => void;
  private clickHandler: (event: MouseEvent) => void;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.game = new Game(canvas);
    this.menuManager = new MenuManager(canvas);
    this.matchSelector = new MatchSelector(
      players => this.startMatch(players),
      () => {
        this.matchSelector.setVisible(false);
        this.menuManager.showInstructions();
      },
    );
    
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
      if (this.currentState === 'game' && this.game.getGameState() === 'paused') {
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
        if (this.menuManager.getCurrentMenu() === 'main') this.matchSelector.setVisible(true);
        break;
    }
  }

  private handleGameInput(event: KeyboardEvent): void {
    if (event.code === 'Escape') {
      event.preventDefault();
      if (this.game.getGameState() === 'paused') {
        this.resumeGame();
      } else if (this.game.getGameState() === 'ongoing') {
        this.pauseGame();
      } else if (this.game.getGameState() === 'done') {
        this.returnToMainMenu();
      }
      return;
    }

    if (this.game.getGameState() === 'paused') {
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

  private connectServer(): void {
    this.wsManager = new WebSocketManager({
      onConnectionsChanged: bots => this.matchSelector.updateConnections(bots),
      onStatusChanged: connected => {
        this.matchSelector.setConnected(connected);
        if (!connected) {
          this.pendingPlayers = null;
          if (this.activePlayers) {
            this.activePlayers.forEach((player, index) => {
              if (player !== 'human1' && player !== 'human2') this.game.applyApiActions(index === 0 ? 1 : 2, []);
            });
          }
        }
      },
      onAiDisconnected: playerId => {
        if (playerId) this.game.applyApiActions(playerId, []);
      },
      onAiActions: (playerId, actions) => {
        this.game.applyApiActions(playerId, actions);
      },
      onMatchStarted: () => {
        if (!this.pendingPlayers) return;
        const players = this.pendingPlayers;
        this.pendingPlayers = null;
        this.matchSelector.setPending(false);
        this.launchGame(players);
      },
      onMatchError: message => {
        this.pendingPlayers = null;
        this.matchSelector.showError(message);
      },
    });
    this.wsManager.connect();
  }

  private startMatch(players: [string, string]): void {
    if (!players[0] || !players[1] || players[0] === players[1]) return;
    this.game = new Game(this.canvas);
    if (this.wsManager?.isConnected()) {
      this.pendingPlayers = players;
      this.matchSelector.setPending(true);
      this.wsManager.sendStartGame(players, this.game.getSerializableState(), BOT_CONFIG);
    } else if (players.every(player => player === 'human1' || player === 'human2')) {
      this.launchGame(players);
    } else {
      this.matchSelector.showError('Connect to the server before starting a bot match.');
    }
  }

  private launchGame(players: [string, string]): void {
    try {
      this.currentState = 'game';

      if (this.gameInputManager) {
        this.gameInputManager.dispose();
      }

      this.activePlayers = players;
      this.gameInputManager = new InputManager(this.game, players);
      this.matchSelector.setVisible(false);

      console.log('Game started', players);
    } catch (error) {
      console.error('Error starting game:', error);
      this.returnToMainMenu();
    }
  }

  private pauseGame(): void {
    this.game.togglePause();
    this.menuManager.showPauseMenu();
  }

  private resumeGame(): void {
    this.game.togglePause();
  }

  private returnToMainMenu(): void {
    this.currentState = 'menu';
    if (this.wsManager?.isConnected()) this.wsManager.sendEndGame();
    this.gameInputManager?.dispose();
    this.gameInputManager = null;
    this.activePlayers = null;
    this.menuManager.showMainMenu();
    this.matchSelector.setVisible(true);
  }



  public update(currentTime: number): void {
    if (this.currentState === 'game') {
      this.game.update(currentTime);

      if (this.wsManager?.isConnected() && this.game.getGameState() === 'ongoing') {
        this.wsManager.sendGameState(this.game.getSerializableState());
      }
    }
  }

  public render(): void {
    if (this.currentState === 'menu') {
      this.menuManager.render();
    } else if (this.currentState === 'game') {
      this.game.render();

      if (this.game.getGameState() === 'paused') {
        this.menuManager.render();
      }
    }
  }

  public getCurrentState(): AppState {
    return this.currentState;
  }

  public getCurrentScore(): { player1: number; player2: number } | null {
    if (this.currentState === 'game') {
      return this.game.getScore();
    }
    return null;
  }

  public start(): void {
    this.menuManager.showMainMenu();
    this.matchSelector.setVisible(true);
    this.connectServer();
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

