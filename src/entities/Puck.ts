import { GAME_CONFIG } from '../types.ts';
import { Entity } from './Entity.ts';

export class Puck extends Entity {
  private speedMultiplier = 1;

  constructor(x: number, y: number) {
    super(x, y, GAME_CONFIG.PUCK_RADIUS);
  }

  public getSpeedMultiplier(): number {
    return this.speedMultiplier;
  }

  public getMaxSpeed(): number {
    return GAME_CONFIG.PUCK_MAX_SPEED * this.speedMultiplier;
  }

  public setSpeedMultiplier(multiplier: number): void {
    this.speedMultiplier = multiplier;
  }

  public update(deltaTime: number): void {
    // Always apply friction to puck
    this.applyFriction(GAME_CONFIG.FRICTION_COEFFICIENT, deltaTime);

    // Stop puck if below minimum speed threshold
    if (this.getSpeed() < GAME_CONFIG.PUCK_MIN_SPEED) {
      this.velocity.x = 0;
      this.velocity.y = 0;
    }

    this.clampVelocity(this.getMaxSpeed());

    // Update position
    this.updatePosition(deltaTime);
  }

  // Reset puck position and velocity (used after goals)
  public reset(x: number, y: number): void {
    this.position.x = x;
    this.position.y = y;
    this.velocity.x = 0;
    this.velocity.y = 0;
  }
}
