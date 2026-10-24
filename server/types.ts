import type { WebSocket } from 'ws';

export type GameAction = 'left' | 'right' | 'up' | 'down';
export const VALID_ACTIONS = new Set<string>(['left', 'right', 'up', 'down']);

export type ServerGameMode = 'player-vs-player' | 'player-vs-api' | 'api-vs-api';

const BOUNDS_SCHEMA = { minX: 'number', maxX: 'number', minY: 'number', maxY: 'number' } as const;
const GOAL_SCHEMA = { goalLine: { x: 'number', y1: 'number', y2: 'number' } } as const;

// Allowlisted shape of the static config the game client sends once per game.
export const BOT_CONFIG_SCHEMA = {
  fieldBounds: { left: 'number', right: 'number', top: 'number', bottom: 'number' },
  goals: { player1: GOAL_SCHEMA, player2: GOAL_SCHEMA },
  paddleBounds: { 1: BOUNDS_SCHEMA, 2: BOUNDS_SCHEMA },
  paddleRadius: 'number',
  puckRadius: 'number',
  paddleMaxSpeed: 'number',
  baseAcceleration: 'number',
  frictionCoefficient: 'number',
  puckMaxSpeed: 'number',
  puckMinSpeed: 'number',
  paddleVelocityTransfer: 'number',
  puckIdleTimeout: 'number',
  puckIdleKickSpeed: 'number',
  physicsTimestep: 'number',
} as const;

type SchemaNode = 'number' | { readonly [key: string]: SchemaNode };
type FromSchema<S> = S extends 'number' ? number : { -readonly [K in keyof S]: FromSchema<S[K]> };

export type BotConfig = FromSchema<typeof BOT_CONFIG_SCHEMA>;

function sanitizeNode(raw: unknown, schema: SchemaNode): unknown {
  if (schema === 'number') {
    return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return undefined;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(schema)) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) return undefined;
    const value = sanitizeNode((raw as Record<string, unknown>)[key], schema[key]);
    if (value === undefined) return undefined;
    result[key] = value;
  }
  return result;
}

// Copies only allowlisted finite numbers; rejects the whole payload if any field is missing or invalid.
export function sanitizeBotConfig(raw: unknown): BotConfig | null {
  return (sanitizeNode(raw, BOT_CONFIG_SCHEMA) as BotConfig | undefined) ?? null;
}

export interface AiClient {
  ws: WebSocket;
  connectionId: string;
  playerId: 1 | 2;
}
