import './style.css';
import { Game } from './core/Game';
import { InputManager } from './core/InputManager';

// Reflection: Main entry point is simple and focused on initialization.
// It creates the game instance and starts the game loop without cluttering
// the code with implementation details.

function main(): void {
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  const scoreElement = document.getElementById('score') as HTMLElement;
  const statusElement = document.getElementById('status') as HTMLElement;

  if (!canvas || !scoreElement || !statusElement) {
    throw new Error('Required DOM elements not found');
  }

  // Initialize game and input manager
  const game = new Game(canvas);
  const inputManager = new InputManager(game);

  // Update score display
  function updateUI(): void {
    const score = game.getScore();
    scoreElement.textContent = `PLAYER 1: ${score.player1} - ${score.player2} :PLAYER 2`;

    const gameState = game.getGameState();
    if (gameState === 'paused') {
      statusElement.textContent = 'PAUSED - Press ESC to resume';
    } else if (gameState === 'done') {
      const winner = score.player1 >= 7 ? 'PLAYER 1' : 'PLAYER 2';
      statusElement.textContent = `GAME OVER - ${winner} WINS!`;
    } else {
      statusElement.textContent = '';
    }
  }

  // Main game loop
  function gameLoop(currentTime: number): void {
    game.update(currentTime);
    game.render();
    updateUI();
    requestAnimationFrame(gameLoop);
  }

  // Start the game
  console.log('Starting Air Hockey Game...');
  requestAnimationFrame(gameLoop);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}
