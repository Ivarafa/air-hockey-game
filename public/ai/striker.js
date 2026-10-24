export const name = 'Striker';
export const description = 'Chases the puck on its own side; waits in the center when the puck moves away';

// Mirrors BASE_ACCELERATION from GAME_CONFIG
const BASE_ACCEL = 1800;

// Returns the single input needed on one axis to reach target without overshooting.
// Returns null when already within deadzone.
function axisInput(pos, target, vel, deadzone, negAction, posAction) {
  const dist = target - pos;
  if (Math.abs(dist) <= deadzone) return null;

  const toward = Math.sign(dist);
  const movingToward = Math.sign(vel) === toward;
  const brakingDist = (vel * vel) / (2 * BASE_ACCEL);

  if (movingToward && brakingDist >= Math.abs(dist) - deadzone) {
    return toward > 0 ? negAction : posAction;
  }
  return toward > 0 ? posAction : negAction;
}

export function getActions(gameState, playerId) {
  const me = gameState.players.find(p => p.id === playerId);
  const puck = gameState.puck;

  if (!me) return [];

  const { left, right, top, bottom } = gameState.fieldBounds;
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;

  const puckMovingAway = playerId === 1 ? puck.vx > 0 : puck.vx < 0;

  const deadzone = 4;
  const actions = [];

  if (puckMovingAway) {
    const homeX = playerId === 1 ? (left + midX) / 2 : (midX + right) / 2;
    const xInput = axisInput(me.x, homeX, me.vx, deadzone, 'left', 'right');
    const yInput = axisInput(me.y, midY, me.vy, deadzone, 'up', 'down');
    if (xInput) actions.push(xInput);
    if (yInput) actions.push(yInput);
  } else {
    const xInput = axisInput(me.x, puck.x, me.vx, deadzone, 'left', 'right');
    const yInput = axisInput(me.y, puck.y, me.vy, deadzone, 'up', 'down');
    if (xInput) actions.push(xInput);
    if (yInput) actions.push(yInput);
  }

  return actions;
}
