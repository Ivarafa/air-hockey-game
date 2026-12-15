import type { GameState, GameAction, SerializableGameState } from '../types.ts';
import { GAME_CONFIG, FIELD_BOUNDS, GOALS, PADDLE_BOUNDS } from '../types.ts';
import { Player } from '../entities/Player.ts';
import { Puck } from '../entities/Puck.ts';
import { CollisionSystem } from './CollisionSystem.ts';

export class Game {
  private player1: Player;
  private player2: Player;
  private puck: Puck;
  private collisionSystem: CollisionSystem;
  private gameState: GameState = 'ongoing';
  private score = { player1: 0, player2: 0 };
  private lastTime = 0;
  private accumulator = 0;
  private puckIdleTime = 0;
  private frameNumber = 0;
  private readonly timeLimit: number | null;
  private elapsedTime = 0;
  private goldenGoal = false;

  constructor(timeLimitSeconds: number | null = null) {
    this.timeLimit = timeLimitSeconds;
    this.collisionSystem = new CollisionSystem();
    
    this.player1 = new Player(1, 200, 300, { ...PADDLE_BOUNDS[1] });
    this.player2 = new Player(2, 600, 300, { ...PADDLE_BOUNDS[2] });
    this.puck = new Puck(400, 300);
  }

  public update(currentTime: number): void {
    const deltaTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;

    if (deltaTime > GAME_CONFIG.MAX_DELTA_TIME) return;

    if (this.gameState !== 'ongoing') {
      this.accumulator = 0;
      return;
    }

    const step = GAME_CONFIG.PHYSICS_TIMESTEP;
    this.accumulator += deltaTime;
    // Epsilon absorbs floating-point drift from millisecond timestamps.
    while (this.accumulator >= step - 1e-9 && this.gameState === 'ongoing') {
      this.step(step);
      this.accumulator -= step;
    }
    this.frameNumber++;
  }

  private step(deltaTime: number): void {
    this.player1.update(deltaTime);
    this.player2.update(deltaTime);
    this.puck.update(deltaTime);
    this.handleCollisions();
    if (!this.checkGoals()) {
      this.recoverIdlePuck(deltaTime);
    }
    this.advanceClock(deltaTime);
  }

  // Public interface for input system
  public getPlayer1(): Player {
    return this.player1;
  }

  public getPlayer2(): Player {
    return this.player2;
  }

  public getPuck(): Puck {
    return this.puck;
  }

  public getGameState(): GameState {
    return this.gameState;
  }

  public getScore(): { player1: number; player2: number } {
    return { ...this.score };
  }

  public getTimeRemaining(): number | null {
    return this.timeLimit === null ? null : Math.max(0, this.timeLimit - this.elapsedTime);
  }

  public isGoldenGoal(): boolean {
    return this.goldenGoal;
  }

  private handleCollisions(): void {
    this.collisionSystem.resolvePaddleCollision(this.player1, this.player2);

    this.collisionSystem.resolveAllWallCollisions(this.puck);
    this.collisionSystem.resolvePuckContacts(this.puck, this.player1, this.player2, this.puck.getSpeedMultiplier());
    this.collisionSystem.resolveAllWallCollisions(this.puck);
  }

  private checkGoals(): boolean {
    const goalResult = this.collisionSystem.checkGoalPocketCollision(this.puck);
    if (!goalResult.goalScored) return false;

    this.puckIdleTime = 0;
    if (goalResult.scoringPlayer === 1) {
      this.score.player1++;
    } else {
      this.score.player2++;
    }

    const gameIsOver = this.goldenGoal ||
      this.score.player1 >= GAME_CONFIG.WINNING_SCORE || this.score.player2 >= GAME_CONFIG.WINNING_SCORE;
    if (gameIsOver) {
      this.gameState = 'done';
    } else {
      this.resetPositions(goalResult.scoringPlayer === 1 ? 550 : 250);
    }
    return true;
  }

  // Reflection: the clock advances after goal checks so a goal on the final step still
  // counts, and the time-up decision then sees the final regulation score.
  private advanceClock(deltaTime: number): void {
    if (this.timeLimit === null || this.goldenGoal || this.gameState !== 'ongoing') return;

    this.elapsedTime += deltaTime;
    if (this.elapsedTime + 1e-9 < this.timeLimit) return;

    this.elapsedTime = this.timeLimit;
    if (this.score.player1 !== this.score.player2) {
      this.gameState = 'done';
      return;
    }
    this.goldenGoal = true;
    this.puck.setSpeedMultiplier(GAME_CONFIG.GOLDEN_GOAL_PUCK_SPEED_MULTIPLIER);
    this.puckIdleTime = 0;
    this.resetPositions(400);
  }

  private recoverIdlePuck(deltaTime: number): void {
    if (this.puck.getSpeed() > GAME_CONFIG.PUCK_MIN_SPEED) {
      this.puckIdleTime = 0;
      return;
    }

    this.puckIdleTime += deltaTime;
    // Match the fixed-step accumulator's tolerance for floating-point drift.
    if (this.puckIdleTime + 1e-9 < GAME_CONFIG.PUCK_IDLE_TIMEOUT) return;

    const angle = Math.random() * Math.PI * 2;
    const kickSpeed = GAME_CONFIG.PUCK_IDLE_KICK_SPEED * this.puck.getSpeedMultiplier();
    this.puck.velocity.x = Math.cos(angle) * kickSpeed;
    this.puck.velocity.y = Math.sin(angle) * kickSpeed;
    this.puckIdleTime = 0;
  }

  private resetPositions(puckX: number): void {
    this.player1.position.x = 200;
    this.player1.position.y = 300;
    this.player1.velocity.x = 0;
    this.player1.velocity.y = 0;

    this.player2.position.x = 600;
    this.player2.position.y = 300;
    this.player2.velocity.x = 0;
    this.player2.velocity.y = 0;

    this.puck.reset(puckX, 300);
  }

  // Toggle pause state
  public togglePause(): void {
    if (this.gameState === 'ongoing') {
      this.gameState = 'paused';
    } else if (this.gameState === 'paused') {
      this.gameState = 'ongoing';
    }
  }

  public applyApiActions(playerId: 1 | 2, actions: GameAction[]): void {
    const player = playerId === 1 ? this.player1 : this.player2;
    player.setActions(actions);
  }

  public getSerializableState(): SerializableGameState {
    return {
      players: [
        {
          id: 1,
          x: this.player1.position.x,
          y: this.player1.position.y,
          vx: this.player1.velocity.x,
          vy: this.player1.velocity.y,
          bounds: { ...this.player1.bounds },
          activeActions: this.player1.getActiveActions(),
        },
        {
          id: 2,
          x: this.player2.position.x,
          y: this.player2.position.y,
          vx: this.player2.velocity.x,
          vy: this.player2.velocity.y,
          bounds: { ...this.player2.bounds },
          activeActions: this.player2.getActiveActions(),
        },
      ],
      puck: {
        x: this.puck.position.x,
        y: this.puck.position.y,
        vx: this.puck.velocity.x,
        vy: this.puck.velocity.y,
      },
      score: { ...this.score },
      gameState: this.gameState,
      timeRemaining: this.getTimeRemaining(),
      goldenGoal: this.goldenGoal,
      timestamp: Date.now(),
      frameNumber: this.frameNumber,
      fieldBounds: { ...FIELD_BOUNDS },
      goals: {
        player1: { goalLine: { ...GOALS.player1.goalLine } },
        player2: { goalLine: { ...GOALS.player2.goalLine } },
      },
    };
  }
}
