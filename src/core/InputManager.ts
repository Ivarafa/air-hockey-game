import type { GameAction } from '../types';

export class InputManager {
  private readonly keyState = new Set<string>();
  private readonly players: [string, string];
  private readonly sendActions: (playerId: 1 | 2, actions: GameAction[]) => void;
  private enabled = true;
  private disposed = false;

  private readonly keyMappings: Record<string, { human: string; action: GameAction }> = {
    KeyW: { human: 'human1', action: 'up' },
    KeyA: { human: 'human1', action: 'left' },
    KeyS: { human: 'human1', action: 'down' },
    KeyD: { human: 'human1', action: 'right' },
    ArrowUp: { human: 'human2', action: 'up' },
    ArrowLeft: { human: 'human2', action: 'left' },
    ArrowDown: { human: 'human2', action: 'down' },
    ArrowRight: { human: 'human2', action: 'right' },
  };

  private readonly keydownHandler = (event: KeyboardEvent): void => this.handleKey(event, true);
  private readonly keyupHandler = (event: KeyboardEvent): void => this.handleKey(event, false);
  private readonly blurHandler = (): void => this.clearAllKeys();
  private readonly contextMenuHandler = (event: Event): void => event.preventDefault();

  constructor(players: [string, string], sendActions: (playerId: 1 | 2, actions: GameAction[]) => void) {
    this.players = players;
    this.sendActions = sendActions;
    document.addEventListener('keydown', this.keydownHandler);
    document.addEventListener('keyup', this.keyupHandler);
    document.addEventListener('contextmenu', this.contextMenuHandler);
    window.addEventListener('blur', this.blurHandler);
  }

  public setEnabled(enabled: boolean): void {
    if (this.enabled && !enabled) this.clearAllKeys();
    this.enabled = enabled;
  }

  private handleKey(event: KeyboardEvent, pressed: boolean): void {
    if (this.disposed || !this.enabled) return;
    const mapping = this.keyMappings[event.code];
    if (!mapping) return;
    const slot = this.players.indexOf(mapping.human);
    if (slot === -1) return;
    event.preventDefault();
    if (this.keyState.has(event.code) === pressed) return;
    if (pressed) this.keyState.add(event.code);
    else this.keyState.delete(event.code);
    const actions = [...this.keyState]
      .map(key => this.keyMappings[key])
      .filter(item => item.human === mapping.human)
      .map(item => item.action);
    this.sendActions(slot === 0 ? 1 : 2, actions);
  }

  private clearAllKeys(): void {
    this.keyState.clear();
    this.players.forEach((player, index) => {
      if (player === 'human1' || player === 'human2') this.sendActions(index === 0 ? 1 : 2, []);
    });
  }

  public dispose(): void {
    if (this.disposed) return;
    document.removeEventListener('keydown', this.keydownHandler);
    document.removeEventListener('keyup', this.keyupHandler);
    document.removeEventListener('contextmenu', this.contextMenuHandler);
    window.removeEventListener('blur', this.blurHandler);
    this.clearAllKeys();
    this.disposed = true;
  }
}
