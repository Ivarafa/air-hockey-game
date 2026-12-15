import type { Vector2D } from '../types.ts';
import { GAME_CONFIG } from '../types.ts';
import type { Entity } from '../entities/Entity.ts';
import type { Player } from '../entities/Player.ts';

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

    if (distance < minDistance) {
      // Calculate collision normal (from entity1 to entity2)
      const normal: Vector2D = {
        x: distance > 0 ? dx / distance : 1,
        y: distance > 0 ? dy / distance : 0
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
    const inGoalOpening =
      pos.y >= GAME_CONFIG.GOAL_OPENING_Y_START &&
      pos.y <= GAME_CONFIG.GOAL_OPENING_Y_END;

    // Check left wall (but not in goal opening area)
    if (pos.x - radius <= margin && !inGoalOpening) {
      return {
        hasCollision: true,
        normal: { x: 1, y: 0 },
        penetration: margin - (pos.x - radius)
      };
    }

    // Check right wall (but not in goal opening area)
    if (pos.x + radius >= margin + fieldWidth && !inGoalOpening) {
      return {
        hasCollision: true,
        normal: { x: -1, y: 0 },
        penetration: (pos.x + radius) - (margin + fieldWidth)
      };
    }

    const postCollision = this.checkGoalPostCollision(entity);
    if (postCollision.hasCollision) {
      return postCollision;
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

  // Equal-mass bounce, then separate while keeping both paddles inside their bounds.
  public resolvePaddleCollision(paddle1: Player, paddle2: Player): void {
    const collision = this.checkCircleCollision(paddle1, paddle2);
    if (!collision.hasCollision || !collision.normal) return;

    const normal = collision.normal;
    const velocityAlongNormal =
      (paddle2.velocity.x - paddle1.velocity.x) * normal.x +
      (paddle2.velocity.y - paddle1.velocity.y) * normal.y;
    if (velocityAlongNormal < 0) {
      const restitution = 0.7;
      const impulse = -(1 + restitution) * velocityAlongNormal / 2;
      paddle1.velocity.x -= impulse * normal.x;
      paddle1.velocity.y -= impulse * normal.y;
      paddle2.velocity.x += impulse * normal.x;
      paddle2.velocity.y += impulse * normal.y;
    }

    // Split the overlap evenly; whatever a paddle can't take because of its
    // bounds is handed to the other paddle on the next pass.
    let mover = paddle1;
    let share = 0.5;
    for (let pass = 0; pass < 4; pass++) {
      const overlap = this.checkCircleCollision(paddle1, paddle2);
      if (!overlap.hasCollision || !overlap.normal || overlap.penetration === undefined) return;
      const direction = mover === paddle1 ? -1 : 1;
      mover.position.x += direction * overlap.normal.x * overlap.penetration * share;
      mover.position.y += direction * overlap.normal.y * overlap.penetration * share;
      mover.clampToBounds();
      mover = mover === paddle1 ? paddle2 : paddle1;
      share = 1;
    }
  }

  // Resolve puck-paddle collision without changing the paddle.
  public resolvePuckPaddleCollision(puck: Entity, paddle: Entity, collision: CollisionResult): void {
    if (!collision.hasCollision || !collision.normal || collision.penetration === undefined) {
      return;
    }

    // Separate entities - only move puck away from paddle (paddle has infinite mass)
    const separation = collision.penetration;
    puck.position.x -= collision.normal.x * separation;
    puck.position.y -= collision.normal.y * separation;

    // Calculate relative velocity
    const relativeVelocity: Vector2D = {
      x: paddle.velocity.x - puck.velocity.x,
      y: paddle.velocity.y - puck.velocity.y
    };

    // Calculate relative velocity along collision normal
    const velocityAlongNormal = relativeVelocity.x * collision.normal.x + relativeVelocity.y * collision.normal.y;

    // Don't resolve if velocities are separating
    if (velocityAlongNormal > 0) return;

    // Apply collision response with energy transfer
    const restitution = 0.85; // Energy transfer coefficient
    const impulse = -(1 + restitution) * velocityAlongNormal;

    // Apply impulse only to puck (paddle has infinite mass)
    puck.velocity.x -= impulse * collision.normal.x;
    puck.velocity.y -= impulse * collision.normal.y;
    // Paddle velocity remains unchanged

    puck.velocity.x += paddle.velocity.x * GAME_CONFIG.PADDLE_VELOCITY_TRANSFER;
    puck.velocity.y += paddle.velocity.y * GAME_CONFIG.PADDLE_VELOCITY_TRANSFER;
  }

  // Reflection: the speed multiplier is a physics parameter of the contact response,
  // so it lives here rather than letting Game re-implement the clamp afterwards.
  public resolvePuckContacts(puck: Entity, paddle1: Entity, paddle2: Entity, speedMultiplier = 1): void {
    const x = puck.position.x;
    const y = puck.position.y;
    const collision1 = this.checkCircleCollision(puck, paddle1);
    const collision2 = this.checkCircleCollision(puck, paddle2);

    this.resolvePuckPaddleCollision(puck, paddle1, collision1);
    puck.position.x = x;
    puck.position.y = y;
    this.resolvePuckPaddleCollision(puck, paddle2, collision2);
    puck.position.x = x;
    puck.position.y = y;

    if (collision1.hasCollision || collision2.hasCollision) {
      this.separatePuckFromContacts(puck, paddle1, paddle2);
      puck.velocity.x *= speedMultiplier;
      puck.velocity.y *= speedMultiplier;
    }

    const maxSpeed = GAME_CONFIG.PUCK_MAX_SPEED * speedMultiplier;
    const speed = puck.getSpeed();
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      puck.velocity.x *= scale;
      puck.velocity.y *= scale;
    }
  }

  private separatePuckFromContacts(puck: Entity, paddle1: Entity, paddle2: Entity): void {
    const left = GAME_CONFIG.FIELD_MARGIN + puck.radius;
    const right = GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - puck.radius;
    const top = GAME_CONFIG.FIELD_MARGIN + puck.radius;
    const bottom = GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - puck.radius;
    const clearance = 1e-7;
    const circles = [paddle1, paddle2];
    const candidates: Vector2D[] = [];

    // The nearest free point lies on a contact boundary or an intersection of boundaries.
    // Testing both circles together avoids alternating corrections in an impossible gap.
    for (const paddle of circles) {
      const radius = paddle.radius + puck.radius + clearance;
      const dx = puck.position.x - paddle.position.x;
      const dy = puck.position.y - paddle.position.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0) {
        candidates.push({
          x: paddle.position.x + dx / distance * radius,
          y: paddle.position.y + dy / distance * radius,
        });
      } else {
        candidates.push(
          { x: paddle.position.x + radius, y: paddle.position.y },
          { x: paddle.position.x - radius, y: paddle.position.y },
          { x: paddle.position.x, y: paddle.position.y - radius },
          { x: paddle.position.x, y: paddle.position.y + radius },
        );
      }
      for (const x of [left, right]) {
        const squared = radius ** 2 - (x - paddle.position.x) ** 2;
        if (squared >= 0) {
          const offset = Math.sqrt(squared);
          candidates.push(
            { x, y: paddle.position.y - offset },
            { x, y: paddle.position.y + offset },
          );
        }
      }
      for (const y of [top, bottom]) {
        const squared = radius ** 2 - (y - paddle.position.y) ** 2;
        if (squared >= 0) {
          const offset = Math.sqrt(squared);
          candidates.push(
            { x: paddle.position.x - offset, y },
            { x: paddle.position.x + offset, y },
          );
        }
      }
    }

    const dx = paddle2.position.x - paddle1.position.x;
    const dy = paddle2.position.y - paddle1.position.y;
    const distance = Math.hypot(dx, dy);
    const radius1 = paddle1.radius + puck.radius + clearance;
    const radius2 = paddle2.radius + puck.radius + clearance;
    if (distance > 0 && distance <= radius1 + radius2 && distance >= Math.abs(radius1 - radius2)) {
      const along = (radius1 ** 2 - radius2 ** 2 + distance ** 2) / (2 * distance);
      const across = Math.sqrt(Math.max(0, radius1 ** 2 - along ** 2));
      const x = paddle1.position.x + dx / distance * along;
      const y = paddle1.position.y + dy / distance * along;
      candidates.push(
        { x: x + dy / distance * across, y: y - dx / distance * across },
        { x: x - dy / distance * across, y: y + dx / distance * across },
      );
    }

    candidates.push({ x: left, y: top }, { x: right, y: top },
      { x: left, y: bottom }, { x: right, y: bottom });
    let nearest: Vector2D | undefined;
    let nearestDistance = Infinity;
    for (const candidate of candidates) {
      const inOpening = candidate.y >= GAME_CONFIG.GOAL_OPENING_Y_START
        && candidate.y <= GAME_CONFIG.GOAL_OPENING_Y_END;
      if (candidate.y < top || candidate.y > bottom
        || (!inOpening && (candidate.x < left || candidate.x > right))
        || circles.some(paddle => Math.hypot(candidate.x - paddle.position.x,
          candidate.y - paddle.position.y) < paddle.radius + puck.radius)) {
        continue;
      }
      const squaredDistance = (candidate.x - puck.position.x) ** 2
        + (candidate.y - puck.position.y) ** 2;
      if (squaredDistance < nearestDistance) {
        nearest = candidate;
        nearestDistance = squaredDistance;
      }
    }
    if (!nearest) {
      throw new Error('Unable to separate puck from paddle and wall contacts');
    }
    puck.position.x = nearest.x;
    puck.position.y = nearest.y;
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
      if (entity.position.x - r <= margin) {
        entity.position.x = margin + r;
        if (entity.velocity.x < 0) entity.velocity.x = -entity.velocity.x * restitution;
      } else if (entity.position.x + r >= margin + GAME_CONFIG.FIELD_WIDTH) {
        entity.position.x = margin + GAME_CONFIG.FIELD_WIDTH - r;
        if (entity.velocity.x > 0) entity.velocity.x = -entity.velocity.x * restitution;
      }
    }

    this.resolveGoalPostCollisions(entity, restitution);

    // Y-axis walls (always applied)
    if (entity.position.y - r <= margin) {
      entity.position.y = margin + r;
      if (entity.velocity.y < 0) entity.velocity.y = -entity.velocity.y * restitution;
    } else if (entity.position.y + r >= margin + GAME_CONFIG.FIELD_HEIGHT) {
      entity.position.y = margin + GAME_CONFIG.FIELD_HEIGHT - r;
      if (entity.velocity.y > 0) entity.velocity.y = -entity.velocity.y * restitution;
    }
  }

  private checkGoalPostCollision(entity: Entity): CollisionResult {
    const left = GAME_CONFIG.FIELD_MARGIN;
    const right = left + GAME_CONFIG.FIELD_WIDTH;
    const posts = [
      { x: left, y: GAME_CONFIG.GOAL_OPENING_Y_START, side: 1 },
      { x: left, y: GAME_CONFIG.GOAL_OPENING_Y_END, side: 1 },
      { x: right, y: GAME_CONFIG.GOAL_OPENING_Y_START, side: -1 },
      { x: right, y: GAME_CONFIG.GOAL_OPENING_Y_END, side: -1 },
    ];

    for (const post of posts) {
      // Once the puck center crosses the goal line, it is inside the pocket.
      if ((post.side === 1 && entity.position.x < post.x)
        || (post.side === -1 && entity.position.x > post.x)) {
        continue;
      }

      const dx = entity.position.x - post.x;
      const dy = entity.position.y - post.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= entity.radius) continue;

      const normal = distance > 0
        ? { x: dx / distance, y: dy / distance }
        : { x: post.side, y: 0 };
      return {
        hasCollision: true,
        normal,
        penetration: entity.radius - distance,
      };
    }
    return { hasCollision: false };
  }

  private resolveGoalPostCollisions(entity: Entity, restitution: number): void {
    const collision = this.checkGoalPostCollision(entity);
    if (!collision.hasCollision || !collision.normal || collision.penetration === undefined) return;

    const separation = collision.penetration + 1e-7;
    entity.position.x += collision.normal.x * separation;
    entity.position.y += collision.normal.y * separation;

    const velocityAlongNormal =
      entity.velocity.x * collision.normal.x + entity.velocity.y * collision.normal.y;
    if (velocityAlongNormal < 0) {
      entity.velocity.x -= 2 * velocityAlongNormal * collision.normal.x;
      entity.velocity.y -= 2 * velocityAlongNormal * collision.normal.y;
      entity.velocity.x *= restitution;
      entity.velocity.y *= restitution;
    }
  }
}
