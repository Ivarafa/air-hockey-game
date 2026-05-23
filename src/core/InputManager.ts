import type { GameAction, GameMode } from '../types';
import type { Game } from '../core/Game';

// Reflection: InputManager follows SRP by handling only input events and
// translating them to game actions. It doesn't know about game logic,
// just provides a clean interface between keyboard events and player actions.

export class InputManager {
  private keyState: Map<string, boolean> = new Map();
  private game: Game;
  private disposed = false;
  private readonly mode: GameMode;
  
  // Event handler references for cleanup
  private keyDownHandler: (event: KeyboardEvent) => void;
  private keyUpHandler: (event: KeyboardEvent) => void;
  private contextMenuHandler: (event: Event) => void;
  private blurHandler: () => void;

  // Key mappings as specified in requirements
  private readonly keyMappings: Record<string, { player: number; action: GameAction }> = {
    // Player 1 (WASD)
    'KeyW': { player: 1, action: 'up' as GameAction },
    'KeyA': { player: 1, action: 'left' as GameAction },
    'KeyS': { player: 1, action: 'down' as GameAction },
    'KeyD': { player: 1, action: 'right' as GameAction },
    
    // Player 2 (Arrow keys)
    'ArrowUp': { player: 2, action: 'up' as GameAction },
    'ArrowLeft': { player: 2, action: 'left' as GameAction },
    'ArrowDown': { player: 2, action: 'down' as GameAction },
    'ArrowRight': { player: 2, action: 'right' as GameAction }
  };

  constructor(game: Game, mode: GameMode = 'player-vs-player') {
    this.game = game;
    this.mode = mode;
    
    // Initialize event handlers
    this.keyDownHandler = this.handleKeyDown.bind(this);
    this.keyUpHandler = this.handleKeyUp.bind(this);
    this.contextMenuHandler = (e) => e.preventDefault();
    this.blurHandler = this.clearAllKeys.bind(this);
    
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    document.addEventListener('keydown', this.keyDownHandler);
    document.addEventListener('keyup', this.keyUpHandler);
    
    // Prevent context menu and other default behaviors
    document.addEventListener('contextmenu', this.contextMenuHandler);
    
    // Handle focus loss to clear all keys
    window.addEventListener('blur', this.blurHandler);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disposed) return;
    
    try {
      const key = event.code;
      
      // Prevent default browser behavior for our game keys
      if (this.keyMappings[key]) {
        event.preventDefault();
      }

      // Only process if key wasn't already pressed (prevent key repeat)
      if (!this.keyState.get(key)) {
        this.keyState.set(key, true);
        this.processKeyChange(key, true);
      }
    } catch (error) {
      console.error('Error handling key down:', error);
    }
  }

  private handleKeyUp(event: KeyboardEvent): void {
    if (this.disposed) return;
    
    try {
      const key = event.code;
      
      if (this.keyMappings[key]) {
        event.preventDefault();
      }

      this.keyState.set(key, false);
      this.processKeyChange(key, false);
    } catch (error) {
      console.error('Error handling key up:', error);
    }
  }

  private processKeyChange(key: string, isPressed: boolean): void {
    const mapping = this.keyMappings[key];
    if (!mapping) return;

    // Skip keyboard input for AI-controlled player slots
    if (mapping.player === 2 && this.mode !== 'player-vs-player') return;
    if (mapping.player === 1 && this.mode === 'api-vs-api') return;

    // Handle player actions
    const player = mapping.player === 1 ? this.game.getPlayer1() : this.game.getPlayer2();
    if (player) {
      if (isPressed) {
        player.addAction(mapping.action);
      } else {
        player.removeAction(mapping.action);
      }
    }
  }

  private clearAllKeys(): void {
    // Clear all key states and player actions when window loses focus
    this.keyState.clear();
    this.game.getPlayer1().setActions([]);
    this.game.getPlayer2().setActions([]);
  }

  // Public method to get current key states (useful for debugging)
  public getKeyState(key: string): boolean {
    return this.keyState.get(key) || false;
  }

  // Cleanup and disposal
  public dispose(): void {
    if (this.disposed) return;
    
    try {
      // Remove event listeners
      document.removeEventListener('keydown', this.keyDownHandler);
      document.removeEventListener('keyup', this.keyUpHandler);
      document.removeEventListener('contextmenu', this.contextMenuHandler);
      window.removeEventListener('blur', this.blurHandler);
      
      // Clear all key states and player actions
      this.clearAllKeys();
      
      this.disposed = true;
      console.log('InputManager disposed');
    } catch (error) {
      console.error('Error during InputManager disposal:', error);
    }
  }
}
