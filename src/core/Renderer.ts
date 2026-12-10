import { GAME_CONFIG } from '../types';
import type { SerializableGameState } from '../types';

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Failed to get 2D rendering context');
    }
    this.ctx = context;
    
    this.ctx.imageSmoothingEnabled = false;
  }

  public clear(): void {
    this.ctx.fillStyle = GAME_CONFIG.COLORS.BACKGROUND;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  public drawField(): void {
    this.drawFieldBackground();
    this.drawFieldBoundaries();
    this.drawCenterLine();
    this.drawGoalPockets();
    this.drawGoalNets();
  }

  public drawGame(state: SerializableGameState): void {
    this.clear();
    this.drawField();
    for (const player of state.players) {
      this.drawCircle(player.x, player.y, GAME_CONFIG.PADDLE_RADIUS,
        player.id === 1 ? GAME_CONFIG.COLORS.PLAYER1_PADDLE : GAME_CONFIG.COLORS.PLAYER2_PADDLE);
    }
    this.drawCircle(state.puck.x, state.puck.y, GAME_CONFIG.PUCK_RADIUS, GAME_CONFIG.COLORS.PUCK);
  }

  private drawCircle(x: number, y: number, radius: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.fill();
  }

  private drawFieldBackground(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    this.ctx.fillStyle = GAME_CONFIG.COLORS.FIELD;
    this.ctx.fillRect(margin, margin, GAME_CONFIG.FIELD_WIDTH, GAME_CONFIG.FIELD_HEIGHT);
  }

  private drawFieldBoundaries(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const fieldWidth = GAME_CONFIG.FIELD_WIDTH;
    const fieldHeight = GAME_CONFIG.FIELD_HEIGHT;

    this.ctx.strokeStyle = GAME_CONFIG.COLORS.BOUNDARIES;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();

    this.ctx.moveTo(margin, margin);
    this.ctx.lineTo(margin + fieldWidth, margin);

    this.ctx.moveTo(margin, margin + fieldHeight);
    this.ctx.lineTo(margin + fieldWidth, margin + fieldHeight);

    this.ctx.moveTo(margin, margin);
    this.ctx.lineTo(margin, margin + GAME_CONFIG.GOAL_OPENING_Y_START - margin);
    this.ctx.moveTo(margin, GAME_CONFIG.GOAL_OPENING_Y_END);
    this.ctx.lineTo(margin, margin + fieldHeight);

    this.ctx.moveTo(margin + fieldWidth, margin);
    this.ctx.lineTo(margin + fieldWidth, margin + GAME_CONFIG.GOAL_OPENING_Y_START - margin);
    this.ctx.moveTo(margin + fieldWidth, GAME_CONFIG.GOAL_OPENING_Y_END);
    this.ctx.lineTo(margin + fieldWidth, margin + fieldHeight);

    this.ctx.stroke();
  }

  private drawCenterLine(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    this.ctx.strokeStyle = GAME_CONFIG.COLORS.CENTER_LINE;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(GAME_CONFIG.CANVAS_WIDTH / 2, margin);
    this.ctx.lineTo(GAME_CONFIG.CANVAS_WIDTH / 2, margin + GAME_CONFIG.FIELD_HEIGHT);
    this.ctx.stroke();
  }

  private drawGoalPockets(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const fieldWidth = GAME_CONFIG.FIELD_WIDTH;
    this.ctx.fillStyle = GAME_CONFIG.COLORS.GOAL_OPENING;
    this.ctx.fillRect(
      margin - GAME_CONFIG.GOAL_POCKET_DEPTH,
      GAME_CONFIG.GOAL_OPENING_Y_START,
      GAME_CONFIG.GOAL_POCKET_DEPTH,
      GAME_CONFIG.GOAL_OPENING_HEIGHT
    );
    this.ctx.fillRect(
      margin + fieldWidth,
      GAME_CONFIG.GOAL_OPENING_Y_START,
      GAME_CONFIG.GOAL_POCKET_DEPTH,
      GAME_CONFIG.GOAL_OPENING_HEIGHT
    );
  }

  private drawGoalNets(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const fieldWidth = GAME_CONFIG.FIELD_WIDTH;

    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 1;
    this.ctx.setLineDash([2, 2]);

    this.drawGoalNet(margin - GAME_CONFIG.GOAL_POCKET_DEPTH, margin);
    this.drawGoalNet(margin + fieldWidth, margin + fieldWidth + GAME_CONFIG.GOAL_POCKET_DEPTH);

    this.ctx.setLineDash([]);
  }

  private drawGoalNet(pocketEdgeX: number, wallX: number): void {
    for (let i = 0; i < 6; i++) {
      const x = pocketEdgeX + (wallX - pocketEdgeX) * (i + 1) / 6;
      this.ctx.beginPath();
      this.ctx.moveTo(x, GAME_CONFIG.GOAL_OPENING_Y_START);
      this.ctx.lineTo(x, GAME_CONFIG.GOAL_OPENING_Y_END);
      this.ctx.stroke();
    }

    for (let i = 0; i < 8; i++) {
      const y = GAME_CONFIG.GOAL_OPENING_Y_START + GAME_CONFIG.GOAL_OPENING_HEIGHT * (i + 1) / 8;
      this.ctx.beginPath();
      this.ctx.moveTo(pocketEdgeX, y);
      this.ctx.lineTo(wallX, y);
      this.ctx.stroke();
    }
  }

  public getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }
}
