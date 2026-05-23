export const name = 'The Chaser';
export const description = 'Always moves directly toward the puck';

export function getActions(gameState, playerId) {
  const me = gameState.players.find(p => p.id === playerId);
  const puck = gameState.puck;

  if (!me) return [];

  const deadzone = 4;
  const actions = [];

  if (puck.x > me.x + deadzone) actions.push('right');
  else if (puck.x < me.x - deadzone) actions.push('left');

  if (puck.y > me.y + deadzone) actions.push('down');
  else if (puck.y < me.y - deadzone) actions.push('up');

  return actions;
}
