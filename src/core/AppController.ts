import type { AppState, GameMode } from '../types';
import { BOT_CONFIG, GAME_CONFIG } from '../types';
import { Game } from '../core/Game';
import { MenuManager } from '../menu/MenuManager';
import { InputManager } from './InputManager';
import { WebSocketManager } from './WebSocketManager';

export class AppController {
  private canvas: HTMLCanvasElement;
  private game: Game;
  private menuManager: MenuManager;
  private gameInputManager: InputManager | null = null;
  private wsManager: WebSocketManager | null = null;
  private currentState: AppState = 'menu';
  
  // Event listener references kept for removal on dispose
  private keydownHandler: (event: KeyboardEvent) => void;
  private clickHandler: (event: MouseEvent) => void;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.game = new Game(canvas);
    this.menuManager = new MenuManager(canvas);
    
    this.keydownHandler = this.handleKeyDown.bind(this);
    this.clickHandler = this.handleClick.bind(this);
    
    this.setupMenuCallbacks();
    this.setupInputHandling();
  }

  private setupMenuCallbacks(): void {
    this.menuManager.setCallbacks({
      onStartGame: (mode: GameMode) => this.startGame(mode),
      onResumeGame: () => this.resumeGame(),
      onReturnToMenu: () => this.returnToMainMenu(),
      onLobbyStart: () => this.launchApiGame(),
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
      if (this.currentState === 'menu') {
        this.handleMenuClick(event);
      } else if (this.currentState === 'game' && this.game.getGameState() === 'paused') {
        this.handlePauseMenuClick(event);
      }
    } catch (error) {
      console.error('Error handling click:', error);
    }
  }

  private handleMenuInput(event: KeyboardEvent): void {
    // ESC in lobby returns to main menu
    if (event.code === 'Escape' && this.menuManager.getCurrentMenu() === 'lobby') {
      event.preventDefault();
      this.returnToMainMenu();
      return;
    }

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

  private handleMenuClick(event: MouseEvent): void {
    try {
      const rect = this.canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (this.menuManager.getCurrentMenu() === 'main') {
        const optionIndex = Math.floor((y - GAME_CONFIG.MENU.MAIN_MENU_START_Y) / GAME_CONFIG.MENU.MAIN_MENU_OPTION_HEIGHT);
        if (optionIndex >= 0 && optionIndex < GAME_CONFIG.MENU.MAIN_MENU_OPTION_COUNT) {
          this.menuManager.setSelectedIndex(optionIndex);
          this.menuManager.selectOption();
        }
      } else if (this.menuManager.getCurrentMenu() === 'lobby') {
        const btnX = this.canvas.width / 2;
        const btnHalfW = GAME_CONFIG.MENU.LOBBY_START_BTN_WIDTH / 2;
        const btnY = GAME_CONFIG.MENU.LOBBY_START_BTN_Y;
        const btnH = GAME_CONFIG.MENU.LOBBY_START_BTN_HEIGHT;
        if (x >= btnX - btnHalfW && x <= btnX + btnHalfW && y >= btnY && y <= btnY + btnH) {
          this.menuManager.triggerLobbyStart();
        }
      }
    } catch (error) {
      console.error('Error handling menu click:', error);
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

  private startGame(mode: GameMode): void {
    if (mode === 'player-vs-player') {
      this.launchGame(mode);
    } else {
      this.enterLobby(mode);
    }
  }

  private enterLobby(mode: GameMode): void {
    this.wsManager?.disconnect();
    this.wsManager = new WebSocketManager(mode, {
      onAiConnected: (_playerId) => {
        if (this.wsManager) this.menuManager.updateLobbyStatus(this.wsManager.getLobbyStatus());
      },
      onAiDisconnected: (_playerId) => {
        if (this.wsManager) this.menuManager.updateLobbyStatus(this.wsManager.getLobbyStatus());
      },
      onAiActions: (playerId, actions) => {
        this.game.applyApiActions(playerId, actions);
      },
    });
    this.wsManager.connect();
    this.menuManager.showLobby(mode, this.wsManager.getLobbyStatus());
  }

  private launchApiGame(): void {
    if (!this.wsManager?.isReadyToStart()) return;
    const mode = this.wsManager.getMode();
    this.launchGame(mode);
    this.wsManager.sendStartGame(this.game.getSerializableState(), BOT_CONFIG);
  }

  private launchGame(mode: GameMode): void {
    try {
      this.currentState = 'game';

      if (this.gameInputManager) {
        this.gameInputManager.dispose();
      }

      this.game = new Game(this.canvas, mode);
      this.gameInputManager = new InputManager(this.game, mode);

      console.log(`Game started in ${mode} mode`);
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
    this.wsManager?.disconnect();
    this.wsManager = null;
    this.menuManager.showMainMenu();
  }



  public update(currentTime: number): void {
    if (this.currentState === 'game') {
      this.game.update(currentTime);

      if (this.wsManager && this.game.getGameState() === 'ongoing') {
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

