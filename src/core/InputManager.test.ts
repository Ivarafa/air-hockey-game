import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from './InputManager';
import type { Game } from './Game';

describe('human control selection', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('maps WASD and arrows to their selected slots and leaves bot actions alone on blur', () => {
    const document = new EventTarget();
    const window = new EventTarget();
    vi.stubGlobal('document', document);
    vi.stubGlobal('window', window);
    const first = { addAction: vi.fn(), removeAction: vi.fn(), setActions: vi.fn() };
    const second = { addAction: vi.fn(), removeAction: vi.fn(), setActions: vi.fn() };
    const game = { getPlayer1: () => first, getPlayer2: () => second } as unknown as Game;
    const input = new InputManager(game, ['human2', 'human1']);

    function key(code: string) {
      const event = new Event('keydown', { cancelable: true });
      Object.defineProperty(event, 'code', { value: code });
      document.dispatchEvent(event);
    }

    key('KeyW');
    key('ArrowLeft');
    expect(second.addAction).toHaveBeenCalledWith('up');
    expect(first.addAction).toHaveBeenCalledWith('left');
    input.dispose();

    first.setActions.mockClear();
    second.setActions.mockClear();
    const botMatch = new InputManager(game, ['bot-id', 'human2']);
    key('KeyW');
    key('ArrowLeft');
    expect(second.addAction).toHaveBeenCalledWith('left');
    window.dispatchEvent(new Event('blur'));
    expect(first.setActions).not.toHaveBeenCalled();
    expect(second.setActions).toHaveBeenCalledWith([]);
    botMatch.dispose();
  });
});
