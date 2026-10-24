import { describe, expect, it } from 'vitest';
import { CollisionSystem } from './CollisionSystem';
import { Player } from '../entities/Player';
import { Puck } from '../entities/Puck';
import { GAME_CONFIG } from '../types';

const bounds = {
  minX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
  maxX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - GAME_CONFIG.PADDLE_RADIUS,
  minY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
  maxY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PADDLE_RADIUS,
};

function expectClear(puck: Puck, ...paddles: Player[]): void {
  for (const paddle of paddles) {
    expect(Math.hypot(puck.position.x - paddle.position.x, puck.position.y - paddle.position.y))
      .toBeGreaterThanOrEqual(puck.radius + paddle.radius - 1e-6);
  }
  expect(Number.isFinite(puck.position.x)).toBe(true);
  expect(Number.isFinite(puck.position.y)).toBe(true);
  expect(puck.position.y).toBeGreaterThanOrEqual(GAME_CONFIG.FIELD_MARGIN + puck.radius);
  expect(puck.position.y).toBeLessThanOrEqual(
    GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - puck.radius);
  if (puck.position.y < GAME_CONFIG.GOAL_OPENING_Y_START
    || puck.position.y > GAME_CONFIG.GOAL_OPENING_Y_END) {
    expect(puck.position.x).toBeGreaterThanOrEqual(GAME_CONFIG.FIELD_MARGIN + puck.radius);
    expect(puck.position.x).toBeLessThanOrEqual(
      GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - puck.radius);
  }
}

describe('paddle-paddle collision', () => {
  const system = new CollisionSystem();
  const player1Bounds = { ...bounds, maxX: GAME_CONFIG.CANVAS_WIDTH / 2 };
  const player2Bounds = { ...bounds, minX: GAME_CONFIG.CANVAS_WIDTH / 2 };

  function expectSeparatedWithinBounds(paddle1: Player, paddle2: Player): void {
    expect(Math.hypot(paddle1.position.x - paddle2.position.x,
      paddle1.position.y - paddle2.position.y))
      .toBeGreaterThanOrEqual(paddle1.radius + paddle2.radius - 1e-6);
    for (const paddle of [paddle1, paddle2]) {
      expect(paddle.position.x).toBeGreaterThanOrEqual(paddle.bounds.minX);
      expect(paddle.position.x).toBeLessThanOrEqual(paddle.bounds.maxX);
      expect(paddle.position.y).toBeGreaterThanOrEqual(paddle.bounds.minY);
      expect(paddle.position.y).toBeLessThanOrEqual(paddle.bounds.maxY);
    }
  }

  it('bounces equal-mass paddles with 0.7 energy transfer', () => {
    const paddle1 = new Player(1, 380, 300, player1Bounds);
    const paddle2 = new Player(2, 419, 300, player2Bounds);
    paddle1.velocity.x = 100;
    paddle2.velocity.x = -100;

    system.resolvePaddleCollision(paddle1, paddle2);

    expect(paddle1.velocity.x).toBeCloseTo(-70);
    expect(paddle2.velocity.x).toBeCloseTo(70);
    expectSeparatedWithinBounds(paddle1, paddle2);
  });

  it('does not push a paddle through the top wall', () => {
    const paddle1 = new Player(1, 390, 75, player1Bounds);
    const paddle2 = new Player(2, 400, bounds.minY, player2Bounds);

    system.resolvePaddleCollision(paddle1, paddle2);

    expectSeparatedWithinBounds(paddle1, paddle2);
  });

  it('moves the free paddle when the other is pinned in a corner', () => {
    const paddle1 = new Player(1, 400, bounds.minY, player1Bounds);
    const paddle2 = new Player(2, 400, bounds.minY + 10, player2Bounds);

    system.resolvePaddleCollision(paddle1, paddle2);

    expect(paddle1.position).toEqual({ x: 400, y: bounds.minY });
    expectSeparatedWithinBounds(paddle1, paddle2);
  });

  it('separates coincident paddles at the center line', () => {
    const paddle1 = new Player(1, 400, 300, player1Bounds);
    const paddle2 = new Player(2, 400, 300, player2Bounds);

    system.resolvePaddleCollision(paddle1, paddle2);

    expectSeparatedWithinBounds(paddle1, paddle2);
  });
});

describe('puck contact resolution', () => {
  const system = new CollisionSystem();

  it('ejects a centered squeeze into the nearest gap, without moving the paddles', () => {
    const puck = new Puck(400, 300);
    const paddle1 = new Player(1, 380, 300, bounds);
    const paddle2 = new Player(2, 420, 300, bounds);
    paddle1.velocity.x = GAME_CONFIG.PADDLE_MAX_SPEED;
    paddle2.velocity.x = -GAME_CONFIG.PADDLE_MAX_SPEED;

    system.resolvePuckContacts(puck, paddle1, paddle2);

    expectClear(puck, paddle1, paddle2);
    expect(puck.position.x).toBeCloseTo(400);
    const contactRadius = puck.radius + paddle1.radius;
    expect(Math.abs(puck.position.y - 300)).toBeCloseTo(
      Math.sqrt(contactRadius ** 2 - paddle1.radius ** 2));
    expect(paddle1.position).toEqual({ x: 380, y: 300 });
    expect(paddle2.position).toEqual({ x: 420, y: 300 });
    expect(paddle1.velocity).toEqual({ x: GAME_CONFIG.PADDLE_MAX_SPEED, y: 0 });
    expect(paddle2.velocity).toEqual({ x: -GAME_CONFIG.PADDLE_MAX_SPEED, y: 0 });
    expect(puck.getSpeed()).toBeLessThanOrEqual(GAME_CONFIG.PUCK_MAX_SPEED);
  });

});

describe('goal post collisions', () => {
  const system = new CollisionSystem();
  const posts = [
    { x: GAME_CONFIG.FIELD_MARGIN, y: GAME_CONFIG.GOAL_OPENING_Y_START, side: 1 },
    { x: GAME_CONFIG.FIELD_MARGIN, y: GAME_CONFIG.GOAL_OPENING_Y_END, side: 1 },
    {
      x: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH,
      y: GAME_CONFIG.GOAL_OPENING_Y_START,
      side: -1,
    },
    {
      x: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH,
      y: GAME_CONFIG.GOAL_OPENING_Y_END,
      side: -1,
    },
  ];

  it.each(posts)('bounces off the post at ($x, $y)', ({ x, y, side }) => {
    const angle = Math.PI / 4;
    const normal = { x: side * Math.cos(angle), y: Math.sin(angle) };
    const verticalNormal = {
      ...normal,
      y: normal.y * (y === GAME_CONFIG.GOAL_OPENING_Y_START ? 1 : -1),
    };
    const puck = new Puck(
      x + verticalNormal.x * (GAME_CONFIG.PUCK_RADIUS - 2),
      y + verticalNormal.y * (GAME_CONFIG.PUCK_RADIUS - 2),
    );
    puck.velocity.x = -verticalNormal.x * 100;
    puck.velocity.y = -verticalNormal.y * 100;

    system.resolveAllWallCollisions(puck);

    const distance = Math.hypot(puck.position.x - x, puck.position.y - y);
    expect(distance).toBeGreaterThanOrEqual(GAME_CONFIG.PUCK_RADIUS - 1e-6);
    expect(puck.velocity.x * verticalNormal.x + puck.velocity.y * verticalNormal.y).toBeGreaterThan(0);
    expect(system.checkWallCollision(new Puck(
      x + verticalNormal.x * (GAME_CONFIG.PUCK_RADIUS - 2),
      y + verticalNormal.y * (GAME_CONFIG.PUCK_RADIUS - 2),
    )).hasCollision).toBe(true);
  });

  it('does not bounce a puck passing through the center of the goal opening', () => {
    const puck = new Puck(GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS, 300);
    puck.velocity.x = -100;

    system.resolveAllWallCollisions(puck);

    expect(puck.position.x).toBe(GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS);
    expect(puck.velocity.x).toBe(-100);
  });

  it('does not collide with a post after the puck crosses the goal line', () => {
    const puck = new Puck(GAME_CONFIG.FIELD_MARGIN - 2, 245);
    puck.velocity.x = -100;

    system.resolveAllWallCollisions(puck);

    expect(puck.position.x).toBe(GAME_CONFIG.FIELD_MARGIN - 2);
    expect(puck.velocity.x).toBe(-100);
  });

  it('does not collide when the puck clears the post radius', () => {
    const puck = new Puck(GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS + 1,
      GAME_CONFIG.GOAL_OPENING_Y_START + GAME_CONFIG.PUCK_RADIUS + 1);
    puck.velocity.x = -100;
    puck.velocity.y = -100;
    const position = { ...puck.position };
    const velocity = { ...puck.velocity };

    system.resolveAllWallCollisions(puck);

    expect(puck.position).toEqual(position);
    expect(puck.velocity).toEqual(velocity);
  });
});

describe('puck contact resolution edge cases', () => {
  const system = new CollisionSystem();

  it.each([0, 15, 45, 75, 90, 135, 180, 225, 270, 315])(
    'clears simultaneous contacts at %s degrees',
    (degrees) => {
      const angle = degrees * Math.PI / 180;
      const dx = Math.cos(angle) * GAME_CONFIG.PADDLE_RADIUS;
      const dy = Math.sin(angle) * GAME_CONFIG.PADDLE_RADIUS;
      const puck = new Puck(400, 300);
      const paddle1 = new Player(1, 400 - dx, 300 - dy, bounds);
      const paddle2 = new Player(2, 400 + dx, 300 + dy, bounds);

      system.resolvePuckContacts(puck, paddle1, paddle2);
      expectClear(puck, paddle1, paddle2);
    },
  );

  it.each([
    [380, bounds.minY, 420, bounds.minY, 400, GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS],
    [380, bounds.maxY, 420, bounds.maxY, 400,
      GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PUCK_RADIUS],
    [bounds.minX, 100, 600, 300, GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS, 100],
    [bounds.maxX, 100, 200, 300,
      GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - GAME_CONFIG.PUCK_RADIUS, 100],
    [bounds.minX, bounds.minY, 600, 300,
      GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS,
      GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS],
  ])('clears wall/corner contacts (%s, %s; %s, %s; puck %s, %s)',
    (x1, y1, x2, y2, x, y) => {
      const puck = new Puck(x, y);
      const paddle1 = new Player(1, x1, y1, bounds);
      const paddle2 = new Player(2, x2, y2, bounds);
      system.resolvePuckContacts(puck, paddle1, paddle2);
      system.resolveAllWallCollisions(puck);
      expectClear(puck, paddle1, paddle2);
    });

  it('detects coincident centers and separates without NaN', () => {
    const puck = new Puck(400, 300);
    const paddle1 = new Player(1, 400, 300, bounds);
    const paddle2 = new Player(2, 440, 300, bounds);
    expect(system.checkCircleCollision(puck, paddle1).hasCollision).toBe(true);
    system.resolvePuckContacts(puck, paddle1, paddle2);
    expectClear(puck, paddle1, paddle2);
  });

  it('reflects against a stationary paddle using its infinite mass', () => {
    const puck = new Puck(375, 300);
    const paddle1 = new Player(1, 400, 300, bounds);
    const paddle2 = new Player(2, 600, 300, bounds);
    puck.velocity.x = 100;
    system.resolvePuckContacts(puck, paddle1, paddle2);
    expect(puck.velocity.x).toBeCloseTo(-85);
    system.resolvePuckContacts(puck, paddle1, paddle2);
    expect(puck.velocity.x).toBeCloseTo(-85);
    expect(paddle1.velocity).toEqual({ x: 0, y: 0 });
    expectClear(puck, paddle1, paddle2);
  });

  it('caps a full-speed paddle hit at the puck speed limit', () => {
    const puck = new Puck(400, 300);
    const paddle1 = new Player(1, 375, 300, bounds);
    const paddle2 = new Player(2, 600, 300, bounds);
    paddle1.velocity.x = GAME_CONFIG.PADDLE_MAX_SPEED;

    system.resolvePuckContacts(puck, paddle1, paddle2);

    expect(puck.velocity.x).toBeCloseTo(GAME_CONFIG.PUCK_MAX_SPEED);
    expect(puck.velocity.y).toBe(0);
    expect(paddle1.velocity.x).toBe(GAME_CONFIG.PADDLE_MAX_SPEED);
    expectClear(puck, paddle1, paddle2);
  });

  it('does not bounce a separating puck or apply the impulse again on repeated correction', () => {
    const puck = new Puck(375, 300);
    const paddle1 = new Player(1, 400, 300, bounds);
    const paddle2 = new Player(2, 600, 300, bounds);
    puck.velocity.x = -100;
    system.resolvePuckContacts(puck, paddle1, paddle2);
    system.resolvePuckContacts(puck, paddle1, paddle2);
    expect(puck.velocity.x).toBe(-100);
    expectClear(puck, paddle1, paddle2);
  });

  it('clamps collision-induced speed and leaves an open goal unobstructed', () => {
    const puck = new Puck(55, 300);
    const paddle1 = new Player(1, bounds.minX, 300, bounds);
    const paddle2 = new Player(2, 600, 300, bounds);
    puck.velocity.x = GAME_CONFIG.PUCK_MAX_SPEED;
    paddle1.velocity.x = -GAME_CONFIG.PADDLE_MAX_SPEED;
    system.resolvePuckContacts(puck, paddle1, paddle2);
    system.resolveAllWallCollisions(puck);
    expectClear(puck, paddle1, paddle2);
    expect(puck.getSpeed()).toBeCloseTo(GAME_CONFIG.PUCK_MAX_SPEED);
    expect(system.checkGoalPocketCollision(puck)).toEqual({ goalScored: true, scoringPlayer: 2 });
  });

  it('preserves free motion when there are no contacts', () => {
    const puck = new Puck(400, 300);
    const paddle1 = new Player(1, 200, 300, bounds);
    const paddle2 = new Player(2, 600, 300, bounds);
    puck.velocity.x = 100;
    puck.velocity.y = -50;
    system.resolvePuckContacts(puck, paddle1, paddle2);
    expect(puck.position).toEqual({ x: 400, y: 300 });
    expect(puck.velocity).toEqual({ x: 100, y: -50 });
  });

  it('clears offset squeezes without jumping across the field', () => {
    for (const y of [bounds.minY, 100, 300, 500, bounds.maxY]) {
      for (let angle = 0; angle < Math.PI; angle += Math.PI / 24) {
        const dx = Math.cos(angle) * GAME_CONFIG.PADDLE_RADIUS;
        const dy = Math.sin(angle) * GAME_CONFIG.PADDLE_RADIUS;
        for (const offset of [-9, 0, 9]) {
          const puck = new Puck(400 + offset, y);
          const paddle1 = new Player(1, 400 - dx,
            Math.max(bounds.minY, Math.min(bounds.maxY, y - dy)), bounds);
          const paddle2 = new Player(2, 400 + dx,
            Math.max(bounds.minY, Math.min(bounds.maxY, y + dy)), bounds);
          system.resolvePuckContacts(puck, paddle1, paddle2);
          system.resolveAllWallCollisions(puck);
          expectClear(puck, paddle1, paddle2);
          expect(Math.hypot(puck.position.x - 400 - offset, puck.position.y - y))
            .toBeLessThanOrEqual(2 * (puck.radius + paddle1.radius));
        }
      }
    }
  });
});
