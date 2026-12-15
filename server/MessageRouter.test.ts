import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { WebSocket } from 'ws';
import { ConnectionManager } from './ConnectionManager.ts';
import { MessageRouter } from './MessageRouter.ts';
import { BOT_CONFIG_SCHEMA, sanitizeBotConfig } from './types.ts';
import { BOT_CONFIG, GAME_CONFIG } from '../src/types.ts';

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

describe('authoritative match routing', () => {
  let router: MessageRouter;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    router?.clearMatch();
    vi.useRealTimers();
  });

  function setup() {
    const connections = new ConnectionManager();
    router = new MessageRouter(connections);
    const aiSocket = fakeSocket();
    const gameSocket = fakeSocket();
    connections.registerGameClient(gameSocket);
    const ai = connections.registerAi(aiSocket);
    return { router, aiSocket, gameSocket, ai, connections };
  }

  it('creates server-owned state and config instead of trusting the game client', () => {
    const { router, aiSocket, gameSocket, ai } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], gameState: { frameNumber: 999 }, config: { paddleRadius: 999 } });
    const [, gameStart] = sentMessages(aiSocket);
    expect(gameStart.type).toBe('gameStart');
    expect(gameStart.config).toEqual(BOT_CONFIG);
    expect(gameStart.gameState).toMatchObject({ score: { player1: 0, player2: 0 }, puck: { x: 400, y: 300 } });
    expect(sentMessages(gameSocket)[0]).toMatchObject({ type: 'matchStarted', players: ['human1', ai.connectionId] });
  });

  it('routes server-generated frames and actions only to selected players', () => {
    const { router, ai, aiSocket, gameSocket, connections } = setup();
    const otherSocket = fakeSocket();
    const other = connections.registerAi(otherSocket);
    const third = connections.registerAi(fakeSocket());
    router.handleGameMessage({ type: 'startGame', players: [other.connectionId, ai.connectionId] });
    expect(other.playerId).toBe(1);
    expect(ai.playerId).toBe(2);
    expect(third.playerId).toBeNull();
    aiSocket.send.mockClear();
    otherSocket.send.mockClear();
    gameSocket.send.mockClear();

    router.handleGameMessage({ type: 'gameState', frameNumber: 999 });
    router.handleGameMessage({ type: 'humanActions', playerId: 2, actions: ['left'] });
    router.handleAiMessage({ type: 'actions', connectionId: third.connectionId, actions: ['left'] }, third.connectionId);
    router.handleAiMessage({ type: 'actions', connectionId: other.connectionId, actions: ['left'] }, ai.connectionId);
    router.handleAiMessage({ type: 'actions', connectionId: ai.connectionId, actions: ['right'] }, ai.connectionId);
    vi.advanceTimersByTime(40);
    expect(sentMessages(aiSocket)[0].type).toBe('gameState');
    expect(sentMessages(otherSocket)[0].type).toBe('gameState');
    expect(sentMessages(third.ws as ReturnType<typeof fakeSocket>).some(message => message.type === 'gameState')).toBe(false);
    expect(sentMessages(gameSocket).at(-1)).toMatchObject({
      type: 'gameState',
      players: [{ id: 1, activeActions: [] }, { id: 2, activeActions: ['right'] }],
    });
    router.handleGameMessage({ type: 'endGame' });
    expect(ai.playerId).toBeNull();
    expect(other.playerId).toBeNull();
    expect(sentMessages(aiSocket).at(-1)?.type).toBe('unassigned');
  });

  it.each([
    ['a string', '180'],
    ['a fraction', 90.5],
    ['below the minimum', GAME_CONFIG.MATCH_TIME_LIMIT_MIN_SECONDS - 1],
    ['above the maximum', GAME_CONFIG.MATCH_TIME_LIMIT_MAX_SECONDS + 1],
    ['NaN', NaN],
    ['an object', { seconds: 180 }],
  ])('rejects a time limit that is %s without starting a match', (_label, timeLimitSeconds) => {
    const { router, ai, gameSocket } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], timeLimitSeconds });
    expect(ai.playerId).toBeNull();
    expect(router.hasMatch()).toBe(false);
    expect(sentMessages(gameSocket).map(message => message.type)).toEqual(['matchError']);
  });

  it.each([undefined, null])('starts an untimed match when the time limit is %s', (timeLimitSeconds) => {
    const { router, ai, gameSocket } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], timeLimitSeconds });
    expect(sentMessages(gameSocket)[0]).toMatchObject({
      type: 'matchStarted', gameState: { timeRemaining: null, goldenGoal: false },
    });
  });

  it('creates the match with the validated time limit', () => {
    const { router, ai, gameSocket } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId], timeLimitSeconds: GAME_CONFIG.MATCH_TIME_LIMIT_MIN_SECONDS });
    expect(sentMessages(gameSocket)[0]).toMatchObject({
      type: 'matchStarted', gameState: { timeRemaining: GAME_CONFIG.MATCH_TIME_LIMIT_MIN_SECONDS, goldenGoal: false },
    });
  });

  it('rejects duplicate or disconnected selections without changing the existing match', () => {
    const { router, ai, gameSocket } = setup();
    router.handleGameMessage({ type: 'startGame', players: [ai.connectionId, ai.connectionId] });
    router.handleGameMessage({ type: 'startGame', players: ['missing', 'human2'] });
    expect(ai.playerId).toBeNull();
    router.handleGameMessage({ type: 'startGame', players: [ai.connectionId, 'human2'] });
    router.handleGameMessage({ type: 'startGame', players: ['human1', 'human2'] });
    expect(ai.playerId).toBe(1);
    expect(sentMessages(gameSocket).map(message => message.type)).toEqual(['matchError', 'matchError', 'matchStarted', 'matchError']);
  });

  it('keeps bot-only matches running without a game client and restores the current state on reconnect', () => {
    const { router, ai, aiSocket, gameSocket, connections } = setup();
    const other = connections.registerAi(fakeSocket());
    router.handleGameMessage({ type: 'startGame', players: [ai.connectionId, other.connectionId] });
    connections.removeGameClient(gameSocket);
    router.handleGameDisconnect();
    aiSocket.send.mockClear();
    vi.advanceTimersByTime(100);
    const states = sentMessages(aiSocket).filter(message => message.type === 'gameState');
    expect(states.length).toBeGreaterThan(1);
    expect(states.at(-1)?.frameNumber).toBeGreaterThan(states[0].frameNumber as number);
    const replacement = fakeSocket();
    connections.registerGameClient(replacement);
    router.syncGameClient();
    expect(sentMessages(replacement)[0]).toMatchObject({
      type: 'matchStarted', players: [ai.connectionId, other.connectionId], gameState: { gameState: 'ongoing' },
    });
  });

  it('pauses and clears human actions on browser disconnect, then resumes on reconnect', () => {
    const { router, ai, aiSocket, gameSocket, connections } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human2', ai.connectionId] });
    router.handleGameMessage({ type: 'humanActions', playerId: 1, actions: ['left'] });
    vi.advanceTimersByTime(40);
    connections.removeGameClient(gameSocket);
    router.handleGameDisconnect();
    expect(sentMessages(aiSocket).at(-1)).toMatchObject({
      type: 'gameState', gameState: 'paused', players: [{ activeActions: [] }, {}],
    });
    aiSocket.send.mockClear();
    vi.advanceTimersByTime(100);
    expect(sentMessages(aiSocket)).toEqual([]);
    const replacement = fakeSocket();
    connections.registerGameClient(replacement);
    router.syncGameClient();
    expect(sentMessages(replacement)[0]).toMatchObject({ type: 'matchStarted', gameState: { gameState: 'ongoing' } });
  });

  it('preserves a manually paused game across browser reconnect', () => {
    const { router, ai, gameSocket, connections } = setup();
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId] });
    router.handleGameMessage({ type: 'pauseGame' });
    connections.removeGameClient(gameSocket);
    router.handleGameDisconnect();
    const replacement = fakeSocket();
    connections.registerGameClient(replacement);
    router.syncGameClient();
    expect(sentMessages(replacement)[0]).toMatchObject({ gameState: { gameState: 'paused' } });
  });

  it('reports when there is no match and stops the timer after ending one', () => {
    const { router, ai, aiSocket, gameSocket } = setup();
    router.syncGameClient();
    expect(sentMessages(gameSocket).at(-1)).toEqual({ type: 'noActiveMatch' });
    router.handleGameMessage({ type: 'startGame', players: ['human1', ai.connectionId] });
    router.handleGameMessage({ type: 'endGame' });
    aiSocket.send.mockClear();
    vi.advanceTimersByTime(100);
    expect(sentMessages(aiSocket)).toEqual([]);
    router.syncGameClient();
    expect(sentMessages(gameSocket).at(-1)).toEqual({ type: 'noActiveMatch' });
  });
});
