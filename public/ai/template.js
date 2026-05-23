export const name = 'Template';
export const description = 'Starter AI — copy this file to build your own';

/**
 * Export a single `getActions` function. Called once per game frame.
 * Return any combination of: 'up', 'down', 'left', 'right' (or []).
 *
 * Useful fields on gameState:
 *
 *   .players[]  { id, x, y, vx, vy, bounds: { minX, maxX, minY, maxY } }
 *   .puck       { x, y, vx, vy }
 *   .score      { player1, player2 }
 *   .gameState  'ongoing' | 'paused' | 'done'
 *   .fieldBounds  { left, right, top, bottom }       — wall positions
 *   .goals.player1.goalLine  { x, y1, y2 }           — P1 scores here
 *   .goals.player2.goalLine  { x, y1, y2 }           — P2 scores here
 *   .frameNumber
 *
 * Derived values you may find useful:
 *   const midX = (gameState.fieldBounds.left + gameState.fieldBounds.right) / 2;
 */
export function getActions(gameState, playerId) {
  const me = gameState.players.find(p => p.id === playerId);
  const puck = gameState.puck;

  if (!me) return [];

  const actions = [];

  // Example: move right if puck is to the right of the paddle
  if (puck.x > me.x + 5) actions.push('right');
  if (puck.x < me.x - 5) actions.push('left');

  // Example: move down if puck is below the paddle
  if (puck.y > me.y + 5) actions.push('down');
  if (puck.y < me.y - 5) actions.push('up');

  return actions;
}
