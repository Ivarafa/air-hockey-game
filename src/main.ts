import './style.css';
import { AppController } from './core/AppController';

// Reflection: Main entry point now uses AppController to manage the overall
// application state (menu vs game). This separation allows for clean transitions
// between different application states while maintaining focused responsibilities.

function main(): void {
  const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
  const scoreElement = document.getElementById('scoreDisplay') as HTMLDivElement;

  if (!canvas) {
    throw new Error('Game canvas not found');
  }
  if (!scoreElement) {
    throw new Error('Score display element not found');
  }

  // Initialize application controller
  const app = new AppController(canvas);

  // Update score display
  function updateScoreDisplay(): void {
    const currentState = app.getCurrentState();
    const score = app.getCurrentScore();
    
    if (currentState === 'game' && score) {
      const scoreNumbers = scoreElement.querySelector('.score-numbers');
      if (scoreNumbers) {
        scoreNumbers.textContent = `${score.player1} - ${score.player2}`;
      }
      scoreElement.style.display = 'flex';
    } else {
      scoreElement.style.display = 'none';
    }
  }

  // Main application loop
  function appLoop(currentTime: number): void {
    app.update(currentTime);
    app.render();
    updateScoreDisplay();
    requestAnimationFrame(appLoop);
  }

  // Start the application
  app.start();
  console.log('Starting Air Hockey Application...');
  requestAnimationFrame(appLoop);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  main();
}
