export const name = 'demo';
export const description = "Plays to win: intercepts the puck, falls back to defend its own goal, and aims shots at the open side of the opponent's goal";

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
let midX;
let midY;
let myGoalIsLeft;
let opponentGoalMidY;
let homeX;

export function setup(config, assignedPlayerId) {
  playerId = assignedPlayerId;
  accel = config.baseAcceleration;
  const opponentId = playerId === 1 ? 2 : 1;
  const ownGoal = config.goals[`player${playerId}`].goalLine;
  const opponentGoal = config.goals[`player${opponentId}`].goalLine;
  const { left, right, top, bottom } = config.fieldBounds;
  midX = (left + right) / 2;
  midY = (top + bottom) / 2;
  myGoalIsLeft = Math.abs(ownGoal.x - left) < Math.abs(ownGoal.x - right);
  opponentGoalMidY = (opponentGoal.y1 + opponentGoal.y2) / 2;
  homeX = myGoalIsLeft ? (left + midX) / 2 : (midX + right) / 2;
}

export function getActions(gameState) {
  const me = gameState.players.find(p => p.id === playerId);
  const puck = gameState.puck;
  if (!me) return [];

  const puckOnMySide = myGoalIsLeft ? puck.x < midX : puck.x > midX;
  const puckHeadingTowardMyGoal = myGoalIsLeft ? puck.vx < 0 : puck.vx > 0;

  const deadzone = 4;
  let targetX;
  let targetY;

  if (puckOnMySide || puckHeadingTowardMyGoal) {
    // Go to the puck, biasing the approach so the resulting bounce heads toward
    // whichever half of the opponent's goal is farther from the puck's current line.
    targetX = puck.x;
    targetY = puck.y + (puck.y > opponentGoalMidY ? -6 : 6);
  } else {
    // Puck is on the opponent's side and moving away: fall back toward a
    // goalie position between midfield and my own goal.
    targetX = homeX;
    targetY = midY;
  }

  const actions = [];
  const xInput = axisInput(me.x, targetX, me.vx, accel, deadzone, 'left', 'right');
  const yInput = axisInput(me.y, targetY, me.vy, accel, deadzone, 'up', 'down');
  if (xInput) actions.push(xInput);
  if (yInput) actions.push(yInput);

  return actions;
}
