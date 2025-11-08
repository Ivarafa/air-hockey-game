import type { GameAction } from '../types';
import type { Game } from '../core/Game';

// Reflection: InputManager follows SRP by handling only input events and
// translating them to game actions. It doesn't know about game logic,
// just provides a clean interface between keyboard events and player actions.

export class InputManager {
  private keyState: Map<string, boolean> = new Map();
  private game: Game;

  // Key mappings as specified in requirements
  private readonly keyMappings: Record<string, { player: number; action: GameAction | 'pause' }> = {
    // Player 1 (WASD)
    'KeyW': { player: 1, action: 'up' as GameAction },
    'KeyA': { player: 1, action: 'left' as GameAction },
    'KeyS': { player: 1, action: 'down' as GameAction },
    'KeyD': { player: 1, action: 'right' as GameAction },
    
    // Player 2 (Arrow keys)
    'ArrowUp': { player: 2, action: 'up' as GameAction },
    'ArrowLeft': { player: 2, action: 'left' as GameAction },
    'ArrowDown': { player: 2, action: 'down' as GameAction },
    'ArrowRight': { player: 2, action: 'right' as GameAction },
    
    // ESC for pause/unpause
    'Escape': { player: 0, action: 'pause' as GameAction }
  };

  constructor(game: Game) {
    this.game = game;
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    document.addEventListener('keydown', this.handleKeyDown.bind(this));
    document.addEventListener('keyup', this.handleKeyUp.bind(this));
    
    // Prevent context menu and other default behaviors
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    
    // Handle focus loss to clear all keys
    window.addEventListener('blur', this.clearAllKeys.bind(this));
  }

  private handleKeyDown(event: KeyboardEvent): void {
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
  }

  private handleKeyUp(event: KeyboardEvent): void {
    const key = event.code;
    
    if (this.keyMappings[key]) {
      event.preventDefault();
    }

    this.keyState.set(key, false);
    this.processKeyChange(key, false);
  }

  private processKeyChange(key: string, isPressed: boolean): void {
    const mapping = this.keyMappings[key];
    if (!mapping) return;

    // Handle pause toggle
    if (mapping.action === 'pause' && isPressed) {
      this.game.togglePause();
      return;
    }

    // Handle player actions
    const player = mapping.player === 1 ? this.game.getPlayer1() : this.game.getPlayer2();
    if (player && mapping.action !== 'pause') {
      if (isPressed) {
        player.addAction(mapping.action as GameAction);
      } else {
        player.removeAction(mapping.action as GameAction);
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
}
