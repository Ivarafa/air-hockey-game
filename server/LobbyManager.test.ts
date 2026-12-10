import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { LobbyManager } from './LobbyManager.ts';

function socket(): WebSocket {
  return { readyState: WebSocket.OPEN, send: vi.fn() } as unknown as WebSocket;
}

describe('lobby isolation and lifetime', () => {
  let lobbies: LobbyManager;
  beforeEach(() => {
    vi.useFakeTimers();
    lobbies = new LobbyManager();
  });
  afterEach(() => {
    lobbies.dispose();
    vi.useRealTimers();
  });

  it('keeps player selections and matches isolated across ten lobbies', () => {
    const rooms = Array.from({ length: 10 }, () => lobbies.create());
    expect(new Set(rooms.map(room => room.code)).size).toBe(10);
    const clients = rooms.map(room => {
      const host = socket();
      const botSocket = socket();
      room.connections.registerGameClient(host);
      const bot = room.connections.registerAi(botSocket);
      return { host, botSocket, bot };
    });
    rooms.forEach((room, index) => {
      room.router.handleGameMessage({ type: 'startGame', players: ['human1', clients[index].bot.connectionId] });
    });
    vi.advanceTimersByTime(50);
    for (let i = 0; i < rooms.length; i++) {
      expect(clients[i].bot.playerId).toBe(2);
      expect(clients[i].host.send).toHaveBeenCalled();
      expect(clients[i].botSocket.send).toHaveBeenCalled();
      expect(rooms[i].connections.getAiByConnectionId(clients[(i + 1) % rooms.length].bot.connectionId)).toBeUndefined();
    }
    rooms[0].router.handleGameMessage({ type: 'endGame' });
    expect(clients[0].bot.playerId).toBeNull();
    expect(clients[1].bot.playerId).toBe(2);
  });

  it('expires only after five empty minutes and cancels cleanup on reconnect', () => {
    const room = lobbies.create();
    const host = socket();
    room.connections.registerGameClient(host);
    lobbies.releaseIfEmpty(room);
    vi.advanceTimersByTime(300_000);
    expect(lobbies.get(room.code.toLowerCase())).toBe(room);
    room.connections.removeGameClient(host);
    lobbies.releaseIfEmpty(room);
    vi.advanceTimersByTime(299_999);
    expect(lobbies.get(room.code)).toBe(room);
    lobbies.retain(room);
    room.connections.registerGameClient(host);
    vi.advanceTimersByTime(300_000);
    expect(lobbies.get(room.code)).toBe(room);
    room.connections.removeGameClient(host);
    lobbies.releaseIfEmpty(room);
    vi.advanceTimersByTime(300_000);
    expect(lobbies.get(room.code)).toBeUndefined();
    expect(lobbies.get('invalid')).toBeUndefined();
  });
});
