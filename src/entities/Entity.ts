import type { Vector2D } from '../types';

// Reflection: I'm creating a base Entity class to follow DRY principles
// for common properties like position and velocity. This follows the 
// Single Responsibility Principle - each entity focuses on its specific behavior
// while sharing common physics properties.

export abstract class Entity {
  public position: Vector2D;
  public velocity: Vector2D;
  public radius: number;

  constructor(x: number, y: number, radius: number) {
    this.position = { x, y };
    this.velocity = { x: 0, y: 0 };
    this.radius = radius;
  }

  // Apply velocity to position (basic physics integration)
  protected updatePosition(deltaTime: number): void {
    this.position.x += this.velocity.x * deltaTime;
    this.position.y += this.velocity.y * deltaTime;
  }

  // Apply friction to velocity
  protected applyFriction(frictionCoefficient: number, deltaTime: number): void {
    const frictionFactor = Math.pow(frictionCoefficient, deltaTime);
    this.velocity.x *= frictionFactor;
    this.velocity.y *= frictionFactor;
  }

  // Clamp velocity to maximum speed
  protected clampVelocity(maxSpeed: number): void {
    const speed = Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      this.velocity.x *= scale;
      this.velocity.y *= scale;
    }
  }

  // Get current speed magnitude
  public getSpeed(): number {
    return Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);
  }

  // Check if entity is approximately at rest
  public isAtRest(threshold: number = 1): boolean {
    return this.getSpeed() < threshold;
  }

  // Abstract method for entity-specific updates
  public abstract update(deltaTime: number): void;

  // Abstract method for entity-specific rendering
  public abstract render(ctx: CanvasRenderingContext2D): void;
}
