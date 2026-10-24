import { describe, expect, it, vi } from 'vitest';
import { AiRunner } from '../public/ai-runner.js';
import { BOT_CONFIG } from '../src/types';

function bot() {
  return { setup: vi.fn(), getActions: vi.fn(() => ['right']) };
}

describe('AI lifecycle', () => {
  it('waits for config and assignment before setup or actions', () => {
    const runner = new AiRunner();
    const ai = bot();
    runner.select(ai);
    runner.setContext(null, 1);
    runner.setContext(BOT_CONFIG, null);
    expect(runner.getActions({})).toEqual([]);
    expect(ai.setup).not.toHaveBeenCalled();
    expect(ai.getActions).not.toHaveBeenCalled();
  });

  const bots = import.meta.glob('../public/ai/*.js', { eager: true });
  const state = {
    players: [
      { id: 1, x: 200, y: 300, vx: 0, vy: 0 },
      { id: 2, x: 600, y: 300, vx: 0, vy: 0 },
    ],
    puck: { x: 400, y: 300, vx: 0, vy: 0 },
  };

  describe.each(Object.entries(bots))('bundled bot %s', (_file, ai) => {
    it('uses setup for config and supports reassignment without per-frame config', () => {
      const runner = new AiRunner();
      runner.select(ai);
      for (const id of [1, 2, 1]) {
        const config = Proxy.revocable(BOT_CONFIG, {});
        runner.setContext(config.proxy, id);
        config.revoke();
        const actions = runner.getActions(state);
        expect(actions).toContain(id === 1 ? 'right' : 'left');
        expect(actions.every(action => ['left', 'right', 'up', 'down'].includes(action))).toBe(true);
      }
    });
  });

  describe.each(['demo', 'striker'])('%s setup physics', (name) => {
    it('recomputes braking decisions when a new game changes acceleration', () => {
      const runner = new AiRunner();
      runner.select(bots[`../public/ai/${name}.js`]);
      const movingState = {
        ...state,
        players: [{ ...state.players[0], vx: 60 }, state.players[1]],
        puck: { ...state.puck, x: 210 },
      };
      runner.setContext(BOT_CONFIG, 1);
      expect(runner.getActions(movingState)).toContain('right');
      runner.setContext({ ...BOT_CONFIG, baseAcceleration: 100 }, 1);
      expect(runner.getActions(movingState)).toContain('left');
    });
  });

  it('sets up on game start and only passes state to each frame', () => {
    const runner = new AiRunner();
    const ai = bot();
    const state = { frameNumber: 1 };
    runner.select(ai);
    runner.setContext(BOT_CONFIG, 1);
    expect(runner.getActions(state)).toEqual(['right']);
    runner.getActions(state);
    expect(ai.setup).toHaveBeenCalledExactlyOnceWith(BOT_CONFIG, 1);
    expect(ai.getActions.mock.calls).toEqual([[state], [state]]);
    expect(ai.setup.mock.invocationCallOrder[0]).toBeLessThan(ai.getActions.mock.invocationCallOrder[0]);
  });

  it('initializes bots selected after joining an ongoing game', () => {
    const runner = new AiRunner();
    const ai = bot();
    runner.setContext(BOT_CONFIG, 2);
    runner.select(ai);
    expect(ai.setup).toHaveBeenCalledExactlyOnceWith(BOT_CONFIG, 2);
  });

  it('reinitializes on a new game, reassignment and switching back to a bot', () => {
    const runner = new AiRunner();
    const first = bot();
    const second = bot();
    const newConfig = { ...BOT_CONFIG, baseAcceleration: 900 };
    runner.select(first);
    runner.setContext(BOT_CONFIG, 1);
    runner.setContext(newConfig, 1);
    runner.setContext(newConfig, 2);
    runner.select(second);
    runner.select(first);
    expect(first.setup.mock.calls).toEqual([
      [BOT_CONFIG, 1], [newConfig, 1], [newConfig, 2], [newConfig, 2],
    ]);
    expect(second.setup).toHaveBeenCalledExactlyOnceWith(newConfig, 2);
  });

  it('blocks stale actions on disconnect, missing config, or deactivation', () => {
    const runner = new AiRunner();
    const ai = bot();
    runner.select(ai);
    runner.setContext(BOT_CONFIG, 1);
    runner.clearContext();
    expect(runner.getActions({})).toEqual([]);
    runner.setContext(BOT_CONFIG, 2);
    expect(ai.setup).toHaveBeenLastCalledWith(BOT_CONFIG, 2);
    runner.setContext(null, 2);
    expect(runner.getActions({})).toEqual([]);
    runner.setContext(BOT_CONFIG, 2);
    runner.select(null);
    expect(runner.getActions({})).toEqual([]);
    expect(ai.getActions).not.toHaveBeenCalled();
  });

  it('surfaces setup errors and does not run actions after failure', () => {
    const runner = new AiRunner();
    const ai = bot();
    runner.select(ai);
    runner.setContext(BOT_CONFIG, 1);
    ai.setup.mockImplementation(() => { throw new Error('setup failed'); });
    expect(() => runner.setContext(BOT_CONFIG, 2)).toThrow('setup failed');
    expect(runner.getActions({})).toEqual([]);
    expect(ai.getActions).not.toHaveBeenCalled();
  });

  it('rejects the old contract instead of using a partially initialized bot', () => {
    const runner = new AiRunner();
    expect(() => runner.select({ getActions: vi.fn() })).toThrow('AI must export setup');
    expect(runner.getActions({})).toEqual([]);
  });
});
