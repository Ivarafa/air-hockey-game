import type { BotConnection } from '../core/WebSocketManager';

export class MatchSelector {
  private readonly panel = document.querySelector<HTMLElement>('#match-selector')!;
  private readonly selects: [HTMLSelectElement, HTMLSelectElement] = [
    document.querySelector<HTMLSelectElement>('#player1-select')!,
    document.querySelector<HTMLSelectElement>('#player2-select')!,
  ];
  private readonly startButton = document.querySelector<HTMLButtonElement>('#start-match')!;
  private readonly instructionsButton = document.querySelector<HTMLButtonElement>('#show-instructions')!;
  private readonly status = document.querySelector<HTMLElement>('#match-status')!;
  private connected = false;
  private pending = false;
  private error = '';

  constructor(onStart: (players: [string, string]) => void, onInstructions: () => void) {
    this.updateConnections([]);
    this.selects[0].value = 'human1';
    this.selects[1].value = 'human2';
    for (const select of this.selects) select.addEventListener('change', () => {
      this.error = '';
      this.renderStatus();
    });
    this.startButton.addEventListener('click', () => onStart(this.getPlayers()));
    this.instructionsButton.addEventListener('click', onInstructions);
    this.renderStatus();
  }

  public setVisible(visible: boolean): void {
    if (!visible && this.panel.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.panel.hidden = !visible;
  }

  public setConnected(connected: boolean): void {
    this.connected = connected;
    if (!connected) this.pending = false;
    this.renderStatus();
  }

  public setPending(pending: boolean): void {
    this.pending = pending;
    this.renderStatus();
  }

  public showError(error: string): void {
    this.pending = false;
    this.error = error;
    this.renderStatus();
  }

  public updateConnections(bots: BotConnection[]): void {
    const options = [
      { value: '', label: 'Select a player' },
      { value: 'human1', label: 'Human 1 (WASD)' },
      { value: 'human2', label: 'Human 2 (arrow keys)' },
      ...bots.map(bot => ({ value: bot.connectionId, label: `${bot.name} (${bot.connectionId})` })),
    ];
    for (const select of this.selects) {
      const previous = select.value;
      select.replaceChildren(...options.map(option => new Option(option.label, option.value)));
      select.value = options.some(option => option.value === previous) ? previous : '';
    }
    this.renderStatus();
  }

  private getPlayers(): [string, string] {
    return [this.selects[0].value, this.selects[1].value];
  }

  private renderStatus(): void {
    const [player1, player2] = this.getPlayers();
    const valid = !!player1 && !!player2 && player1 !== player2;
    const humanOnly = [player1, player2].every(player => player === 'human1' || player === 'human2');
    this.startButton.disabled = this.pending || !valid || (!this.connected && !humanOnly);
    this.status.textContent = this.error || (this.pending ? 'Starting match...' :
      !valid ? 'Select two different players.' :
      this.connected ? 'Server connected.' : 'Server disconnected; local human games are available.');
  }
}
