import type { GameState, Bounds } from '../types';
import { GAME_CONFIG } from '../types';
import { Renderer } from './Renderer';
import { Player } from '../entities/Player';
import { Puck } from '../entities/Puck';
import { CollisionSystem } from './CollisionSystem';

// Reflection: Game class serves as the main controller, orchestrating
// entities, rendering, and game state. It follows the Single Responsibility
// Principle by delegating specific tasks to specialized classes.
// The update/render loop is clean and focused.

export class Game {
  private renderer: Renderer;
  private player1: Player;
  private player2: Player;
  private puck: Puck;
  private collisionSystem: CollisionSystem;
  private gameState: GameState = 'ongoing';
  private score = { player1: 0, player2: 0 };
  private lastTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas);
    this.collisionSystem = new CollisionSystem();
    
    // Initialize players with their movement bounds
    const player1Bounds: Bounds = {
      minX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
      maxX: GAME_CONFIG.CANVAS_WIDTH / 2, // Cannot cross center line
      minY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
      maxY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PADDLE_RADIUS
    };

    const player2Bounds: Bounds = {
      minX: GAME_CONFIG.CANVAS_WIDTH / 2, // Cannot cross center line
      maxX: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_WIDTH - GAME_CONFIG.PADDLE_RADIUS,
      minY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.PADDLE_RADIUS,
      maxY: GAME_CONFIG.FIELD_MARGIN + GAME_CONFIG.FIELD_HEIGHT - GAME_CONFIG.PADDLE_RADIUS
    };

    // Create players at starting positions
    this.player1 = new Player(1, 200, 300, player1Bounds);
    this.player2 = new Player(2, 600, 300, player2Bounds);

    // Create puck at center
    this.puck = new Puck(400, 300);
  }

  // Main game loop
  public update(currentTime: number): void {
    try {
      const deltaTime = (currentTime - this.lastTime) / 1000; // Convert to seconds
      this.lastTime = currentTime;

      // Skip update if delta time is too large (e.g., tab was inactive)
      if (deltaTime > GAME_CONFIG.MAX_DELTA_TIME) return;

      // Only update game objects if game is ongoing
      if (this.gameState === 'ongoing') {
        this.player1.update(deltaTime);
        this.player2.update(deltaTime);
        this.puck.update(deltaTime);

        // Handle collisions
        this.handleCollisions();

        // Check for goals
        this.checkGoals();
      }
    } catch (error) {
      console.error('Error in game update:', error);
    }
  }

  public render(): void {
    // Clear canvas and draw field
    this.renderer.clear();
    this.renderer.drawField();

    // Render game entities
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

  // Handle all collision detection and response
  private handleCollisions(): void {
    // Check puck-paddle collisions (puck cannot push paddles)
    const puckPlayer1Collision = this.collisionSystem.checkCircleCollision(this.puck, this.player1);
    if (puckPlayer1Collision.hasCollision) {
      this.collisionSystem.resolvePuckPaddleCollision(this.puck, this.player1, puckPlayer1Collision);
    }

    const puckPlayer2Collision = this.collisionSystem.checkCircleCollision(this.puck, this.player2);
    if (puckPlayer2Collision.hasCollision) {
      this.collisionSystem.resolvePuckPaddleCollision(this.puck, this.player2, puckPlayer2Collision);
    }

    // Check paddle-paddle collision
    const paddleCollision = this.collisionSystem.checkCircleCollision(this.player1, this.player2);
    if (paddleCollision.hasCollision) {
      this.collisionSystem.resolveCollision(this.player1, this.player2, paddleCollision);
    }

    // Check puck-wall collisions
    const puckWallCollision = this.collisionSystem.checkWallCollision(this.puck);
    if (puckWallCollision.hasCollision) {
      this.collisionSystem.resolveWallCollision(this.puck, puckWallCollision);
    }
  }

  // Check for goal scoring
  private checkGoals(): void {
    const goalResult = this.collisionSystem.checkGoalPocketCollision(this.puck);
    if (goalResult.goalScored) {
      if (goalResult.scoringPlayer === 1) {
        this.score.player1++;
      } else {
        this.score.player2++;
      }

      // Check for game end
      if (this.score.player1 >= GAME_CONFIG.WINNING_SCORE || this.score.player2 >= GAME_CONFIG.WINNING_SCORE) {
        this.gameState = 'done';
      } else {
        // Reset positions after goal
        this.resetAfterGoal(goalResult.scoringPlayer);
      }
    }
  }

  // Reset positions after a goal is scored
  private resetAfterGoal(scoringPlayer: number): void {
    // Reset paddle positions
    this.player1.position.x = 200;
    this.player1.position.y = 300;
    this.player1.velocity.x = 0;
    this.player1.velocity.y = 0;

    this.player2.position.x = 600;
    this.player2.position.y = 300;
    this.player2.velocity.x = 0;
    this.player2.velocity.y = 0;

    // Reset puck to the side that conceded the goal
    if (scoringPlayer === 1) {
      // Player 1 scored, reset puck on Player 2's side
      this.puck.reset(550, 300);
    } else {
      // Player 2 scored, reset puck on Player 1's side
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
}
