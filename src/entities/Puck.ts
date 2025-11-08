import { GAME_CONFIG } from '../types';
import { Entity } from './Entity';

// Reflection: Puck class is simple and focused on puck-specific physics.
// It handles minimum speed thresholds and puck-specific rendering.
// Collision response is handled by a separate collision system to follow SRP.

export class Puck extends Entity {
  constructor(x: number, y: number) {
    super(x, y, GAME_CONFIG.PUCK_RADIUS);
  }

  public update(deltaTime: number): void {
    // Always apply friction to puck
    this.applyFriction(GAME_CONFIG.FRICTION_COEFFICIENT, deltaTime);

    // Stop puck if below minimum speed threshold
    if (this.getSpeed() < GAME_CONFIG.PUCK_MIN_SPEED) {
      this.velocity.x = 0;
      this.velocity.y = 0;
    }

    // Clamp velocity to maximum speed
    this.clampVelocity(GAME_CONFIG.PUCK_MAX_SPEED);

    // Update position
    this.updatePosition(deltaTime);
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = GAME_CONFIG.COLORS.PUCK;
    ctx.beginPath();
    ctx.arc(this.position.x, this.position.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Reset puck position and velocity (used after goals)
  public reset(x: number, y: number): void {
    this.position.x = x;
    this.position.y = y;
    this.velocity.x = 0;
    this.velocity.y = 0;
  }
}
