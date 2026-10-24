import { describe, expect, it } from 'vitest';
import { Player } from './Player';
import { GAME_CONFIG } from '../types';
import type { GameAction } from '../types';

function createPlayer(): Player {
  return new Player(1, 200, 300, {
    minX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
    maxX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - GAME_CONFIG.PADDLE_RADIUS,
    minY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
    maxY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PADDLE_RADIUS,
  });
}

describe('paddle burst and slowdown tuning', () => {
  it.each<{ actions: GameAction[] }>([{ actions: ['right'] }, { actions: ['right', 'up'] }])(
    'accelerates at 1800 px/s squared with actions $actions',
    ({ actions }) => {
      const player = createPlayer();
      player.setActions(actions);

      player.update(1 / 12);

      expect(player.getSpeed()).toBeCloseTo(150);
    },
  );

  it('reaches a 300 px/s top speed in one sixth of a second', () => {
    const player = createPlayer();
    player.setActions(['right']);

    for (let step = 0; step < 20; step++) {
      player.update(GAME_CONFIG.PHYSICS_TIMESTEP);
    }

    expect(player.getSpeed()).toBeCloseTo(GAME_CONFIG.PADDLE_MAX_SPEED);
  });

  it.each([30, 120])('retains 85 percent of speed after one second coasting at %s Hz', (hz) => {
    const player = createPlayer();
    player.velocity.x = GAME_CONFIG.PADDLE_MAX_SPEED;

    for (let step = 0; step < hz; step++) {
      player.update(1 / hz);
    }

    expect(player.velocity.x).toBeCloseTo(GAME_CONFIG.PADDLE_MAX_SPEED * 0.85);
    expect(player.velocity.y).toBe(0);
  });
});
