import { describe, expect, it } from 'vitest';
import { Puck } from './Puck';

describe('puck burst and slowdown tuning', () => {
  it('caps puck speed at 600 px/s without changing direction', () => {
    const puck = new Puck(400, 300);
    puck.velocity.x = 600;
    puck.velocity.y = 800;

    puck.update(0);

    expect(puck.getSpeed()).toBeCloseTo(600);
    expect(puck.velocity.x / puck.velocity.y).toBeCloseTo(0.75);
  });

  it.each([30, 120])('retains 85 percent of speed after one second at %s Hz', (hz) => {
    const puck = new Puck(400, 300);
    puck.velocity.x = 600;

    for (let step = 0; step < hz; step++) {
      puck.update(1 / hz);
    }

    expect(puck.velocity.x).toBeCloseTo(510);
    expect(puck.velocity.y).toBe(0);
  });

  it('does not accelerate without a paddle impact', () => {
    const puck = new Puck(400, 300);

    puck.update(1);

    expect(puck.getSpeed()).toBe(0);
  });

  it('stops rather than reversing below the minimum speed', () => {
    const puck = new Puck(400, 300);
    puck.velocity.x = 5.5;

    puck.update(1);

    expect(puck.getSpeed()).toBe(0);
  });
});
