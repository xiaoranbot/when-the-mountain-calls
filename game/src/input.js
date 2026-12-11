// Keyboard only: arrows and WASD move, one keypress is one turn. The handler
// queues actions; main.js drains one per turn so a held key cannot skip turns.
export const ACTION_CONFIRM = 1;
export const ACTION_HELP = 2;
export const ACTION_NEW_SEED = 4;

const MOVE_KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(target) {
  const queue = [];
  let actions = 0;
  function onKeyDown(event) {
    if (event.repeat) return;
    if (event.code === 'Enter' || event.code === 'Space') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (event.code === 'Slash' || (event.shiftKey && event.code === 'Slash')) {
      actions |= ACTION_HELP;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyN' || event.code === 'KeyR') {
      actions |= ACTION_NEW_SEED;
      return;
    }
    if (event.code === 'Escape') {
      actions |= ACTION_HELP;
      return;
    }
    const move = MOVE_KEYS[event.code];
    if (move) {
      queue.push(move);
      event.preventDefault();
      return;
    }
    const key = event.key;
    if (key === '.') queue.push('wait');
    else if (key === 'g' || key === 'G') queue.push('get');
    else if (key === 'e' || key === 'E') queue.push('ration');
    else if (key === 'u' || key === 'U') queue.push('herb');
    else if (key === 'l' || key === 'L') queue.push('lure');
    else if (key === 'h' || key === 'H') queue.push('shout');
    else if (key === 't' || key === 'T') queue.push('torch');
    else if (key === '1') queue.push('balanced');
    else if (key === '2') queue.push('guard');
    else if (key === '3') queue.push('fierce');
  }
  target.addEventListener('keydown', onKeyDown);
  function takeMove() {
    return queue.length > 0 ? queue.shift() : null;
  }
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }
  return { takeMove, takeActions };
}
