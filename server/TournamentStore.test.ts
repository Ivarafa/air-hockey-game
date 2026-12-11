import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { ConnectionManager } from './ConnectionManager.ts';
import { MessageRouter } from './MessageRouter.ts';
import { TournamentStore } from './TournamentStore.ts';
import { Game } from '../src/core/Game.ts';
import { GAME_CONFIG } from '../src/types.ts';

function socket() {
  return { readyState: WebSocket.OPEN, send: vi.fn() } as unknown as WebSocket & { send: ReturnType<typeof vi.fn> };
}

describe('tournament records', () => {
  let directory: string;
  let file: string;
  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'air-hockey-tournament-test-'));
    file = join(directory, 'results.json');
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    rmSync(directory, { recursive: true, force: true });
  });

  it('persists separate named tournaments and their results across reloads', () => {
    const store = new TournamentStore(file);
    const first = store.create('First');
    const second = store.create('Second');
    store.record(first.id, ['Alpha', 'Beta'], [7, 3]);
    store.record(second.id, ['Beta', 'Alpha'], [7, 6]);
    const restored = new TournamentStore(file).list();
    expect(restored).toHaveLength(2);
    expect(restored[0].results).toMatchObject([{ players: ['Alpha', 'Beta'], score: [7, 3] }]);
    expect(restored[1].results).toMatchObject([{ players: ['Beta', 'Alpha'], score: [7, 6] }]);
    expect(() => store.create('  ')).toThrow('Tournament name');
  });

  it('rejects corrupt data rather than silently discarding it', () => {
    writeFileSync(file, '{"broken":true}');
    expect(() => new TournamentStore(file)).toThrow('Invalid tournament data');
  });

  it('requires uniquely named bots and saves a finished match exactly once, retrying failed writes', () => {
    vi.useFakeTimers();
    const store = new TournamentStore(file);
    const tournament = store.create('Finals');
    const connections = new ConnectionManager();
    const host = socket();
    connections.registerGameClient(host);
    const alpha = connections.registerAi(socket(), 'Alpha');
    const beta = connections.registerAi(socket(), 'Beta');
    const duplicate = connections.registerAi(socket(), 'alpha');
    const router = new MessageRouter(connections, store);
    expect(router.setTournament(tournament.id)).toBe(true);
    router.handleGameMessage({ type: 'startGame', players: ['human1', beta.connectionId] });
    router.handleGameMessage({ type: 'startGame', players: [alpha.connectionId, beta.connectionId] });
    expect(host.send.mock.calls.map(([payload]) => JSON.parse(payload).type)).toEqual(['matchError', 'matchError']);
    connections.removeAi(duplicate.connectionId);

    const update = Game.prototype.update;
    let time = 0;
    vi.spyOn(Game.prototype, 'update').mockImplementation(function (this: Game) {
      this.getPuck().position.x = GAME_CONFIG.FIELD_MARGIN;
      update.call(this, time);
      time += 20;
    });
    const record = vi.spyOn(store, 'record').mockImplementationOnce(() => { throw new Error('disk full'); });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    router.handleGameMessage({ type: 'startGame', players: [alpha.connectionId, beta.connectionId] });
    vi.advanceTimersByTime(300);
    expect(router.hasPendingResult()).toBe(true);
    expect(store.list()[0].results).toHaveLength(0);
    router.handleGameMessage({ type: 'endGame' });
    expect(router.hasMatch()).toBe(true);
    router.handleGameMessage({ type: 'retryTournamentSave' });
    expect(router.hasPendingResult()).toBe(false);
    expect(store.list()[0].results).toMatchObject([{ players: ['Alpha', 'Beta'], score: [0, 7] }]);
    expect(new TournamentStore(file).list()[0].results).toHaveLength(1);
    router.handleGameMessage({ type: 'retryTournamentSave' });
    expect(record).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalled();
    router.clearMatch();
  });
});
