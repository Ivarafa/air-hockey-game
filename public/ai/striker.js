export const name = 'Striker';
export const description = 'Chases the puck on its own side; waits in the center when the puck moves away';

// Returns the single input needed on one axis to reach target without overshooting.
// Returns null when already within deadzone.
function axisInput(pos, target, vel, accel, deadzone, negAction, posAction) {
  const dist = target - pos;
  if (Math.abs(dist) <= deadzone) return null;

  const toward = Math.sign(dist);
  const movingToward = Math.sign(vel) === toward;
  const brakingDist = (vel * vel) / (2 * accel);

  if (movingToward && brakingDist >= Math.abs(dist) - deadzone) {
    return toward > 0 ? negAction : posAction;
  }
  return toward > 0 ? posAction : negAction;
}

let playerId;
let accel;
let homeX;
let midY;

export function setup(config, assignedPlayerId) {
  playerId = assignedPlayerId;
  accel = config.baseAcceleration;
  const { left, right, top, bottom } = config.fieldBounds;
  const midX = (left + right) / 2;
  midY = (top + bottom) / 2;
  homeX = playerId === 1 ? (left + midX) / 2 : (midX + right) / 2;
}

export function getActions(gameState) {
  const me = gameState.players.find(p => p.id === playerId);
  const puck = gameState.puck;
  if (!me) return [];

  const puckMovingAway = playerId === 1 ? puck.vx > 0 : puck.vx < 0;

  const deadzone = 4;
  const actions = [];

  if (puckMovingAway) {
    const xInput = axisInput(me.x, homeX, me.vx, accel, deadzone, 'left', 'right');
    const yInput = axisInput(me.y, midY, me.vy, accel, deadzone, 'up', 'down');
    if (xInput) actions.push(xInput);
    if (yInput) actions.push(yInput);
  } else {
    const xInput = axisInput(me.x, puck.x, me.vx, accel, deadzone, 'left', 'right');
    const yInput = axisInput(me.y, puck.y, me.vy, accel, deadzone, 'up', 'down');
    if (xInput) actions.push(xInput);
    if (yInput) actions.push(yInput);
  }

  return actions;
}
