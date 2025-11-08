import type { Vector2D, GameAction, Bounds } from '../types';
import { GAME_CONFIG } from '../types';
import { Entity } from './Entity';

// Reflection: Player class extends Entity and focuses solely on paddle behavior.
// It handles action-based movement with normalized vector physics as specified
// in requirements. The boundary enforcement is separate to follow SRP.

export class Player extends Entity {
  public readonly id: number;
  public readonly color: string;
  public readonly bounds: Bounds;
  private activeActions: Set<GameAction> = new Set();

  constructor(id: number, x: number, y: number, bounds: Bounds) {
    super(x, y, GAME_CONFIG.PADDLE_RADIUS);
    this.id = id;
    this.color = id === 1 ? GAME_CONFIG.COLORS.PLAYER1_PADDLE : GAME_CONFIG.COLORS.PLAYER2_PADDLE;
    this.bounds = bounds;
  }

  // Set active actions (replaces entire action set as per API spec)
  public setActions(actions: GameAction[]): void {
    this.activeActions.clear();
    actions.forEach(action => this.activeActions.add(action));
  }

  // Add single action (for keyboard input)
  public addAction(action: GameAction): void {
    this.activeActions.add(action);
  }

  // Remove single action (for keyboard input)
  public removeAction(action: GameAction): void {
    this.activeActions.delete(action);
  }

  // Get current active actions
  public getActiveActions(): GameAction[] {
    return Array.from(this.activeActions);
  }

  // Calculate normalized acceleration vector from active actions
  private calculateAcceleration(): Vector2D {
    let acceleration: Vector2D = { x: 0, y: 0 };

    // Sum all action vectors
    this.activeActions.forEach(action => {
      switch (action) {
        case 'left':
          acceleration.x -= 1;
          break;
        case 'right':
          acceleration.x += 1;
          break;
        case 'up':
          acceleration.y -= 1;
          break;
        case 'down':
          acceleration.y += 1;
          break;
      }
    });

    // Normalize vector if non-zero, then apply base acceleration magnitude
    const magnitude = Math.sqrt(acceleration.x ** 2 + acceleration.y ** 2);
    if (magnitude > 0) {
      acceleration.x = (acceleration.x / magnitude) * GAME_CONFIG.BASE_ACCELERATION;
      acceleration.y = (acceleration.y / magnitude) * GAME_CONFIG.BASE_ACCELERATION;
    }

    return acceleration;
  }

  // Enforce boundary constraints
  private enforceBounds(): void {
    // Clamp position to bounds
    this.position.x = Math.max(this.bounds.minX, Math.min(this.bounds.maxX, this.position.x));
    this.position.y = Math.max(this.bounds.minY, Math.min(this.bounds.maxY, this.position.y));

    // Stop velocity if hitting bounds
    if (this.position.x <= this.bounds.minX || this.position.x >= this.bounds.maxX) {
      this.velocity.x = 0;
    }
    if (this.position.y <= this.bounds.minY || this.position.y >= this.bounds.maxY) {
      this.velocity.y = 0;
    }
  }

  public update(deltaTime: number): void {
    // Apply acceleration from active actions
    const acceleration = this.calculateAcceleration();
    this.velocity.x += acceleration.x * deltaTime;
    this.velocity.y += acceleration.y * deltaTime;

    // Apply friction when no actions are active
    if (this.activeActions.size === 0) {
      this.applyFriction(GAME_CONFIG.FRICTION_COEFFICIENT, deltaTime);
    }

    // Clamp velocity to maximum speed
    this.clampVelocity(GAME_CONFIG.PADDLE_MAX_SPEED);

    // Update position
    this.updatePosition(deltaTime);

    // Enforce boundary constraints
    this.enforceBounds();
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
