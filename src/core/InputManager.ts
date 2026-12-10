import type { GameAction } from '../types';
import type { Game } from '../core/Game';

export class InputManager {
  private keyState: Map<string, boolean> = new Map();
  private game: Game;
  private disposed = false;
  private readonly players: [string, string];
  
  // Event handler references for removal on dispose
  private keyDownHandler: (event: KeyboardEvent) => void;
  private keyUpHandler: (event: KeyboardEvent) => void;
  private contextMenuHandler: (event: Event) => void;
  private blurHandler: () => void;

  private readonly keyMappings: Record<string, { player: number; action: GameAction }> = {
    'KeyW': { player: 1, action: 'up' as GameAction },
    'KeyA': { player: 1, action: 'left' as GameAction },
    'KeyS': { player: 1, action: 'down' as GameAction },
    'KeyD': { player: 1, action: 'right' as GameAction },
    'ArrowUp': { player: 2, action: 'up' as GameAction },
    'ArrowLeft': { player: 2, action: 'left' as GameAction },
    'ArrowDown': { player: 2, action: 'down' as GameAction },
    'ArrowRight': { player: 2, action: 'right' as GameAction }
  };

  constructor(game: Game, players: [string, string] = ['human1', 'human2']) {
    this.game = game;
    this.players = players;
    
    this.keyDownHandler = this.handleKeyDown.bind(this);
    this.keyUpHandler = this.handleKeyUp.bind(this);
    this.contextMenuHandler = (e) => e.preventDefault();
    this.blurHandler = this.clearAllKeys.bind(this);
    
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    document.addEventListener('keydown', this.keyDownHandler);
    document.addEventListener('keyup', this.keyUpHandler);
    document.addEventListener('contextmenu', this.contextMenuHandler);
    window.addEventListener('blur', this.blurHandler);
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (this.disposed) return;
    try {
      const key = event.code;
      if (this.keyMappings[key]) event.preventDefault();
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

    const slot = this.players.indexOf(`human${mapping.player}`);
    if (slot === -1) return;
    const player = slot === 0 ? this.game.getPlayer1() : this.game.getPlayer2();
    if (player) {
      if (isPressed) {
        player.addAction(mapping.action);
      } else {
        player.removeAction(mapping.action);
      }
    }
  }

  private clearAllKeys(): void {
    this.keyState.clear();
    if (this.players[0] === 'human1' || this.players[0] === 'human2') this.game.getPlayer1().setActions([]);
    if (this.players[1] === 'human1' || this.players[1] === 'human2') this.game.getPlayer2().setActions([]);
  }

  public getKeyState(key: string): boolean {
    return this.keyState.get(key) || false;
  }

  public dispose(): void {
    if (this.disposed) return;
    try {
      document.removeEventListener('keydown', this.keyDownHandler);
      document.removeEventListener('keyup', this.keyUpHandler);
      document.removeEventListener('contextmenu', this.contextMenuHandler);
      window.removeEventListener('blur', this.blurHandler);
      this.clearAllKeys();
      this.disposed = true;
    } catch (error) {
      console.error('Error during InputManager disposal:', error);
    }
  }
}
