import type { GameState, GameMode, GameAction, Bounds, SerializableGameState } from '../types';
import { GAME_CONFIG } from '../types';
import { Renderer } from './Renderer';
import { Player } from '../entities/Player';
import { Puck } from '../entities/Puck';
import { CollisionSystem } from './CollisionSystem';

export class Game {
  private renderer: Renderer;
  private player1: Player;
  private player2: Player;
  private puck: Puck;
  private collisionSystem: CollisionSystem;
  private gameState: GameState = 'ongoing';
  private score = { player1: 0, player2: 0 };
  private lastTime = 0;
  private frameNumber = 0;
  private readonly mode: GameMode;

  constructor(canvas: HTMLCanvasElement, mode: GameMode = 'player-vs-player') {
    this.mode = mode;
    this.renderer = new Renderer(canvas);
    this.collisionSystem = new CollisionSystem();
    
    const player1Bounds: Bounds = {
      minX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
      maxX: GAME_CONFIG.CANVAS_WIDTH / 2,
      minY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
      maxY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PADDLE_RADIUS
    };

    const player2Bounds: Bounds = {
      minX: GAME_CONFIG.CANVAS_WIDTH / 2,
      maxX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - GAME_CONFIG.PADDLE_RADIUS,
      minY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
      maxY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PADDLE_RADIUS
    };

    this.player1 = new Player(1, 200, 300, player1Bounds);
    this.player2 = new Player(2, 600, 300, player2Bounds);
    this.puck = new Puck(400, 300);
  }

  public update(currentTime: number): void {
    try {
      const deltaTime = (currentTime - this.lastTime) / 1000;
      this.lastTime = currentTime;

      if (deltaTime > GAME_CONFIG.MAX_DELTA_TIME) return;

      if (this.gameState === 'ongoing') {
        this.player1.update(deltaTime);
        this.player2.update(deltaTime);
        this.puck.update(deltaTime);

        this.handleCollisions();
        this.checkGoals();
        this.frameNumber++;
      }
    } catch (error) {
      console.error('Error in game update:', error);
    }
  }

  public render(): void {
    this.renderer.clear();
    this.renderer.drawField();
    const ctx = this.renderer.getContext();
    this.player1.render(ctx);
    this.player2.render(ctx);
    this.puck.render(ctx);
  }

  // Public interface for input system
  public getPlayer1(): Player {
    return this.player1;
  }

  public getPlayer2(): Player {
    return this.player2;
  }

  public getGameState(): GameState {
    return this.gameState;
  }

  public getScore(): { player1: number; player2: number } {
    return { ...this.score };
  }

  private handleCollisions(): void {
    const puckPlayer1Collision = this.collisionSystem.checkCircleCollision(this.puck, this.player1);
    if (puckPlayer1Collision.hasCollision) {
      this.collisionSystem.resolvePuckPaddleCollision(this.puck, this.player1, puckPlayer1Collision);
    }

    const puckPlayer2Collision = this.collisionSystem.checkCircleCollision(this.puck, this.player2);
    if (puckPlayer2Collision.hasCollision) {
      this.collisionSystem.resolvePuckPaddleCollision(this.puck, this.player2, puckPlayer2Collision);
    }

    const paddleCollision = this.collisionSystem.checkCircleCollision(this.player1, this.player2);
    if (paddleCollision.hasCollision) {
      this.collisionSystem.resolveCollision(this.player1, this.player2, paddleCollision);
    }

    // Wall resolution — handles corners in a single pass.
    this.collisionSystem.resolveAllWallCollisions(this.puck);

    // Second paddle-puck pass: wall resolution may have pushed the puck back into a paddle.
    // If still overlapping, the puck is wall-constrained — stop the paddle from driving further.
    for (const paddle of [this.player1, this.player2]) {
      const col = this.collisionSystem.checkCircleCollision(this.puck, paddle);
      if (col.hasCollision && col.normal) {
        this.collisionSystem.resolvePuckPaddleCollision(this.puck, paddle, col);
        // col.normal points from puck → paddle; dot < 0 means paddle is moving toward puck
        const dot = paddle.velocity.x * col.normal.x + paddle.velocity.y * col.normal.y;
        if (dot < 0) {
          paddle.velocity.x -= dot * col.normal.x;
          paddle.velocity.y -= dot * col.normal.y;
        }
      }
    }
  }

  private checkGoals(): void {
    const goalResult = this.collisionSystem.checkGoalPocketCollision(this.puck);
    if (goalResult.goalScored) {
      if (goalResult.scoringPlayer === 1) {
        this.score.player1++;
      } else {
        this.score.player2++;
      }

    const gameIsOver = this.score.player1 >= GAME_CONFIG.WINNING_SCORE || this.score.player2 >= GAME_CONFIG.WINNING_SCORE;
    if (gameIsOver) {
    this.gameState = 'done';
    } else {
    this.resetAfterGoal(goalResult.scoringPlayer);
    }
    }
  }

  private resetAfterGoal(scoringPlayer: number): void {
    this.player1.position.x = 200;
    this.player1.position.y = 300;
    this.player1.velocity.x = 0;
    this.player1.velocity.y = 0;

    this.player2.position.x = 600;
    this.player2.position.y = 300;
    this.player2.velocity.x = 0;
    this.player2.velocity.y = 0;

    if (scoringPlayer === 1) {
      this.puck.reset(550, 300);
    } else {
      this.puck.reset(250, 300);
    }
  }

  // Toggle pause state
  public togglePause(): void {
    if (this.gameState === 'ongoing') {
      this.gameState = 'paused';
    } else if (this.gameState === 'paused') {
      this.gameState = 'ongoing';
    }
  }

  public getMode(): GameMode {
    return this.mode;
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
      timestamp: Date.now(),
      frameNumber: this.frameNumber,
      fieldBounds: {
        left: GAME_CONFIG.FIELD_MARGIN,
        right: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH,
        top: GAME_CONFIG.FIELD_MARGIN,
        bottom: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT,
      },
      goals: {
        player1: {
          goalLine: {
            x: GAME_CONFIG.FIELD_MARGIN,
            y1: GAME_CONFIG.GOAL_OPENING_Y_START,
            y2: GAME_CONFIG.GOAL_OPENING_Y_END,
          },
        },
        player2: {
          goalLine: {
            x: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH,
            y1: GAME_CONFIG.GOAL_OPENING_Y_START,
            y2: GAME_CONFIG.GOAL_OPENING_Y_END,
          },
        },
      },
    };
  }
}
