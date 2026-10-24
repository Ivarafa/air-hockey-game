export const name = 'demo';
export const description = "Plays to win: intercepts the puck, falls back to defend its own goal, and aims shots at the open side of the opponent's goal";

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

  const opponentId = playerId === 1 ? 2 : 1;
  const ownGoal = gameState.goals[`player${playerId}`].goalLine;
  const opponentGoal = gameState.goals[`player${opponentId}`].goalLine;
  const { left, right, top, bottom } = gameState.fieldBounds;
  const midX = (left + right) / 2;
  const midY = (top + bottom) / 2;

  // Derive "my side" from goal position rather than hardcoding by playerId,
  // since paddles can be reassigned between slots mid-session.
  const myGoalIsLeft = Math.abs(ownGoal.x - left) < Math.abs(ownGoal.x - right);
  const puckOnMySide = myGoalIsLeft ? puck.x < midX : puck.x > midX;
  const puckHeadingTowardMyGoal = myGoalIsLeft ? puck.vx < 0 : puck.vx > 0;

  const deadzone = 4;
  let targetX;
  let targetY;

  if (puckOnMySide || puckHeadingTowardMyGoal) {
    // Go to the puck, biasing the approach so the resulting bounce heads toward
    // whichever half of the opponent's goal is farther from the puck's current line.
    targetX = puck.x;
    const opponentGoalMidY = (opponentGoal.y1 + opponentGoal.y2) / 2;
    targetY = puck.y + (puck.y > opponentGoalMidY ? -6 : 6);
  } else {
    // Puck is on the opponent's side and moving away: fall back toward a
    // goalie position between midfield and my own goal.
    targetX = myGoalIsLeft ? (left + midX) / 2 : (midX + right) / 2;
    targetY = midY;
  }

  const actions = [];
  const xInput = axisInput(me.x, targetX, me.vx, deadzone, 'left', 'right');
  const yInput = axisInput(me.y, targetY, me.vy, deadzone, 'up', 'down');
  if (xInput) actions.push(xInput);
  if (yInput) actions.push(yInput);

  return actions;
}
