import type { MenuOption, MenuState, GameMode, LobbyStatus } from '../types';
import { MenuRenderer } from './MenuRenderer';

// Reflection: MenuManager follows SRP by handling menu state and navigation logic.
// It delegates rendering to MenuRenderer and communicates with the main application
// through callbacks, maintaining clean separation of concerns.

export class MenuManager {
  private renderer: MenuRenderer;
  private currentMenu: MenuState = 'main';
  private selectedIndex = 0;
  private onStartGame?: (mode: GameMode) => void;
  private onResumeGame?: () => void;
  private onReturnToMenu?: () => void;
  private onLobbyStart?: () => void;
  private lobbyMode: GameMode = 'player-vs-api';
  private lobbyStatus: LobbyStatus = { player1Connected: false, player2Connected: false };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new MenuRenderer(canvas);
  }

  // Set callback functions
  public setCallbacks(callbacks: {
    onStartGame?: (mode: GameMode) => void;
    onResumeGame?: () => void;
    onReturnToMenu?: () => void;
    onLobbyStart?: () => void;
  }): void {
    this.onStartGame = callbacks.onStartGame;
    this.onResumeGame = callbacks.onResumeGame;
    this.onReturnToMenu = callbacks.onReturnToMenu;
    this.onLobbyStart = callbacks.onLobbyStart;
  }

  // Get main menu options
  private getMainMenuOptions(): MenuOption[] {
    return [
      {
        id: 'player-vs-player',
        label: 'Player vs Player',
        action: () => this.onStartGame?.('player-vs-player')
      },
      {
        id: 'player-vs-api',
        label: 'Player vs API',
        action: () => this.onStartGame?.('player-vs-api')
      },
      {
        id: 'api-vs-api',
        label: 'API vs API',
        action: () => this.onStartGame?.('api-vs-api')
      },
      {
        id: 'instructions',
        label: 'Instructions',
        action: () => this.showInstructions()
      }
    ];
  }

  // Get pause menu options
  private getPauseMenuOptions(): MenuOption[] {
    return [
      {
        id: 'resume',
        label: 'Resume Game',
        action: () => this.onResumeGame?.()
      },
      {
        id: 'main-menu',
        label: 'Quit to Main Menu',
        action: () => this.onReturnToMenu?.()
      }
    ];
  }

  // Navigation methods
  public navigateUp(): void {
    const options = this.getCurrentOptions();
    this.selectedIndex = (this.selectedIndex - 1 + options.length) % options.length;
  }

  public navigateDown(): void {
    const options = this.getCurrentOptions();
    this.selectedIndex = (this.selectedIndex + 1) % options.length;
  }

  public selectOption(): void {
    const options = this.getCurrentOptions();
    if (options[this.selectedIndex]) {
      options[this.selectedIndex].action();
    }
  }

  public setSelectedIndex(index: number): void {
    const options = this.getCurrentOptions();
    if (index >= 0 && index < options.length) {
      this.selectedIndex = index;
    }
  }

  public getSelectedIndex(): number {
    return this.selectedIndex;
  }

  // Menu state management
  public showMainMenu(): void {
    this.currentMenu = 'main';
    this.selectedIndex = 0;
  }

  public showPauseMenu(): void {
    this.currentMenu = 'pause';
    this.selectedIndex = 0;
  }

  public showInstructions(): void {
    this.currentMenu = 'instructions';
    this.selectedIndex = 0;
  }

  public showLobby(mode: GameMode, lobbyStatus: LobbyStatus): void {
    this.currentMenu = 'lobby';
    this.selectedIndex = 0;
    this.lobbyMode = mode;
    this.lobbyStatus = { ...lobbyStatus };
  }

  public updateLobbyStatus(status: LobbyStatus): void {
    this.lobbyStatus = { ...status };
  }

  public returnToMainMenu(): void {
    this.showMainMenu();
  }

  // Get current menu options
  private getCurrentOptions(): MenuOption[] {
    switch (this.currentMenu) {
      case 'main':
        return this.getMainMenuOptions();
      case 'pause':
        return this.getPauseMenuOptions();
      case 'instructions':
      case 'lobby':
        return [];
      default:
        return [];
    }
  }

  // Render current menu
  public render(): void {
    switch (this.currentMenu) {
      case 'main':
        this.renderer.drawMainMenu(this.getMainMenuOptions(), this.selectedIndex);
        break;
      case 'pause':
        this.renderer.drawPauseMenu(this.getPauseMenuOptions(), this.selectedIndex);
        break;
      case 'instructions':
        this.renderer.drawInstructions();
        break;
      case 'lobby':
        this.renderer.drawLobby(this.lobbyMode, this.lobbyStatus, this.canStartLobby());
        break;
    }
  }

  // Check if lobby has all required connections
  private canStartLobby(): boolean {
    if (this.lobbyMode === 'api-vs-api') {
      return this.lobbyStatus.player1Connected && this.lobbyStatus.player2Connected;
    }
    if (this.lobbyMode === 'player-vs-api') {
      return this.lobbyStatus.player2Connected;
    }
    return false;
  }

  // Handle lobby start game button
  public triggerLobbyStart(): void {
    if (this.canStartLobby()) {
      this.onLobbyStart?.();
    }
  }

  // Handle ESC key (context dependent)
  public handleEscape(): void {
    if (this.currentMenu === 'instructions') {
      this.showMainMenu();
    }
    // ESC in pause menu is handled by the main app (resume game)
  }

  // Get current menu state
  public getCurrentMenu(): MenuState {
    return this.currentMenu;
  }
}
