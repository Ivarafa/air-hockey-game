export const name = 'Template';
export const description = 'Starter AI — copy this file to build your own';

/**
 * setup(config, playerId) initializes constants and resets per-game state.
 * It runs before actions, and again for new games or player reassignment.
 * getActions(gameState) is called once per game frame.
 * Return any combination of: 'up', 'down', 'left', 'right' (or []).
 *
 * Useful fields on gameState (per frame):
 *
 *   .players[]  { id, x, y, vx, vy }
 *   .puck       { x, y, vx, vy }
 *   .score      { player1, player2 }
 *   .gameState  'ongoing' | 'paused' | 'done'
 *   .timeRemaining  seconds left, or null without a time limit
 *   .goldenGoal     true after a timed draw: next goal wins, puck speed doubled
 *   .frameNumber
 *
 * `config` holds static constants, delivered to setup when available.
 * Read geometry and physics from here instead of hardcoding:
 *   .fieldBounds  { left, right, top, bottom }          — wall positions
 *   .goals.player1.goalLine  { x, y1, y2 }              — P1 defends this
 *   .goals.player2.goalLine  { x, y1, y2 }              — P2 defends this
 *   .paddleBounds[playerId]  { minX, maxX, minY, maxY } — where your paddle can move
 *   paddleRadius, puckRadius, paddleMaxSpeed, baseAcceleration, frictionCoefficient,
 *   puckMaxSpeed, puckMinSpeed, paddleVelocityTransfer, puckIdleTimeout,
 *   puckIdleKickSpeed, physicsTimestep
 *
 * Derived values you may find useful:
 *   const midX = (config.fieldBounds.left + config.fieldBounds.right) / 2;
 */
let playerId;
let deadzone;

export function setup(config, assignedPlayerId) {
  playerId = assignedPlayerId;
  deadzone = config.puckRadius / 2;
}

export function getActions(gameState) {
  const me = gameState.players.find(p => p.id === playerId);
  const puck = gameState.puck;

  if (!me) return [];

  const actions = [];

  // Example: move right if puck is to the right of the paddle
  if (puck.x > me.x + deadzone) actions.push('right');
  if (puck.x < me.x - deadzone) actions.push('left');

  // Example: move down if puck is below the paddle
  if (puck.y > me.y + deadzone) actions.push('down');
  if (puck.y < me.y - deadzone) actions.push('up');

  return actions;
}
