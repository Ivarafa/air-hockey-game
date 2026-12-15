import './style.css';
import { AppController } from './core/AppController';

// Reflection: Main entry point now uses AppController to manage the overall
// application state (menu vs game). This separation allows for clean transitions
// between different application states while maintaining focused responsibilities.

function main(): void {
  try {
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
    const scoreValue = scoreElement.querySelector<HTMLElement>('#score-value')!;
    const matchClock = scoreElement.querySelector<HTMLElement>('#match-clock')!;

  function formatClock(seconds: number): string {
    const whole = Math.ceil(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  // Update score display
  function updateScoreDisplay(): void {
    const currentState = app.getCurrentState();
    const score = app.getCurrentScore();
    const clock = app.getMatchClock();
    
    if (currentState === 'game' && score) {
      scoreValue.textContent = `${score.player1} - ${score.player2}`;
      if (clock?.goldenGoal) {
        matchClock.textContent = 'GOLDEN GOAL';
      } else if (clock?.timeRemaining !== null && clock?.timeRemaining !== undefined) {
        matchClock.textContent = formatClock(clock.timeRemaining);
      }
      matchClock.classList.toggle('golden-goal', !!clock?.goldenGoal);
      matchClock.hidden = !clock || (clock.timeRemaining === null && !clock.goldenGoal);
      scoreElement.style.display = 'flex';
    } else {
      scoreElement.style.display = 'none';
    }
  }

  // Main application loop
  function appLoop(): void {
    app.render();
    updateScoreDisplay();
    requestAnimationFrame(appLoop);
  }

    // Start the application
    app.start();
    console.log('Starting Air Hockey Application...');
    requestAnimationFrame(appLoop);
    
    // Add cleanup on window unload
    window.addEventListener('beforeunload', () => {
      app.dispose();
    });
    
  } catch (error) {
    console.error('Failed to initialize Air Hockey game:', error);
    document.body.innerHTML = `
      <div style="color: white; text-align: center; padding: 50px; font-family: monospace;">
        <h1>Game Failed to Load</h1>
        <p>Error: ${error instanceof Error ? error.message : 'Unknown error'}</p>
        <p>Please refresh the page to try again.</p>
      </div>
    `;
  }
}

// Initialize when DOM is ready
try {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
  } else {
    main();
  }
} catch (error) {
  console.error('Critical initialization error:', error);
}
