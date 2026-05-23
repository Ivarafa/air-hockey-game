import type { Vector2D } from '../types';
import { GAME_CONFIG } from '../types';
import type { Entity } from '../entities/Entity';

// Reflection: CollisionSystem follows SRP by handling only collision detection
// and response. It's separate from game logic and entity management.
// This makes it easy to test and modify collision behavior independently.

export interface CollisionResult {
  hasCollision: boolean;
  normal?: Vector2D;
  penetration?: number;
}

export class CollisionSystem {
  
  // Check circle-to-circle collision (paddle-puck, paddle-paddle)
  public checkCircleCollision(entity1: Entity, entity2: Entity): CollisionResult {
    const dx = entity2.position.x - entity1.position.x;
    const dy = entity2.position.y - entity1.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const minDistance = entity1.radius + entity2.radius;

    if (distance < minDistance && distance > 0) {
      // Calculate collision normal (from entity1 to entity2)
      const normal: Vector2D = {
        x: dx / distance,
        y: dy / distance
      };

      return {
        hasCollision: true,
        normal,
        penetration: minDistance - distance
      };
    }

    return { hasCollision: false };
  }

  // Check circle-to-wall collision for field boundaries
  public checkWallCollision(entity: Entity): CollisionResult {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const fieldWidth = GAME_CONFIG.FIELD_WIDTH;
    const fieldHeight = GAME_CONFIG.FIELD_HEIGHT;
    
    const pos = entity.position;
    const radius = entity.radius;

    // Check left wall (but not in goal opening area)
    if (pos.x - radius <= margin) {
      // Check if we're in the goal opening
      if (pos.y >= GAME_CONFIG.GOAL_OPENING_Y_START && pos.y <= GAME_CONFIG.GOAL_OPENING_Y_END) {
        // We're in the goal opening, no collision with left wall
        return { hasCollision: false };
      }
      return {
        hasCollision: true,
        normal: { x: 1, y: 0 },
        penetration: margin - (pos.x - radius)
      };
    }

    // Check right wall (but not in goal opening area)
    if (pos.x + radius >= margin + fieldWidth) {
      // Check if we're in the goal opening
      if (pos.y >= GAME_CONFIG.GOAL_OPENING_Y_START && pos.y <= GAME_CONFIG.GOAL_OPENING_Y_END) {
        // We're in the goal opening, no collision with right wall
        return { hasCollision: false };
      }
      return {
        hasCollision: true,
        normal: { x: -1, y: 0 },
        penetration: (pos.x + radius) - (margin + fieldWidth)
      };
    }

    // Check top wall
    if (pos.y - radius <= margin) {
      return {
        hasCollision: true,
        normal: { x: 0, y: 1 },
        penetration: margin - (pos.y - radius)
      };
    }

    // Check bottom wall
    if (pos.y + radius >= margin + fieldHeight) {
      return {
        hasCollision: true,
        normal: { x: 0, y: -1 },
        penetration: (pos.y + radius) - (margin + fieldHeight)
      };
    }

    return { hasCollision: false };
  }

  // Check goal pocket collision (for goal detection)
  public checkGoalPocketCollision(entity: Entity): { goalScored: boolean; scoringPlayer: number } {
    const pos = entity.position;
    const margin = GAME_CONFIG.FIELD_MARGIN;

    // Check left goal (Player 2 scores)
    if (pos.x <= margin && 
        pos.y >= GAME_CONFIG.GOAL_OPENING_Y_START && 
        pos.y <= GAME_CONFIG.GOAL_OPENING_Y_END) {
      return { goalScored: true, scoringPlayer: 2 };
    }

    // Check right goal (Player 1 scores)
    if (pos.x >= margin + GAME_CONFIG.FIELD_WIDTH && 
        pos.y >= GAME_CONFIG.GOAL_OPENING_Y_START && 
        pos.y <= GAME_CONFIG.GOAL_OPENING_Y_END) {
      return { goalScored: true, scoringPlayer: 1 };
    }

    return { goalScored: false, scoringPlayer: 0 };
  }

  // Resolve collision by separating entities and applying physics response
  public resolveCollision(entity1: Entity, entity2: Entity, collision: CollisionResult): void {
    if (!collision.hasCollision || !collision.normal || collision.penetration === undefined) {
      return;
    }

    // Separate entities
    const separation = collision.penetration / 2;
    entity1.position.x -= collision.normal.x * separation;
    entity1.position.y -= collision.normal.y * separation;
    entity2.position.x += collision.normal.x * separation;
    entity2.position.y += collision.normal.y * separation;

    // Calculate relative velocity
    const relativeVelocity: Vector2D = {
      x: entity2.velocity.x - entity1.velocity.x,
      y: entity2.velocity.y - entity1.velocity.y
    };

    // Calculate relative velocity along collision normal
    const velocityAlongNormal = relativeVelocity.x * collision.normal.x + relativeVelocity.y * collision.normal.y;

    // Don't resolve if velocities are separating
    if (velocityAlongNormal > 0) return;

    // Apply collision response with energy transfer
    const restitution = 0.85; // Energy transfer coefficient
    const impulse = -(1 + restitution) * velocityAlongNormal / 2; // Assume equal mass

    entity1.velocity.x -= impulse * collision.normal.x;
    entity1.velocity.y -= impulse * collision.normal.y;
    entity2.velocity.x += impulse * collision.normal.x;
    entity2.velocity.y += impulse * collision.normal.y;
  }

  // Resolve puck-paddle collision (same physics as paddle-paddle, but paddle doesn't change)
  public resolvePuckPaddleCollision(puck: Entity, paddle: Entity, collision: CollisionResult): void {
    if (!collision.hasCollision || !collision.normal || collision.penetration === undefined) {
      return;
    }

    // Separate entities - only move puck away from paddle (paddle has infinite mass)
    const separation = collision.penetration;
    puck.position.x -= collision.normal.x * separation;
    puck.position.y -= collision.normal.y * separation;

    // Calculate relative velocity (same as paddle-paddle collision)
    const relativeVelocity: Vector2D = {
      x: paddle.velocity.x - puck.velocity.x,
      y: paddle.velocity.y - puck.velocity.y
    };

    // Calculate relative velocity along collision normal
    const velocityAlongNormal = relativeVelocity.x * collision.normal.x + relativeVelocity.y * collision.normal.y;

    // Don't resolve if velocities are separating
    if (velocityAlongNormal > 0) return;

    // Apply collision response with energy transfer (same physics as paddle-paddle)
    const restitution = 0.85; // Energy transfer coefficient
    const impulse = -(1 + restitution) * velocityAlongNormal / 2; // Assume equal mass for calculation

    // Apply impulse only to puck (paddle has infinite mass)
    puck.velocity.x -= impulse * collision.normal.x;
    puck.velocity.y -= impulse * collision.normal.y;
    // Paddle velocity remains unchanged

    // Add paddle momentum transfer (30% as per requirements)
    puck.velocity.x += paddle.velocity.x * 0.3;
    puck.velocity.y += paddle.velocity.y * 0.3;
  }

  // Resolve wall collision
  public resolveWallCollision(entity: Entity, collision: CollisionResult): void {
    if (!collision.hasCollision || !collision.normal || collision.penetration === undefined) {
      return;
    }

    entity.position.x += collision.normal.x * collision.penetration;
    entity.position.y += collision.normal.y * collision.penetration;

    const velocityAlongNormal = entity.velocity.x * collision.normal.x + entity.velocity.y * collision.normal.y;
    entity.velocity.x -= 2 * velocityAlongNormal * collision.normal.x;
    entity.velocity.y -= 2 * velocityAlongNormal * collision.normal.y;

    const restitution = 0.95;
    entity.velocity.x *= restitution;
    entity.velocity.y *= restitution;
  }

  // Resolve all wall collisions in a single pass, handling corners correctly.
  // Checks x-axis and y-axis independently so neither axis is resolved twice.
  public resolveAllWallCollisions(entity: Entity): void {
    const margin = GAME_CONFIG.FIELD_MARGIN;
    const r = entity.radius;
    const restitution = 0.95;
    const inGoalOpening =
      entity.position.y >= GAME_CONFIG.GOAL_OPENING_Y_START &&
      entity.position.y <= GAME_CONFIG.GOAL_OPENING_Y_END;

    // X-axis walls (skip if the entity is in a goal opening)
    if (!inGoalOpening) {
      if (entity.position.x - r < margin) {
        entity.position.x = margin + r;
        if (entity.velocity.x < 0) entity.velocity.x = -entity.velocity.x * restitution;
      } else if (entity.position.x + r > margin + GAME_CONFIG.FIELD_WIDTH) {
        entity.position.x = margin + GAME_CONFIG.FIELD_WIDTH - r;
        if (entity.velocity.x > 0) entity.velocity.x = -entity.velocity.x * restitution;
      }
    }

    // Y-axis walls (always applied)
    if (entity.position.y - r < margin) {
      entity.position.y = margin + r;
      if (entity.velocity.y < 0) entity.velocity.y = -entity.velocity.y * restitution;
    } else if (entity.position.y + r > margin + GAME_CONFIG.FIELD_HEIGHT) {
      entity.position.y = margin + GAME_CONFIG.FIELD_HEIGHT - r;
      if (entity.velocity.y > 0) entity.velocity.y = -entity.velocity.y * restitution;
    }
  }
}
