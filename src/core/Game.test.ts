import { afterEach, describe, expect, it, vi } from 'vitest';
import { Game } from './Game';
import { BOT_CONFIG, GAME_CONFIG } from '../types';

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

describe('fixed physics timestep', () => {
  it('does not let a fast puck pass through a paddle during a slow frame', () => {
    const game = createGame();
    const puck = game.getPuck();
    // Offset so the puck clips the paddle edge: a single 100ms step would jump past it.
    puck.position.x = 580;
    puck.position.y = 325;
    puck.velocity.x = GAME_CONFIG.PUCK_MAX_SPEED;

    game.update(GAME_CONFIG.MAX_DELTA_TIME * 1000);

    expect(puck.velocity.y).toBeGreaterThan(100);
    expectNoOverlaps(game);
  });

  it('produces the same simulation regardless of display frame rate', () => {
    const simulate = (fps: number) => {
      const game = createGame();
      game.getPuck().velocity.x = 400;
      game.getPuck().velocity.y = 250;
      game.getPlayer1().setActions(['right', 'down']);
      game.getPlayer2().setActions(['left', 'up']);
      for (let frame = 1; frame <= fps * 2; frame++) {
        game.update(frame * 1000 / fps);
      }
      const { players, puck, score } = game.getSerializableState();
      return { players, puck, score };
    };

    const at30 = simulate(30);
    for (const fps of [60, 144]) {
      const result = simulate(fps);
      expect(result.score).toEqual(at30.score);
      expect(result.puck.x).toBeCloseTo(at30.puck.x, 6);
      expect(result.puck.y).toBeCloseTo(at30.puck.y, 6);
      result.players.forEach((player, i) => {
        expect(player.x).toBeCloseTo(at30.players[i]!.x, 6);
        expect(player.y).toBeCloseTo(at30.players[i]!.y, 6);
      });
    }
  });
});

describe('idle puck recovery', () => {
  const timeoutSteps = Math.round(6 / GAME_CONFIG.PHYSICS_TIMESTEP);

  function createSimulation() {
    const game = createGame();
    let frame = 0;
    return {
      game,
      advance(steps: number): void {
        for (let step = 0; step < steps; step++) {
          frame++;
          game.update(frame * GAME_CONFIG.PHYSICS_TIMESTEP * 1000);
        }
      },
    };
  }

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([0, GAME_CONFIG.PUCK_MIN_SPEED])(
    'waits six full seconds at speed %s before kicking at 250 px/s',
    (speed) => {
      const random = vi.spyOn(Math, 'random').mockReturnValue(0.125);
      const { game, advance } = createSimulation();
      game.getPuck().velocity.x = speed;

      advance(timeoutSteps - 1);

      expect(random).not.toHaveBeenCalled();
      expect(game.getPuck().getSpeed()).toBe(0);

      advance(1);

      expect(random).toHaveBeenCalledTimes(1);
      expect(game.getPuck().getSpeed()).toBeCloseTo(250);
      expect(game.getPuck().velocity.x).toBeCloseTo(250 / Math.sqrt(2));
      expect(game.getPuck().velocity.y).toBeCloseTo(250 / Math.sqrt(2));
    },
  );

  it.each([
    { randomValue: 0, vx: 250, vy: 0 },
    { randomValue: 0.25, vx: 0, vy: 250 },
    { randomValue: 0.5, vx: -250, vy: 0 },
    { randomValue: 0.75, vx: 0, vy: -250 },
  ])('can kick in every direction (random=$randomValue)', ({ randomValue, vx, vy }) => {
    vi.spyOn(Math, 'random').mockReturnValue(randomValue);
    const { game, advance } = createSimulation();

    advance(timeoutSteps);

    expect(game.getPuck().velocity.x).toBeCloseTo(vx);
    expect(game.getPuck().velocity.y).toBeCloseTo(vy);
  });

  it('requires a new consecutive six seconds after movement above minimum speed', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const { game, advance } = createSimulation();
    advance(timeoutSteps - 1);
    game.getPuck().velocity.x = GAME_CONFIG.PUCK_MIN_SPEED * 2;

    advance(1);
    game.getPuck().velocity.x = 0;
    advance(timeoutSteps - 1);

    expect(random).not.toHaveBeenCalled();

    advance(1);

    expect(random).toHaveBeenCalledTimes(1);
  });

  it('does not override a paddle hit on the final idle step', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.25);
    const { game, advance } = createSimulation();
    advance(timeoutSteps - 1);
    game.getPlayer1().position.x = 375;
    game.getPlayer1().velocity.x = GAME_CONFIG.PADDLE_MAX_SPEED;

    advance(1);

    expect(random).not.toHaveBeenCalled();
    expect(game.getPuck().velocity.x).toBeCloseTo(GAME_CONFIG.PUCK_MAX_SPEED);
    expect(game.getPuck().velocity.y).toBe(0);
    expectNoOverlaps(game);
  });

  it('leaves a puck moving above minimum speed alone', () => {
    const random = vi.spyOn(Math, 'random');
    const { game, advance } = createSimulation();
    for (let step = 0; step <= timeoutSteps; step++) {
      game.getPuck().velocity.x = GAME_CONFIG.PUCK_MIN_SPEED * 2;
      advance(1);
    }

    expect(random).not.toHaveBeenCalled();
    expect(game.getPuck().getSpeed()).toBeGreaterThan(GAME_CONFIG.PUCK_MIN_SPEED);
  });

  it.each([
    { right: false, bottom: false, randomValue: 0.625 },
    { right: true, bottom: false, randomValue: 0.875 },
    { right: false, bottom: true, randomValue: 0.375 },
    { right: true, bottom: true, randomValue: 0.125 },
  ])('uses normal wall bounces for a corner kick ($right, $bottom)', ({ right, bottom, randomValue }) => {
    vi.spyOn(Math, 'random').mockReturnValue(randomValue);
    const { game, advance } = createSimulation();
    const puck = game.getPuck();
    puck.position.x = right
      ? GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - puck.radius
      : GAME_CONFIG.FIELD_MARGIN + puck.radius;
    puck.position.y = bottom
      ? GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - puck.radius
      : GAME_CONFIG.FIELD_MARGIN + puck.radius;

    advance(timeoutSteps);
    expect(puck.getSpeed()).toBeCloseTo(250);

    advance(1);

    expect(puck.velocity.x * (right ? -1 : 1)).toBeGreaterThan(0);
    expect(puck.velocity.y * (bottom ? -1 : 1)).toBeGreaterThan(0);
    expectNoOverlaps(game);
  });

  it('does not count paused time', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const { game, advance } = createSimulation();
    advance(timeoutSteps / 2);
    game.togglePause();
    advance(timeoutSteps * 2);

    expect(random).not.toHaveBeenCalled();
    expect(game.getPuck().getSpeed()).toBe(0);

    game.togglePause();
    advance(timeoutSteps / 2 - 1);
    expect(random).not.toHaveBeenCalled();

    advance(1);
    expect(random).toHaveBeenCalledTimes(1);
  });

  it('starts a fresh timer after a goal without kicking on the scoring step', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const { game, advance } = createSimulation();
    advance(timeoutSteps - 1);
    game.getPuck().position.x = GAME_CONFIG.FIELD_MARGIN;
    advance(1);

    expect(game.getScore().player2).toBe(1);
    expect(random).not.toHaveBeenCalled();

    advance(timeoutSteps - 1);
    expect(random).not.toHaveBeenCalled();

    advance(1);
    expect(random).toHaveBeenCalledTimes(1);
  });

  it('can recover again after another six-second stall', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const { game, advance } = createSimulation();
    advance(timeoutSteps);
    expect(random).toHaveBeenCalledTimes(1);
    game.getPuck().velocity.x = 0;

    advance(timeoutSteps - 1);
    expect(random).toHaveBeenCalledTimes(1);

    advance(1);
    expect(random).toHaveBeenCalledTimes(2);
  });

  it('never kicks after the match has ended', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const { game, advance } = createSimulation();
    for (let goal = 0; goal < GAME_CONFIG.WINNING_SCORE; goal++) {
      game.getPuck().position.x = GAME_CONFIG.FIELD_MARGIN;
      advance(1);
    }

    expect(game.getGameState()).toBe('done');

    advance(timeoutSteps);

    expect(random).not.toHaveBeenCalled();
  });
});

describe('bot config geometry', () => {
  it('matches the geometry the game actually uses', () => {
    const state = createGame().getSerializableState();

    expect(state.fieldBounds).toEqual(BOT_CONFIG.fieldBounds);
    expect(state.goals).toEqual(BOT_CONFIG.goals);
    expect(state.players[0].bounds).toEqual(BOT_CONFIG.paddleBounds[1]);
    expect(state.players[1].bounds).toEqual(BOT_CONFIG.paddleBounds[2]);
  });

  it('does not let game state mutate the shared config', () => {
    const state = createGame().getSerializableState();

    state.fieldBounds.left = -1;
    state.players[0].bounds.maxX = -1;

    expect(BOT_CONFIG.fieldBounds.left).toBe(GAME_CONFIG.FIELD_MARGIN);
    expect(BOT_CONFIG.paddleBounds[1].maxX).toBe(GAME_CONFIG.CANVAS_WIDTH / 2);
  });
});
