import { GAME_CONFIG } from '../types';

// Reflection: Renderer class has single responsibility - drawing the game field
// and UI elements. It doesn't handle game logic or entity management.
// This separation makes it easy to modify rendering without affecting game logic.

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
    
    // Set up canvas for pixelated rendering
    this.ctx.imageSmoothingEnabled = false;
  }

  // Clear canvas with background color
  public clear(): void {
    this.ctx.fillStyle = GAME_CONFIG.COLORS.BACKGROUND;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // Draw the game field background and boundaries
  public drawField(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const fieldWidth = GAME_CONFIG.FIELD_WIDTH;
    const fieldHeight = GAME_CONFIG.FIELD_HEIGHT;

    // Draw field background
    this.ctx.fillStyle = GAME_CONFIG.COLORS.FIELD;
    this.ctx.fillRect(margin, margin, fieldWidth, fieldHeight);

    // Draw field boundaries with goal openings
    this.ctx.strokeStyle = GAME_CONFIG.COLORS.BOUNDARIES;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();

    // Top boundary
    this.ctx.moveTo(margin, margin);
    this.ctx.lineTo(margin + fieldWidth, margin);

    // Bottom boundary  
    this.ctx.moveTo(margin, margin + fieldHeight);
    this.ctx.lineTo(margin + fieldWidth, margin + fieldHeight);

    // Left boundary with goal opening
    this.ctx.moveTo(margin, margin);
    this.ctx.lineTo(margin, margin + GAME_CONFIG.GOAL_OPENING_Y_START - margin);
    this.ctx.moveTo(margin, GAME_CONFIG.GOAL_OPENING_Y_END);
    this.ctx.lineTo(margin, margin + fieldHeight);

    // Right boundary with goal opening
    this.ctx.moveTo(margin + fieldWidth, margin);
    this.ctx.lineTo(margin + fieldWidth, margin + GAME_CONFIG.GOAL_OPENING_Y_START - margin);
    this.ctx.moveTo(margin + fieldWidth, GAME_CONFIG.GOAL_OPENING_Y_END);
    this.ctx.lineTo(margin + fieldWidth, margin + fieldHeight);

    this.ctx.stroke();

    // Draw center line
    this.ctx.strokeStyle = GAME_CONFIG.COLORS.CENTER_LINE;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(GAME_CONFIG.CANVAS_WIDTH / 2, margin);
    this.ctx.lineTo(GAME_CONFIG.CANVAS_WIDTH / 2, margin + fieldHeight);
    this.ctx.stroke();

    // Draw goal pockets (black areas behind openings)
    this.ctx.fillStyle = GAME_CONFIG.COLORS.GOAL_OPENING;
    
    // Left goal pocket
    this.ctx.fillRect(
      margin - GAME_CONFIG.GOAL_POCKET_DEPTH, 
      GAME_CONFIG.GOAL_OPENING_Y_START,
      GAME_CONFIG.GOAL_POCKET_DEPTH,
      GAME_CONFIG.GOAL_OPENING_HEIGHT
    );

    // Right goal pocket
    this.ctx.fillRect(
      margin + fieldWidth,
      GAME_CONFIG.GOAL_OPENING_Y_START, 
      GAME_CONFIG.GOAL_POCKET_DEPTH,
      GAME_CONFIG.GOAL_OPENING_HEIGHT
    );

    // Draw goal nets (white lines across goal openings)
    this.drawGoalNets();
  }

  // Draw white "net" lines across goal openings for better visualization
  private drawGoalNets(): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const fieldWidth = GAME_CONFIG.FIELD_WIDTH;
    
    this.ctx.strokeStyle = '#FFFFFF'; // White color
    this.ctx.lineWidth = 1;
    this.ctx.setLineDash([2, 2]); // Dashed line pattern for net effect
    
    // Left goal net (vertical lines)
    for (let i = 0; i < 6; i++) {
      const x = margin - (GAME_CONFIG.GOAL_POCKET_DEPTH * (i + 1) / 6);
      this.ctx.beginPath();
      this.ctx.moveTo(x, GAME_CONFIG.GOAL_OPENING_Y_START);
      this.ctx.lineTo(x, GAME_CONFIG.GOAL_OPENING_Y_END);
      this.ctx.stroke();
    }
    
    // Left goal net (horizontal lines)
    for (let i = 0; i < 8; i++) {
      const y = GAME_CONFIG.GOAL_OPENING_Y_START + (GAME_CONFIG.GOAL_OPENING_HEIGHT * (i + 1) / 8);
      this.ctx.beginPath();
      this.ctx.moveTo(margin - GAME_CONFIG.GOAL_POCKET_DEPTH, y);
      this.ctx.lineTo(margin, y);
      this.ctx.stroke();
    }
    
    // Right goal net (vertical lines)
    for (let i = 0; i < 6; i++) {
      const x = margin + fieldWidth + (GAME_CONFIG.GOAL_POCKET_DEPTH * (i + 1) / 6);
      this.ctx.beginPath();
      this.ctx.moveTo(x, GAME_CONFIG.GOAL_OPENING_Y_START);
      this.ctx.lineTo(x, GAME_CONFIG.GOAL_OPENING_Y_END);
      this.ctx.stroke();
    }
    
    // Right goal net (horizontal lines)
    for (let i = 0; i < 8; i++) {
      const y = GAME_CONFIG.GOAL_OPENING_Y_START + (GAME_CONFIG.GOAL_OPENING_HEIGHT * (i + 1) / 8);
      this.ctx.beginPath();
      this.ctx.moveTo(margin + fieldWidth, y);
      this.ctx.lineTo(margin + fieldWidth + GAME_CONFIG.GOAL_POCKET_DEPTH, y);
      this.ctx.stroke();
    }
    
    // Reset line dash pattern
    this.ctx.setLineDash([]);
  }

  // Get the rendering context for entities to draw themselves
  public getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }
}
