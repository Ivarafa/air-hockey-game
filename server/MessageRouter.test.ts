import { describe, it, expect, vi } from 'vitest';
import { WebSocket } from 'ws';
import { ConnectionManager } from './ConnectionManager.ts';
import { MessageRouter } from './MessageRouter.ts';
import { BOT_CONFIG_SCHEMA, sanitizeBotConfig } from './types.ts';
import { BOT_CONFIG } from '../src/types.ts';

function fakeSocket() {
  return { readyState: WebSocket.OPEN, send: vi.fn() } as unknown as WebSocket & { send: ReturnType<typeof vi.fn> };
}

function sentMessages(ws: { send: ReturnType<typeof vi.fn> }): Record<string, unknown>[] {
  return ws.send.mock.calls.map(([payload]) => JSON.parse(payload as string));
}

function shapeOf(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return typeof value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shapeOf(v)]));
}

function cloneConfig(): Record<string, any> {
  return JSON.parse(JSON.stringify(BOT_CONFIG));
}

describe('sanitizeBotConfig', () => {
  it('accepts the game client BOT_CONFIG unchanged', () => {
    expect(sanitizeBotConfig(BOT_CONFIG)).toEqual(BOT_CONFIG);
  });

  it('keeps server schema in sync with the game client config shape', () => {
    expect(shapeOf(BOT_CONFIG)).toEqual(BOT_CONFIG_SCHEMA);
  });

  it('includes field, goal and paddle boundary geometry', () => {
    const config = sanitizeBotConfig(BOT_CONFIG)!;
    expect(config.fieldBounds).toEqual({ left: 50, right: 750, top: 50, bottom: 550 });
    expect(config.goals.player1.goalLine).toEqual({ x: 50, y1: 240, y2: 360 });
    expect(config.goals.player2.goalLine).toEqual({ x: 750, y1: 240, y2: 360 });
    expect(config.paddleBounds[1]).toEqual({ minX: 70, maxX: 400, minY: 70, maxY: 530 });
    expect(config.paddleBounds[2]).toEqual({ minX: 400, maxX: 730, minY: 70, maxY: 530 });
  });

  it('strips unknown keys at every level', () => {
    const raw = cloneConfig();
    raw.extra = 5;
    raw.fieldBounds.extra = 5;
    raw.paddleBounds[3] = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    const withProto = JSON.parse(JSON.stringify(raw).replace('"goals":{', '"goals":{"__proto__":{"polluted":true},'));

    const config = sanitizeBotConfig(withProto);

    expect(config).toEqual(BOT_CONFIG);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it.each([
    ['missing key', (c: Record<string, any>) => { delete c.paddleRadius; }],
    ['string value', (c: Record<string, any>) => { c.paddleRadius = '20'; }],
    ['NaN value', (c: Record<string, any>) => { c.baseAcceleration = NaN; }],
    ['infinite value', (c: Record<string, any>) => { c.puckMaxSpeed = Infinity; }],
    ['missing nested key', (c: Record<string, any>) => { delete c.fieldBounds.left; }],
    ['non-numeric nested value', (c: Record<string, any>) => { c.goals.player2.goalLine.x = '750'; }],
    ['missing player bounds', (c: Record<string, any>) => { delete c.paddleBounds[2]; }],
    ['number in place of object', (c: Record<string, any>) => { c.goals = 1; }],
    ['array in place of object', (c: Record<string, any>) => { c.fieldBounds = [50, 750, 50, 550]; }],
    ['inherited instead of own key', (c: Record<string, any>) => {
      c.paddleBounds[1] = Object.create({ minX: 70, maxX: 400, minY: 70, maxY: 530 });
    }],
  ])('rejects config with %s', (_label, mutate) => {
    const raw = cloneConfig();
    mutate(raw);
    expect(sanitizeBotConfig(raw)).toBeNull();
  });

  it.each([null, undefined, 42, 'config', []])('rejects non-object %j', (raw) => {
    expect(sanitizeBotConfig(raw)).toBeNull();
  });
});

describe('MessageRouter config distribution', () => {
  function setup() {
    const connections = new ConnectionManager();
    const router = new MessageRouter(connections);
    const aiSocket = fakeSocket();
    const gameSocket = fakeSocket();
    connections.registerGameClient(gameSocket);
    const ai = connections.registerAi(aiSocket);
    return { router, aiSocket, gameSocket, ai, connections };
  }

  it('relays validated config to AIs in gameStart and caches it', () => {
    const { router, aiSocket, ai } = setup();

    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], gameState: { frameNumber: 0 }, config: { ...BOT_CONFIG, extra: 1 } });

    const [, gameStart] = sentMessages(aiSocket);
    expect(gameStart.type).toBe('gameStart');
    expect(gameStart.config).toEqual(BOT_CONFIG);
    expect(router.getGameConfig()).toEqual(BOT_CONFIG);
  });

  it('rejects a game with invalid config without assigning players', () => {
    const { router, aiSocket, gameSocket, ai } = setup();

    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], gameState: {}, config: { paddleRadius: 'big' } });

    expect(sentMessages(aiSocket)).toEqual([]);
    expect(sentMessages(gameSocket)[0].type).toBe('matchError');
    expect(ai.playerId).toBeNull();
    expect(router.getGameConfig()).toBeNull();
  });

  it('does not change cached config on per-frame gameState messages', () => {
    const { router, ai } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], gameState: {}, config: BOT_CONFIG });

    router.handleGameMessage({ type: 'gameState', config: { ...BOT_CONFIG, paddleRadius: 999 } });

    expect(router.getGameConfig()).toEqual(BOT_CONFIG);
  });

  it('clears cached config', () => {
    const { router, ai } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], gameState: {}, config: BOT_CONFIG });

    router.clearGameConfig();

    expect(router.getGameConfig()).toBeNull();
  });

  it('routes frames and actions only to selected bots, and clears assignments at match end', () => {
    const { router, ai, aiSocket, gameSocket, connections } = setup();
    const otherSocket = fakeSocket();
    const other = connections.registerAi(otherSocket);
    const third = connections.registerAi(fakeSocket());
    router.handleGameMessage({ type: 'startGame', players: [other.connectionId, ai.connectionId], gameState: {}, config: BOT_CONFIG });
    expect(other.playerId).toBe(1);
    expect(ai.playerId).toBe(2);
    expect(third.playerId).toBeNull();
    aiSocket.send.mockClear();
    otherSocket.send.mockClear();
    gameSocket.send.mockClear();

    router.handleGameMessage({ type: 'gameState', frameNumber: 1 });
    expect(sentMessages(aiSocket)[0].type).toBe('gameState');
    expect(sentMessages(otherSocket)[0].type).toBe('gameState');
    expect(sentMessages(third.ws as ReturnType<typeof fakeSocket>).some(message => message.type === 'gameState')).toBe(false);
    router.handleAiMessage({ type: 'actions', connectionId: third.connectionId, actions: ['left'] }, third.connectionId);
    expect(sentMessages(gameSocket)).toEqual([]);
    router.handleAiMessage({ type: 'actions', connectionId: ai.connectionId, actions: ['right'] }, ai.connectionId);
    expect(sentMessages(gameSocket)).toEqual([{ type: 'aiActions', playerId: 2, actions: ['right'] }]);
    router.handleGameMessage({ type: 'endGame' });
    expect(ai.playerId).toBeNull();
    expect(other.playerId).toBeNull();
    expect(sentMessages(aiSocket).at(-1)?.type).toBe('unassigned');
  });

  it('rejects duplicate or disconnected selections without changing the existing match', () => {
    const { router, ai, gameSocket } = setup();
    router.handleGameMessage({ type: 'startGame', players: [ai.connectionId, 'human2'], config: BOT_CONFIG });
    router.handleGameMessage({ type: 'startGame', players: [ai.connectionId, ai.connectionId], config: BOT_CONFIG });
    router.handleGameMessage({ type: 'startGame', players: ['missing', 'human2'], config: BOT_CONFIG });
    expect(ai.playerId).toBe(1);
    expect(sentMessages(gameSocket).map(message => message.type)).toEqual(['matchStarted', 'matchError', 'matchError']);
  });
});
