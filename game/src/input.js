// Keyboard only: arrows and WASD move, one keypress is one turn. The handler
// queues actions; main.js drains one per turn so a held key cannot skip turns.
export const ACTION_CONFIRM = 1;
export const ACTION_HELP = 2;
export const ACTION_NEW_SEED = 4;
export const ACTION_DIFFICULTY = 8;
export const ACTION_JOURNAL = 16;
export const ACTION_MAP = 32;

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
    const isShift = event.shiftKey;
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
    if (event.code === 'KeyD' && !isShift) {
      actions |= ACTION_DIFFICULTY;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyJ') {
      actions |= ACTION_JOURNAL;
      event.preventDefault();
      return;
    }
    if (event.code === 'KeyM') {
      actions |= ACTION_MAP;
      event.preventDefault();
      return;
    }
    if (event.code === 'Escape') {
      actions |= ACTION_HELP;
      return;
    }
    // Sprint: Shift + direction
    if (isShift) {
      const move = MOVE_KEYS[event.code];
      if (move) {
        queue.push('sprint');
        queue.push(move); // Direction after sprint
        event.preventDefault();
        return;
      }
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
    else if (key === 'b' || key === 'B') queue.push('bomb');
    else if (key === 's' || key === 'S') queue.push('search');
    else if (key === '1') queue.push('balanced');
    else if (key === '2') queue.push('guard');
    else if (key === '3') queue.push('fierce');
    else if (key === '4') queue.push('reach');
    else if (key === '5') queue.push('evade');
    else if (key === 'j' || key === 'J') actions |= ACTION_JOURNAL;
    else if (key === 'm' || key === 'M') actions |= ACTION_MAP;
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