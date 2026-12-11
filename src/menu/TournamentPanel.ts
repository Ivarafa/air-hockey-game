import type { Tournament } from '../types';

export class TournamentPanel {
  private readonly panel = document.querySelector<HTMLElement>('#tournament-panel')!;
  private readonly login = document.querySelector<HTMLElement>('#organizer-login')!;
  private readonly controls = document.querySelector<HTMLElement>('#organizer-controls')!;
  private readonly status = document.querySelector<HTMLElement>('#tournament-status')!;
  private readonly select = document.querySelector<HTMLSelectElement>('#tournament-select')!;
  private readonly current = document.querySelector<HTMLElement>('#tournament-current')!;
  private readonly standings = document.querySelector<HTMLOListElement>('#tournament-standings')!;
  private readonly results = document.querySelector<HTMLUListElement>('#tournament-results')!;

  constructor(
    onLogin: (password: string) => void,
    onCreate: (name: string) => void,
    onSelect: (id: string) => void,
  ) {
    document.querySelector<HTMLButtonElement>('#organizer-open')!.addEventListener('click', () => { this.panel.hidden = false; });
    document.querySelector<HTMLButtonElement>('#organizer-close')!.addEventListener('click', () => { this.panel.hidden = true; });
    document.querySelector<HTMLButtonElement>('#organizer-login-button')!.addEventListener('click', () => {
      const input = document.querySelector<HTMLInputElement>('#organizer-password')!;
      onLogin(input.value);
      input.value = '';
    });
    document.querySelector<HTMLButtonElement>('#tournament-create')!.addEventListener('click', () => {
      const input = document.querySelector<HTMLInputElement>('#tournament-name')!;
      onCreate(input.value);
    });
    document.querySelector<HTMLButtonElement>('#tournament-use')!.addEventListener('click', () => onSelect(this.select.value));
  }

  public setAuthenticated(authenticated: boolean): void {
    this.login.hidden = authenticated;
    this.controls.hidden = !authenticated;
    if (!authenticated) this.panel.hidden = true;
    this.status.textContent = '';
  }

  public showError(message: string): void {
    this.status.textContent = message;
  }

  public update(tournaments: Tournament[], selectedId: string | null): void {
    const previous = this.select.value;
    this.select.replaceChildren(...tournaments.map(tournament => new Option(tournament.name, tournament.id)));
    this.select.value = selectedId ?? (tournaments.some(t => t.id === previous) ? previous : '');
    const selected = tournaments.find(t => t.id === selectedId);
    this.current.textContent = selected ? `Active tournament: ${selected.name}` : 'No tournament selected; matches are not recorded.';
    this.status.textContent = '';
    const totals = new Map<string, { name: string; wins: number; losses: number }>();
    for (const result of selected?.results ?? []) {
      result.players.forEach((name, index) => {
        const key = name.toLowerCase();
        const total = totals.get(key) ?? { name, wins: 0, losses: 0 };
        if (result.score[index] > result.score[1 - index]) total.wins++;
        else total.losses++;
        totals.set(key, total);
      });
    }
    this.standings.replaceChildren(...[...totals.values()]
      .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name))
      .map(total => {
        const item = document.createElement('li');
        item.textContent = `${total.name}: ${total.wins} points (${total.wins} wins, ${total.losses} losses)`;
        return item;
      }));
    this.results.replaceChildren(...(selected?.results ?? []).slice().reverse().map(result => {
      const item = document.createElement('li');
      item.textContent = `${result.players[0]} ${result.score[0]} - ${result.score[1]} ${result.players[1]}`;
      return item;
    }));
  }
}
