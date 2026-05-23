import type { MenuOption, GameMode, LobbyStatus } from '../types';
import { GAME_CONFIG } from '../types';

// Reflection: MenuRenderer follows SRP by handling only menu rendering.
// It's separate from menu logic and game rendering, making it easy to
// modify menu appearance without affecting other systems.

export class MenuRenderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D rendering context');
    }
    this.ctx = context;
  }

  // Draw main menu
  public drawMainMenu(options: MenuOption[], selectedIndex: number): void {
    this.clearCanvas();
    
    // Draw title
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 48px "Courier New", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('AIR HOCKEY', this.canvas.width / 2, 150);

    // Draw menu options
    this.ctx.font = '24px "Courier New", monospace';
    const startY = 250;
    const spacing = 50;

    options.forEach((option, index) => {
      const y = startY + (index * spacing);
      
      // Highlight selected option
      if (index === selectedIndex) {
        // Draw selection background
        this.ctx.fillStyle = '#FFFFFF';
        this.ctx.fillRect(this.canvas.width / 2 - 200, y - 30, 400, 40);
        
        // Draw selected text in black
        this.ctx.fillStyle = '#000000';
      } else {
        // Draw normal text in white
        this.ctx.fillStyle = '#FFFFFF';
      }
      
      this.ctx.fillText(option.label, this.canvas.width / 2, y);
    });
  }

  // Draw pause menu overlay
  public drawPauseMenu(options: MenuOption[], selectedIndex: number): void {
    // Draw semi-transparent overlay
    this.ctx.fillStyle = 'rgba(128, 128, 128, 0.8)';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw pause menu box using constants
    const boxWidth = GAME_CONFIG.MENU.PAUSE_MENU_WIDTH;
    const boxHeight = GAME_CONFIG.MENU.PAUSE_MENU_HEIGHT;
    const boxX = (this.canvas.width - boxWidth) / 2;
    const boxY = (this.canvas.height - boxHeight) / 2;

    // Draw menu background
    this.ctx.fillStyle = '#000000';
    this.ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);

    // Draw title
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 32px "Courier New", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('PAUSED', this.canvas.width / 2, boxY + 60);

    // Draw menu options
    this.ctx.font = '20px "Courier New", monospace';
    const startY = boxY + GAME_CONFIG.MENU.PAUSE_MENU_START_Y_OFFSET;
    const spacing = GAME_CONFIG.MENU.PAUSE_MENU_OPTION_HEIGHT;

    options.forEach((option, index) => {
      const y = startY + (index * spacing);
      
      // Highlight selected option
      if (index === selectedIndex) {
        // Draw selection background
        this.ctx.fillStyle = '#FFFFFF';
        this.ctx.fillRect(boxX + 20, y - 25, boxWidth - 40, 30);
        
        // Draw selected text in black
        this.ctx.fillStyle = '#000000';
      } else {
        // Draw normal text in white
        this.ctx.fillStyle = '#FFFFFF';
      }
      
      this.ctx.fillText(option.label, this.canvas.width / 2, y);
    });
  }

  // Draw instructions menu
  public drawInstructions(): void {
    this.clearCanvas();
    
    // Draw title
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 32px "Courier New", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('INSTRUCTIONS', this.canvas.width / 2, 80);

    // Draw instructions text
    this.ctx.font = '18px "Courier New", monospace';
    this.ctx.textAlign = 'left';
    
    const instructions = [
      'PLAYER 1 CONTROLS:',
      '  W, A, S, D - Move paddle',
      '',
      'PLAYER 2 CONTROLS:',
      '  Arrow Keys - Move paddle',
      '',
      'GAME CONTROLS:',
      '  ESC - Pause/Resume game',
      '',
      'OBJECTIVE:',
      '  Score 7 goals to win',
      '  Hit puck into opponent\'s goal',
      '',
      'Press ESC to return to main menu'
    ];

    instructions.forEach((line, index) => {
      const y = 150 + (index * 25);
      this.ctx.fillText(line, 50, y);
    });
  }

  private clearCanvas(): void {
    this.ctx.fillStyle = GAME_CONFIG.COLORS.BACKGROUND;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // Draw lobby / connection waiting screen for API modes
  public drawLobby(mode: GameMode, status: LobbyStatus, canStart: boolean): void {
    this.clearCanvas();

    this.ctx.textAlign = 'center';
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 36px "Courier New", monospace';
    this.ctx.fillText('WAITING FOR CONNECTIONS', this.canvas.width / 2, 130);

    const subtitle = mode === 'api-vs-api' ? 'API vs API' : 'Player vs API';
    this.ctx.font = '20px "Courier New", monospace';
    this.ctx.fillStyle = '#AAAAAA';
    this.ctx.fillText(subtitle, this.canvas.width / 2, 170);

    // Player 1 status
    const p1Label = mode === 'player-vs-api' ? 'Player 1 (Human): READY' : `Player 1: ${status.player1Connected ? 'CONNECTED' : 'Waiting...'}`;
    this.ctx.font = '22px "Courier New", monospace';
    this.ctx.fillStyle = (mode === 'player-vs-api' || status.player1Connected) ? '#00FF00' : '#FFFF00';
    this.ctx.fillText(p1Label, this.canvas.width / 2, 240);

    // Player 2 status
    const p2Label = `Player 2 (API): ${status.player2Connected ? 'CONNECTED' : 'Waiting...'}`;
    this.ctx.fillStyle = status.player2Connected ? '#00FF00' : '#FFFF00';
    this.ctx.fillText(p2Label, this.canvas.width / 2, 285);

    // Server address hint
    this.ctx.font = '16px "Courier New", monospace';
    this.ctx.fillStyle = '#666666';
    this.ctx.fillText('AI must connect to ws://localhost:8080', this.canvas.width / 2, 350);

    // Start Game button
    if (canStart) {
      const btnHalfW = GAME_CONFIG.MENU.LOBBY_START_BTN_WIDTH / 2;
      const btnY = GAME_CONFIG.MENU.LOBBY_START_BTN_Y;
      const btnH = GAME_CONFIG.MENU.LOBBY_START_BTN_HEIGHT;
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.fillRect(this.canvas.width / 2 - btnHalfW, btnY, GAME_CONFIG.MENU.LOBBY_START_BTN_WIDTH, btnH);
      this.ctx.fillStyle = '#000000';
      this.ctx.font = 'bold 22px "Courier New", monospace';
      const btnTextY = GAME_CONFIG.MENU.LOBBY_START_BTN_Y + GAME_CONFIG.MENU.LOBBY_START_BTN_HEIGHT - 11;
      this.ctx.fillText('START GAME', this.canvas.width / 2, btnTextY);
    }

    // Back option
    this.ctx.font = '16px "Courier New", monospace';
    this.ctx.fillStyle = '#888888';
    this.ctx.fillText('Press ESC to return to main menu', this.canvas.width / 2, 490);
  }
}
