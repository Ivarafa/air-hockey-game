import { afterEach, describe, expect, it, vi } from 'vitest';
import { InputManager } from './InputManager';

describe('human control selection', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends full actions to the selected human slots and releases them on pause or blur', () => {
    const document = new EventTarget();
    const window = new EventTarget();
    vi.stubGlobal('document', document);
    vi.stubGlobal('window', window);
    const send = vi.fn();
    const input = new InputManager(['human2', 'human1'], send);

    function key(type: string, code: string) {
      const event = new Event(type, { cancelable: true });
      Object.defineProperty(event, 'code', { value: code });
      document.dispatchEvent(event);
    }

    key('keydown', 'KeyW');
    key('keydown', 'KeyD');
    expect(send).toHaveBeenLastCalledWith(2, ['up', 'right']);
    key('keyup', 'KeyW');
    expect(send).toHaveBeenLastCalledWith(2, ['right']);
    key('keydown', 'ArrowLeft');
    expect(send).toHaveBeenLastCalledWith(1, ['left']);
    input.setEnabled(false);
    expect(send).toHaveBeenCalledWith(1, []);
    expect(send).toHaveBeenCalledWith(2, []);
    send.mockClear();
    key('keydown', 'ArrowDown');
    expect(send).not.toHaveBeenCalled();
    input.setEnabled(true);
    window.dispatchEvent(new Event('blur'));
    expect(send).toHaveBeenCalledWith(1, []);
    expect(send).toHaveBeenCalledWith(2, []);
    input.dispose();
  });

  it('does not send human inputs to a bot slot', () => {
    const document = new EventTarget();
    const window = new EventTarget();
    vi.stubGlobal('document', document);
    vi.stubGlobal('window', window);
    const send = vi.fn();
    const input = new InputManager(['bot-id', 'human2'], send);
    const event = new Event('keydown');
    Object.defineProperty(event, 'code', { value: 'KeyW' });
    document.dispatchEvent(event);
    expect(send).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('blur'));
    expect(send).toHaveBeenCalledExactlyOnceWith(2, []);
    input.dispose();
  });
});
