import type { AppState, GameMode } from '../types';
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
  private currentGameMode: GameMode | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.game = new Game(canvas);
    this.menuManager = new MenuManager(canvas);
    
    this.setupMenuCallbacks();
    this.setupInputHandling();
  }

  private setupMenuCallbacks(): void {
    this.menuManager.setCallbacks({
      onStartGame: (mode: GameMode) => this.startGame(mode),
      onResumeGame: () => this.resumeGame(),
      onRestartGame: () => this.restartGame(),
      onReturnToMenu: () => this.returnToMainMenu()
    });
  }

  private setupInputHandling(): void {
    document.addEventListener('keydown', (event) => {
      if (this.currentState === 'menu') {
        this.handleMenuInput(event);
      } else if (this.currentState === 'game') {
        this.handleGameInput(event);
      }
    });

    // Handle mouse clicks for menu
    this.canvas.addEventListener('click', (event) => {
      if (this.currentState === 'menu') {
        this.handleMenuClick(event);
      }
    });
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
    }
    // Other game input is handled by the existing InputManager
  }

  private handleMenuClick(event: MouseEvent): void {
    // Simple click-to-select implementation
    // This is a basic implementation - could be enhanced with precise hit detection
    const rect = this.canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    
    if (this.menuManager.getCurrentMenu() === 'main') {
      // Main menu options are at y positions: 250, 300, 350, 400 (with 50px spacing)
      const optionIndex = Math.floor((y - 220) / 50);
      if (optionIndex >= 0 && optionIndex < 4) {
        // Navigate to option and select it
        while (this.getSelectedIndex() !== optionIndex) {
          this.menuManager.navigateDown();
        }
        this.menuManager.selectOption();
      }
    }
  }

  // Game state management
  private startGame(mode: GameMode): void {
    this.currentGameMode = mode;
    this.currentState = 'game';
    
    // Initialize game input manager when starting game
    this.gameInputManager = new InputManager(this.game);
    
    // For now, all modes start the same way (Player vs Player)
    // API modes will be implemented in Phase 3
    console.log(`Starting game in ${mode} mode`);
  }

  private pauseGame(): void {
    this.game.togglePause();
    this.menuManager.showPauseMenu();
  }

  private resumeGame(): void {
    this.game.togglePause();
  }

  private restartGame(): void {
    // Create new game instance to reset everything
    this.game = new Game(this.canvas);
    this.currentState = 'game';
  }

  private returnToMainMenu(): void {
    this.currentState = 'menu';
    this.currentGameMode = null;
    this.menuManager.showMainMenu();
  }

  // Get selected index for click handling (simplified implementation)
  private getSelectedIndex(): number {
    // This is a simplified approach - in a real implementation,
    // we'd expose this from MenuManager
    return 0;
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
}
