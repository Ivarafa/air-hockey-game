// Game Constants - Centralized configuration following DRY principle
export const GAME_CONFIG = {
  // Canvas dimensions
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,
  
  // Field dimensions
  FIELD_WIDTH: 700,
  FIELD_HEIGHT: 500,
  FIELD_MARGIN: 50,
  
  // Game objects
  PADDLE_RADIUS: 20,
  PUCK_RADIUS: 10,
  
  // Physics constants
  PADDLE_MAX_SPEED: 300,
  BASE_ACCELERATION: 1800,
  FRICTION_COEFFICIENT: 0.85, // Speed retained per second; lower means stronger slowdown.
  PUCK_MAX_SPEED: 600,
  PUCK_MIN_SPEED: 5,
  PUCK_IDLE_TIMEOUT: 6,
  PUCK_IDLE_KICK_SPEED: 250,
  PADDLE_VELOCITY_TRANSFER: 0.4,
  
  // Goal configuration
  GOAL_OPENING_HEIGHT: 120,
  GOAL_OPENING_Y_START: 240,  // Centered in field: 50 + (500-120)/2 = 240
  GOAL_OPENING_Y_END: 360,    // 240 + 120 = 360
  GOAL_POCKET_DEPTH: 30,
  
  // Colors (following requirements)
  COLORS: {
    BACKGROUND: '#000000',
    FIELD: '#FFFFFF',
    BOUNDARIES: '#808080',
    CENTER_LINE: '#90EE90', // Faded green
    PLAYER1_PADDLE: '#FF0000', // Red
    PLAYER2_PADDLE: '#0000FF', // Blue
    PUCK: '#8B4513', // Saddle brown
    GOAL_OPENING: '#000000', // Black
  },
  
  // Game rules
  WINNING_SCORE: 7,
  TARGET_FPS: 60,
  MATCH_TIME_LIMIT_MIN_SECONDS: 10,
  MATCH_TIME_LIMIT_MAX_SECONDS: 3600,
  GOLDEN_GOAL_PUCK_SPEED_MULTIPLIER: 2,
  
  // Menu layout constants
  MENU: {
    MAIN_MENU_START_Y: 220,
    MAIN_MENU_OPTION_HEIGHT: 50,
    MAIN_MENU_OPTION_COUNT: 4,
    
    PAUSE_MENU_WIDTH: 300,
    PAUSE_MENU_HEIGHT: 200,
    PAUSE_MENU_START_Y_OFFSET: 110,
    PAUSE_MENU_OPTION_HEIGHT: 40,
    PAUSE_MENU_OPTION_COUNT: 2,
    PAUSE_MENU_OPTION_PADDING: 20,
    
    SCORE_DISPLAY_MIN_WIDTH: 400,
    SCORE_DISPLAY_GAP: 20,

    LOBBY_START_BTN_WIDTH: 240,
    LOBBY_START_BTN_HEIGHT: 44,
    LOBBY_START_BTN_Y: 390,
  },
  
  // Performance constants
  // Fixed physics step for frame-rate independent, tunneling-resistant simulation
  PHYSICS_TIMESTEP: 1 / 120,
  MAX_DELTA_TIME: 0.1, // Skip frames if delta > 100ms
  CANVAS_CONTEXT_ALPHA: false, // Disable alpha for performance
} as const;

// Position and velocity interfaces
export interface Vector2D {
  x: number;
  y: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

// Game action types
export type GameAction = 'left' | 'right' | 'up' | 'down';

// Game states (simplified as per requirements)
export type GameState = 'ongoing' | 'paused' | 'done';

// Application states (menu vs game)
export type AppState = 'menu' | 'game';

export interface TournamentResult {
  id: string;
  players: [string, string];
  score: [number, number];
  finishedAt: string;
}

export interface Tournament {
  id: string;
  name: string;
  results: TournamentResult[];
}

// Menu types
export type MenuState = 'main' | 'instructions' | 'pause';

export interface MenuOption {
  id: string;
  label: string;
  action: () => void;
}

export interface FieldBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface GoalLine {
  x: number;
  y1: number;
  y2: number;
}

export interface Goals {
  player1: { goalLine: GoalLine };
  player2: { goalLine: GoalLine };
}

export const FIELD_BOUNDS: FieldBounds = {
  left: GAME_CONFIG.FIELD_MARGIN,
  right: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH,
  top: GAME_CONFIG.FIELD_MARGIN,
  bottom: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT,
};

export const GOALS: Goals = {
  player1: { goalLine: { x: FIELD_BOUNDS.left, y1: GAME_CONFIG.GOAL_OPENING_Y_START, y2: GAME_CONFIG.GOAL_OPENING_Y_END } },
  player2: { goalLine: { x: FIELD_BOUNDS.right, y1: GAME_CONFIG.GOAL_OPENING_Y_START, y2: GAME_CONFIG.GOAL_OPENING_Y_END } },
};

export const PADDLE_BOUNDS: { 1: Bounds; 2: Bounds } = {
  1: {
    minX: FIELD_BOUNDS.left + GAME_CONFIG.PADDLE_RADIUS,
    maxX: GAME_CONFIG.CANVAS_WIDTH / 2,
    minY: FIELD_BOUNDS.top + GAME_CONFIG.PADDLE_RADIUS,
    maxY: FIELD_BOUNDS.bottom - GAME_CONFIG.PADDLE_RADIUS,
  },
  2: {
    minX: GAME_CONFIG.CANVAS_WIDTH / 2,
    maxX: FIELD_BOUNDS.right - GAME_CONFIG.PADDLE_RADIUS,
    minY: FIELD_BOUNDS.top + GAME_CONFIG.PADDLE_RADIUS,
    maxY: FIELD_BOUNDS.bottom - GAME_CONFIG.PADDLE_RADIUS,
  },
};

// Static physics/size/geometry constants sent once to API bots at game start
export interface BotConfig {
  fieldBounds: FieldBounds;
  goals: Goals;
  paddleBounds: { 1: Bounds; 2: Bounds };
  paddleRadius: number;
  puckRadius: number;
  paddleMaxSpeed: number;
  baseAcceleration: number;
  frictionCoefficient: number;
  puckMaxSpeed: number;
  puckMinSpeed: number;
  paddleVelocityTransfer: number;
  puckIdleTimeout: number;
  puckIdleKickSpeed: number;
  physicsTimestep: number;
}

export const BOT_CONFIG: BotConfig = {
  fieldBounds: FIELD_BOUNDS,
  goals: GOALS,
  paddleBounds: PADDLE_BOUNDS,
  paddleRadius: GAME_CONFIG.PADDLE_RADIUS,
  puckRadius: GAME_CONFIG.PUCK_RADIUS,
  paddleMaxSpeed: GAME_CONFIG.PADDLE_MAX_SPEED,
  baseAcceleration: GAME_CONFIG.BASE_ACCELERATION,
  frictionCoefficient: GAME_CONFIG.FRICTION_COEFFICIENT,
  puckMaxSpeed: GAME_CONFIG.PUCK_MAX_SPEED,
  puckMinSpeed: GAME_CONFIG.PUCK_MIN_SPEED,
  paddleVelocityTransfer: GAME_CONFIG.PADDLE_VELOCITY_TRANSFER,
  puckIdleTimeout: GAME_CONFIG.PUCK_IDLE_TIMEOUT,
  puckIdleKickSpeed: GAME_CONFIG.PUCK_IDLE_KICK_SPEED,
  physicsTimestep: GAME_CONFIG.PHYSICS_TIMESTEP,
};

// Serializable game state sent over WebSocket
export interface SerializableGameState {
  players: Array<{
    id: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    bounds: { minX: number; maxX: number; minY: number; maxY: number };
    activeActions: GameAction[];
  }>;
  puck: { x: number; y: number; vx: number; vy: number };
  score: { player1: number; player2: number };
  gameState: GameState;
  // Seconds left in regulation, or null when the match has no time limit.
  timeRemaining: number | null;
  goldenGoal: boolean;
  timestamp: number;
  frameNumber: number;
  fieldBounds: FieldBounds;
  goals: Goals;
}
