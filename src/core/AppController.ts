import type { AppState, GameMode } from '../types';
import { GAME_CONFIG } from '../types';
import { Game } from '../core/Game';
import { MenuManager } from '../menu/MenuManager';
import { InputManager } from './InputManager';

// Reflection: AppController serves as the main orchestrator, managing transitions
// between menu and game states. It follows the Single Responsibility Principle
// by delegating specific tasks to Game and MenuManager while handling coordination.

export class AppController {
  private canvas: HTMLCanvasElement;
  private game: Game;
  private menuManager: MenuManager;
  private gameInputManager: InputManager | null = null;
  private currentState: AppState = 'menu';
  
  // Event listener cleanup
  private keydownHandler: (event: KeyboardEvent) => void;
  private clickHandler: (event: MouseEvent) => void;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.game = new Game(canvas);
    this.menuManager = new MenuManager(canvas);
    
    // Initialize event handlers
    this.keydownHandler = this.handleKeyDown.bind(this);
    this.clickHandler = this.handleClick.bind(this);
    
    this.setupMenuCallbacks();
    this.setupInputHandling();
  }

  private setupMenuCallbacks(): void {
    this.menuManager.setCallbacks({
      onStartGame: (mode: GameMode) => this.startGame(mode),
      onResumeGame: () => this.resumeGame(),
      onReturnToMenu: () => this.returnToMainMenu()
    });
  }

  private setupInputHandling(): void {
    // Add event listeners with proper cleanup support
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

    // If game is paused, handle pause menu navigation
    if (this.game.getGameState() === 'paused') {
      this.handlePauseMenuInput(event);
      return;
    }
    
    // Other game input is handled by the existing InputManager when game is ongoing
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
      // Simple click-to-select implementation
      const rect = this.canvas.getBoundingClientRect();
      const y = event.clientY - rect.top;
      
      if (this.menuManager.getCurrentMenu() === 'main') {
        const optionIndex = Math.floor((y - GAME_CONFIG.MENU.MAIN_MENU_START_Y) / GAME_CONFIG.MENU.MAIN_MENU_OPTION_HEIGHT);
        
        if (optionIndex >= 0 && optionIndex < GAME_CONFIG.MENU.MAIN_MENU_OPTION_COUNT) {
          // Set the selected index and select the option
          this.menuManager.setSelectedIndex(optionIndex);
          this.menuManager.selectOption();
        }
      }
    } catch (error) {
      console.error('Error handling menu click:', error);
    }
  }

  private handlePauseMenuClick(event: MouseEvent): void {
    try {
      // Simple click-to-select implementation for pause menu
      const rect = this.canvas.getBoundingClientRect();
      const y = event.clientY - rect.top;
      
      // Calculate pause menu layout using constants
      const boxY = (this.canvas.height - GAME_CONFIG.MENU.PAUSE_MENU_HEIGHT) / 2;
      const startY = boxY + GAME_CONFIG.MENU.PAUSE_MENU_START_Y_OFFSET;
      const spacing = GAME_CONFIG.MENU.PAUSE_MENU_OPTION_HEIGHT;
      
      const optionIndex = Math.floor((y - startY + GAME_CONFIG.MENU.PAUSE_MENU_OPTION_PADDING) / spacing);
      
      if (optionIndex >= 0 && optionIndex < GAME_CONFIG.MENU.PAUSE_MENU_OPTION_COUNT) {
        // Set the selected index and select the option
        this.menuManager.setSelectedIndex(optionIndex);
        this.menuManager.selectOption();
      }
    } catch (error) {
      console.error('Error handling pause menu click:', error);
    }
  }

  // Game state management
  private startGame(mode: GameMode): void {
    try {
      this.currentState = 'game';
      
      // Dispose old game input manager if exists
      if (this.gameInputManager) {
        this.gameInputManager.dispose();
      }
      
      // Create new game instance to reset everything (score, positions, etc.)
      this.game = new Game(this.canvas);
      
      // Initialize game input manager when starting game
      this.gameInputManager = new InputManager(this.game);
      
      // For now, all modes start the same way (Player vs Player)
      // API modes will be implemented in Phase 3
      console.log(`Starting game in ${mode} mode`);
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
    this.menuManager.showMainMenu();
  }



  // Main update loop
  public update(currentTime: number): void {
    if (this.currentState === 'game') {
      this.game.update(currentTime);
    }
  }

  // Main render loop
  public render(): void {
    if (this.currentState === 'menu') {
      this.menuManager.render();
    } else if (this.currentState === 'game') {
      this.game.render();
      
      // Show pause menu overlay if game is paused
      if (this.game.getGameState() === 'paused') {
        this.menuManager.render(); // This will render the pause menu
      }
    }
  }

  // Get current application state
  public getCurrentState(): AppState {
    return this.currentState;
  }

  // Get current game score (only available when game is active)
  public getCurrentScore(): { player1: number; player2: number } | null {
    if (this.currentState === 'game') {
      return this.game.getScore();
    }
    return null;
  }

  // Initialize the application
  public start(): void {
    this.menuManager.showMainMenu();
    console.log('Air Hockey application started');
  }

  // Cleanup and disposal
  public dispose(): void {
    if (this.disposed) return;
    
    try {
      // Remove event listeners
      document.removeEventListener('keydown', this.keydownHandler);
      this.canvas.removeEventListener('click', this.clickHandler);
      
      // Dispose game input manager
      if (this.gameInputManager) {
        this.gameInputManager.dispose();
        this.gameInputManager = null;
      }
      
      this.disposed = true;
      console.log('AppController disposed');
    } catch (error) {
      console.error('Error during AppController disposal:', error);
    }
  }
}
