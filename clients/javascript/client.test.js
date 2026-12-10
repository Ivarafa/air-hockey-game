import { describe, expect, it, vi } from 'vitest';
import { createMessageHandler } from './client.mjs';

describe('bot protocol', () => {
  it('waits for config, runs the bot on frames, and waits again after reassignment', () => {
    const bot = { setup: vi.fn(), getActions: vi.fn(() => ['left', 'up']) };
    const send = vi.fn();
    const handle = createMessageHandler(bot, send, () => {});

    handle({ type: 'connected', connectionId: 'abc', playerId: null, config: null });
    handle({ type: 'gameState', frameNumber: 1 });
    expect(bot.getActions).not.toHaveBeenCalled();

    const config = { puckRadius: 10 };
    handle({ type: 'reassigned', connectionId: 'abc', playerId: 1 });
    handle({ type: 'gameStart', config });
    handle({ type: 'gameState', frameNumber: 2 });
    expect(bot.setup).toHaveBeenCalledWith(config, 1);
    expect(send).toHaveBeenLastCalledWith({ type: 'actions', connectionId: 'abc', actions: ['left', 'up'] });

    handle({ type: 'reassigned', connectionId: 'abc', playerId: 2 });
    handle({ type: 'gameState', frameNumber: 3 });
    expect(bot.getActions).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenLastCalledWith({ type: 'actions', connectionId: 'abc', actions: [] });
    handle({ type: 'gameStart', config });
    expect(bot.setup).toHaveBeenLastCalledWith(config, 2);
    handle({ type: 'unassigned' });
    handle({ type: 'gameState', frameNumber: 4 });
    expect(bot.getActions).toHaveBeenCalledTimes(1);
  });

  it('sets up a bot joining an existing game and rejects invalid actions or config', () => {
    const bot = { setup: vi.fn(), getActions: vi.fn(() => ['invalid']) };
    const handle = createMessageHandler(bot, vi.fn(), () => {});
    handle({ type: 'connected', connectionId: 'abc', playerId: 2, config: { puckRadius: 10 } });
    expect(bot.setup).toHaveBeenCalledOnce();
    expect(() => handle({ type: 'gameState' })).toThrow('valid actions');
    expect(() => handle({ type: 'gameStart', config: null })).toThrow('valid config');
  });

  it('does not make decisions after setup fails', () => {
    const bot = { setup: vi.fn(() => { throw new Error('setup failed'); }), getActions: vi.fn() };
    const handle = createMessageHandler(bot, vi.fn(), () => {});
    expect(() => handle({ type: 'connected', connectionId: 'abc', playerId: 1, config: {} })).toThrow('setup failed');
    handle({ type: 'gameState' });
    expect(bot.getActions).not.toHaveBeenCalled();
  });
});
