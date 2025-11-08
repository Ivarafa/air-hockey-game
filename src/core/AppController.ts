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
      } else if (this.currentState === 'game' && this.game.getGameState() === 'paused') {
        this.handlePauseMenuClick(event);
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
    // Simple click-to-select implementation
    const rect = this.canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    
    if (this.menuManager.getCurrentMenu() === 'main') {
      // Main menu options are at y positions: 250, 300, 350, 400 (with 50px spacing)
      const optionIndex = Math.floor((y - 220) / 50);
      
      if (optionIndex >= 0 && optionIndex < 4) {
        // Set the selected index and select the option
        this.menuManager.setSelectedIndex(optionIndex);
        this.menuManager.selectOption();
      }
    }
  }

  private handlePauseMenuClick(event: MouseEvent): void {
    // Simple click-to-select implementation for pause menu
    const rect = this.canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    
    // Pause menu has 2 options with different layout
    // Box starts at center, options start at y + 110 with 40px spacing
    const boxY = (this.canvas.height - 200) / 2; // Adjusted for 2 options (smaller box)
    const startY = boxY + 110;
    const spacing = 40;
    
    const optionIndex = Math.floor((y - startY + 20) / spacing); // +20 for option height
    
    if (optionIndex >= 0 && optionIndex < 2) {
      // Set the selected index and select the option
      this.menuManager.setSelectedIndex(optionIndex);
      this.menuManager.selectOption();
    }
  }

  // Game state management
  private startGame(mode: GameMode): void {
    this.currentGameMode = mode;
    this.currentState = 'game';
    
    // Create new game instance to reset everything (score, positions, etc.)
    this.game = new Game(this.canvas);
    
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

  private returnToMainMenu(): void {
    this.currentState = 'menu';
    this.currentGameMode = null;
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
}
