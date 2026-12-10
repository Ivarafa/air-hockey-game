export const name = 'JavaScript bot';

let playerId;
let deadzone;

export function setup(config, assignedPlayerId) {
  playerId = assignedPlayerId;
  deadzone = config.puckRadius / 2;
}

export function getActions(gameState) {
  const me = gameState.players.find(player => player.id === playerId);
  if (!me) return [];

  const { puck } = gameState;
  const actions = [];
  if (puck.x > me.x + deadzone) actions.push('right');
  else if (puck.x < me.x - deadzone) actions.push('left');
  if (puck.y > me.y + deadzone) actions.push('down');
  else if (puck.y < me.y - deadzone) actions.push('up');
  return actions;
}
