import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Tournament, TournamentResult } from '../src/types.ts';

export class TournamentStore {
  private tournaments: Tournament[];
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
    try {
      const data: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
      if (!Array.isArray(data) || !data.every(isTournament)) throw new Error('Invalid tournament data');
      this.tournaments = data;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') this.tournaments = [];
      else throw error;
    }
  }

  public list(): Tournament[] {
    return structuredClone(this.tournaments);
  }

  public create(name: unknown): Tournament {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 80 || /[\u0000-\u001f\u007f]/.test(name)) {
      throw new Error('Tournament name must be 1-80 characters without control characters.');
    }
    const tournament: Tournament = { id: randomUUID(), name: name.trim(), results: [] };
    this.save([...this.tournaments, tournament]);
    return tournament;
  }

  public has(id: unknown): id is string {
    return typeof id === 'string' && this.tournaments.some(t => t.id === id);
  }

  public record(id: string, players: [string, string], score: [number, number]): void {
    const tournament = this.tournaments.find(t => t.id === id);
    if (!tournament) throw new Error('Tournament not found');
    const result: TournamentResult = { id: randomUUID(), players, score, finishedAt: new Date().toISOString() };
    this.save(this.tournaments.map(t => t.id === id ? { ...t, results: [...t.results, result] } : t));
  }

  private save(tournaments: Tournament[]): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.${randomUUID()}.tmp`;
    try {
      writeFileSync(temporary, JSON.stringify(tournaments, null, 2), { mode: 0o600, flag: 'wx' });
      renameSync(temporary, this.filePath);
    } catch (error) {
      try {
        if (existsSync(temporary)) unlinkSync(temporary);
      } catch (cleanupError) {
        console.error('[server] Could not remove temporary tournament file:', cleanupError);
      }
      throw error;
    }
    this.tournaments = tournaments;
  }
}

function isTournament(value: unknown): value is Tournament {
  if (!value || typeof value !== 'object') return false;
  const tournament = value as Record<string, unknown>;
  return typeof tournament.id === 'string' && typeof tournament.name === 'string' &&
    Array.isArray(tournament.results) && tournament.results.every(result =>
      result && typeof result === 'object' &&
      typeof result.id === 'string' && typeof result.finishedAt === 'string' &&
      Array.isArray(result.players) && result.players.length === 2 &&
      result.players.every((player: unknown) => typeof player === 'string') &&
      Array.isArray(result.score) && result.score.length === 2 &&
      result.score.every((score: unknown) => typeof score === 'number' && Number.isInteger(score) && score >= 0));
}
