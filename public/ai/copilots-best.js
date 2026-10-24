export const name = "Copilot's Best";
export const description = 'v4: correct collision geometry, open-goal targeting, angle-based defense';

const PADDLE_RADIUS = 20;
const PUCK_RADIUS   = 10;
const CONTACT_DIST  = PADDLE_RADIUS + PUCK_RADIUS;
const BASE_ACCEL    = 1800;
const PADDLE_MAX_SPEED = 300;
// Overshoot target past contact point so axisInput never brakes during the swing.
// Braking distance from max speed = v²/(2a) = 300²/3600 = 25px. 85px keeps paddle at full speed through impact.
const SHOOT_THROUGH = 85;
// Puck speed below this threshold triggers repositioning logic.
const SLOW_PUCK_SPEED = 80;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function axisInput(pos, target, vel, deadzone, negAction, posAction) {
  const dist = target - pos;
  if (Math.abs(dist) <= deadzone) return null;
  const toward = Math.sign(dist);
  const brakingDist = (vel * vel) / (2 * BASE_ACCEL);
  if (Math.sign(vel) === toward && brakingDist >= Math.abs(dist) - deadzone) {
    return toward > 0 ? negAction : posAction;
  }
  return toward > 0 ? posAction : negAction;
}

function predictPuckY(puck, targetX, top, bottom) {
  if (Math.abs(puck.vx) < 1) return puck.y;
  const t = (targetX - puck.x) / puck.vx;
  if (t < 0) return puck.y;
  const fieldH = bottom - top;
  let y = (puck.y - top) + puck.vy * t;
  y = ((y % (2 * fieldH)) + 2 * fieldH) % (2 * fieldH);
  if (y > fieldH) y = 2 * fieldH - y;
  return y + top;
}

function normalize(dx, dy) {
  const m = Math.sqrt(dx * dx + dy * dy);
  return m < 0.001 ? { x: 0, y: 0 } : { x: dx / m, y: dy / m };
}

// Returns shot options (direct + wall bounces) as { dir, aimX, aimY }.
// Paddle placed at (aimX, aimY) creates a collision that pushes puck in dir direction.
// Physics: normal = puck->paddle, impulse pushes puck in -normal = -dir direction... 
// wait, puck gets pushed AWAY from paddle. So paddle at puck - dir*CONTACT_DIST
// means normal = (aimX-puckX, aimY-puckY)/|...| = -dir.
// Impulse pushes puck in -normal = +dir. Correct.
function shotOptions(puckX, puckY, targetX, targetY, top, bottom, left, right) {
  const opts = [];

  function add(dir) {
    opts.push({ dir, aimX: puckX - dir.x * CONTACT_DIST, aimY: puckY - dir.y * CONTACT_DIST });
  }

  add(normalize(targetX - puckX, targetY - puckY));

  const topDir = normalize(targetX - puckX, (2 * top - targetY) - puckY);
  if (topDir.y < 0) {
    const bx = puckX + topDir.x * (top - puckY) / topDir.y;
    if (bx >= left && bx <= right) add(topDir);
  }

  const botDir = normalize(targetX - puckX, (2 * bottom - targetY) - puckY);
  if (botDir.y > 0) {
    const bx = puckX + botDir.x * (bottom - puckY) / botDir.y;
    if (bx >= left && bx <= right) add(botDir);
  }

  return opts;
}

// Score = how far the puck will be from opponent when it crosses their x line.
function shotScore(puckX, puckY, dir, oppX, oppY, top, bottom) {
  if (Math.abs(dir.x) < 0.001) return 0;
  const t = (oppX - puckX) / dir.x;
  if (t <= 0) return 0;
  const fieldH = bottom - top;
  let y = (puckY - top) + dir.y * t;
  y = ((y % (2 * fieldH)) + 2 * fieldH) % (2 * fieldH);
  if (y > fieldH) y = 2 * fieldH - y;
  return Math.abs(y + top - oppY);
}

export function getActions(gameState, playerId) {
  const me  = gameState.players.find(p => p.id === playerId);
  const opp = gameState.players.find(p => p.id !== playerId);
  const puck = gameState.puck;
  if (!me || !opp) return [];

  const { left, right, top, bottom } = gameState.fieldBounds;
  const midX = (left + right) / 2;

  const myGoal  = playerId === 1 ? gameState.goals.player1.goalLine : gameState.goals.player2.goalLine;
  const oppGoal = playerId === 1 ? gameState.goals.player2.goalLine : gameState.goals.player1.goalLine;
  const myGoalCenterY  = (myGoal.y1  + myGoal.y2)  / 2;
  const oppGoalCenterY = (oppGoal.y1 + oppGoal.y2) / 2;
  const goalHalfHeight = (myGoal.y2 - myGoal.y1) / 2;

  const puckComingToMe = playerId === 1 ? puck.vx < 0 : puck.vx > 0;
  const puckOnMySide   = playerId === 1 ? puck.x <= midX : puck.x >= midX;

  const deadzone = 3;

  // --- PRIORITY: Emergency block ---
  if (puckComingToMe && Math.abs(puck.vx) > 30) {
    const predictedAtGoal = predictPuckY(puck, myGoal.x, top, bottom);
    const threatening = predictedAtGoal >= myGoal.y1 - goalHalfHeight && predictedAtGoal <= myGoal.y2 + goalHalfHeight;
    if (threatening) {
      // Stand 3 radii in front of the goal — enough runway for axisInput to brake
      const blockX = playerId === 1
        ? clamp(myGoal.x + PADDLE_RADIUS * 3, me.bounds.minX, me.bounds.maxX)
        : clamp(myGoal.x - PADDLE_RADIUS * 3, me.bounds.minX, me.bounds.maxX);

      // Predict Y at the actual block x, not the goal line
      const blockY = clamp(predictPuckY(puck, blockX, top, bottom), me.bounds.minY, me.bounds.maxY);

      const actions = [];
      const yi = axisInput(me.y, blockY, me.vy, deadzone, 'up', 'down');
      if (yi) actions.push(yi);

      // If we're already in blocking range but still drifting toward the goal,
      // apply reverse thrust — goal-ward paddle velocity transfers to the puck and can score on ourselves
      const goalwardVel = playerId === 1 ? -me.vx : me.vx;
      const inBlockingRange = playerId === 1 ? me.x <= blockX + 10 : me.x >= blockX - 10;
      if (inBlockingRange && goalwardVel > 20) {
        actions.push(playerId === 1 ? 'right' : 'left');
      } else {
        const xi = axisInput(me.x, blockX, me.vx, deadzone, 'left', 'right');
        if (xi) actions.push(xi);
      }

      return actions;
    }
  }

  let targetX, targetY;

  if (puckOnMySide || puckComingToMe) {
    // --- CORNER DEADLOCK DETECTION ---
    // Puck is near a top or bottom corner on my side and nearly stationary
    const cornerMargin = PADDLE_RADIUS * 3;
    const inCorner = (puck.y < top + cornerMargin || puck.y > bottom - cornerMargin) &&
                     Math.abs(puck.vx) < 15 && Math.abs(puck.vy) < 15;

    if (inCorner) {
      // Two-phase corner escape:
      // 1. Get behind the puck on the line from puck → field center
      // 2. Once in position, drive through toward center — collision sends puck to midfield
      const midY = (top + bottom) / 2;
      const sweepDir = normalize(midX - puck.x, midY - puck.y);

      // Aim point: behind the puck (paddle approaches from this side, puck goes the other way)
      const aimX = clamp(puck.x - sweepDir.x * CONTACT_DIST, me.bounds.minX, me.bounds.maxX);
      const aimY = clamp(puck.y - sweepDir.y * CONTACT_DIST, me.bounds.minY, me.bounds.maxY);

      const distToAim = Math.hypot(me.x - aimX, me.y - aimY);
      if (distToAim < PADDLE_RADIUS) {
        // In position — drive through the puck toward center
        targetX = clamp(midX, me.bounds.minX, me.bounds.maxX);
        targetY = clamp(midY, me.bounds.minY, me.bounds.maxY);
      } else {
        // Move to approach position
        targetX = aimX;
        targetY = aimY;
      }

    } else {
    // --- ATTACK ---
    // Aim at the post farthest from where the opponent is standing.
    // Mirror opponent y through goal center � if opp is high, aim low and vice versa.
    const oppGoalTarget = clamp(
      2 * oppGoalCenterY - opp.y,
      oppGoal.y1 + 8,
      oppGoal.y2 - 8
    );

    // Use predicted puck y at its current x (accounts for vy drift)
    const predictedPuckY = predictPuckY(puck, puck.x, top, bottom);
    const opts = shotOptions(puck.x, predictedPuckY, oppGoal.x, oppGoalTarget, top, bottom, left, right);

    // Only consider shots where paddle approaches from the correct attacking side:
    // P1 must be to the LEFT of puck (aimX < puck.x), P2 to the RIGHT (aimX > puck.x).
    const valid = opts.filter(o => playerId === 1 ? o.aimX < puck.x : o.aimX > puck.x);
    const candidates = valid.length > 0 ? valid : opts;

    let best = candidates[0];
    let bestScore = -1;
    for (const opt of candidates) {
      const score = shotScore(puck.x, predictedPuckY, opt.dir, opp.x, opp.y, top, bottom);
      if (score > bestScore) { bestScore = score; best = opt; }
    }

    // When the puck is slow and we are on the wrong side (between puck and opponent goal),
    // navigate around without nudging the puck first.
    // Phase 1: hold x, move y until lateral gap > CONTACT_DIST + PADDLE_RADIUS.
    // Phase 2: lateral gap is safe — drive straight to aimX/aimY.
    // Once behind the puck, onWrongSide flips and we transition to the SHOOT_THROUGH target.
    const puckSpeed = Math.hypot(puck.vx, puck.vy);
    const onWrongSide = playerId === 1 ? me.x > best.aimX : me.x < best.aimX;
    const yClearance = CONTACT_DIST + PADDLE_RADIUS; // lateral gap needed to pass safely

    if (puckSpeed < SLOW_PUCK_SPEED && onWrongSide) {
      if (Math.abs(me.y - puck.y) > yClearance) {
        // Phase 2: enough lateral gap — drive behind the puck
        targetX = clamp(best.aimX, me.bounds.minX, me.bounds.maxX);
        targetY = clamp(best.aimY, me.bounds.minY, me.bounds.maxY);
      } else {
        // Phase 1: move perpendicular first — go to whichever side we lean toward (default up)
        const sideSign = me.y <= puck.y ? -1 : 1;
        targetX = clamp(me.x, me.bounds.minX, me.bounds.maxX);
        targetY = clamp(puck.y + sideSign * (yClearance + 5), me.bounds.minY, me.bounds.maxY);
      }
    } else {
      targetX = clamp(best.aimX + best.dir.x * SHOOT_THROUGH, me.bounds.minX, me.bounds.maxX);
      targetY = clamp(best.aimY + best.dir.y * SHOOT_THROUGH, me.bounds.minY, me.bounds.maxY);
    }

    } // end corner else

  } else {
    // --- DEFENSE ---
    // Blend puck-trajectory tracking with angle-blocking from opponent position.
    const defendX = playerId === 1
      ? left + (midX - left) * 0.3 + PADDLE_RADIUS
      : right - (right - midX) * 0.3 - PADDLE_RADIUS;

    // Where puck will be at defend line
    const puckTrackedY = predictPuckY(puck, defendX, top, bottom);

    // Block the line from opponent toward my goal center
    const tAngle = (myGoal.x === opp.x) ? 0.5 : (defendX - opp.x) / (myGoal.x - opp.x);
    const angleBlockY = opp.y + clamp(tAngle, 0, 1) * (myGoalCenterY - opp.y);

    // 60% puck tracking, 40% angle block
    const blendY = puckTrackedY * 0.6 + angleBlockY * 0.4;
    const maxDrift = goalHalfHeight * 1.5;

    targetX = defendX;
    targetY = clamp(blendY, myGoalCenterY - maxDrift, myGoalCenterY + maxDrift);
    targetY = clamp(targetY, me.bounds.minY, me.bounds.maxY);
  }

  const actions = [];
  const xi = axisInput(me.x, targetX, me.vx, deadzone, 'left', 'right');
  const yi = axisInput(me.y, targetY, me.vy, deadzone, 'up', 'down');
  if (xi) actions.push(xi);
  if (yi) actions.push(yi);
  return actions;
}
