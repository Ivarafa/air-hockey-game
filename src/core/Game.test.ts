import { describe, expect, it, vi } from 'vitest';
import { Game } from './Game';
import { GAME_CONFIG } from '../types';

vi.mock('./Renderer', () => ({ Renderer: vi.fn() }));

function createGame(): Game {
  return new Game({} as HTMLCanvasElement);
}

function expectNoOverlaps(game: Game): void {
  const state = game.getSerializableState();
  for (const player of state.players) {
    expect(Math.hypot(state.puck.x - player.x, state.puck.y - player.y))
      .toBeGreaterThanOrEqual(GAME_CONFIG.PADDLE_RADIUS + GAME_CONFIG.PUCK_RADIUS - 1e-6);
    expect(player.x).toBeGreaterThanOrEqual(player.bounds.minX - 1e-6);
    expect(player.x).toBeLessThanOrEqual(player.bounds.maxX + 1e-6);
    expect(player.y).toBeGreaterThanOrEqual(player.bounds.minY - 1e-6);
    expect(player.y).toBeLessThanOrEqual(player.bounds.maxY + 1e-6);
  }
  expect(Math.hypot(state.players[0]!.x - state.players[1]!.x,
    state.players[0]!.y - state.players[1]!.y))
    .toBeGreaterThanOrEqual(2 * GAME_CONFIG.PADDLE_RADIUS - 1e-6);
  expect(Math.hypot(state.puck.vx, state.puck.vy))
    .toBeLessThanOrEqual(GAME_CONFIG.PUCK_MAX_SPEED + 1e-6);
  expect(state.puck.y).toBeGreaterThanOrEqual(GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PUCK_RADIUS);
  expect(state.puck.y).toBeLessThanOrEqual(
    GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PUCK_RADIUS);
}

describe('simultaneous puck contacts', () => {
  it.each([1 / 60, GAME_CONFIG.MAX_DELTA_TIME])(
    'keeps the puck outside both paddles during a sustained squeeze (dt=%s)',
    (deltaTime) => {
      const game = createGame();
      game.getPlayer1().position.x = 369;
      game.getPlayer2().position.x = 431;
      game.getPlayer1().setActions(['right']);
      game.getPlayer2().setActions(['left']);

      for (let frame = 1; frame <= 120; frame++) {
        game.update(frame * deltaTime * 1000);
        expectNoOverlaps(game);
      }
    },
  );
});
