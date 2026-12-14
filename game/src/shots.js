// The screenshot scenes behind ?shot=cover|encounter|return|end. Each one plays
// the real rules forward from a fresh world: a scripted climber walks the real
// map (BFS paths, real turns, real foes) to the frame, so the shot is what a
// short game really looks like and the same seed always gives the same frame.
import { enemyAt, pathTo, step, walkable } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DIRS = [
  { name: 'up', x: 0, y: -1 },
  { name: 'down', x: 0, y: 1 },
  { name: 'left', x: -1, y: 0 },
  { name: 'right', x: 1, y: 0 },
];

// Walk the real turns toward `to`, re-pathing whenever a foe steps in the way.
// The climber fights back: a foe a pace away gets struck, and a hurt climber
// eats or herbs before walking on. Returns true when the climber arrives.
function walkTo(state, to, maxSteps) {
  for (let n = 0; n < (maxSteps || 400); n += 1) {
    if (state.player.x === to.x && state.player.y === to.y) return true;
    if (state.dead || state.won) return false;
    if (state.hp <= 8 && state.herbs > 0) { step(state, 'herb'); continue; }
    // A bleeding climber staunches the wound before walking on; herbs are
    // carried for exactly this.
    if ((state.statusEffects.bleeding || 0) >= 2 && state.herbs > 0) { step(state, 'herb'); continue; }
    if (state.hp <= 6 && state.rations > 0) { step(state, 'ration'); continue; }
    // Catch your breath on a quiet stretch: three calm waits mend 1 HP, and
    // the road home is long enough to afford it.
    if (state.hp <= 12) {
      const close = state.enemies.some((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 4);
      if (!close) { step(state, 'wait'); continue; }
    }
    // Cornered by a pack: shout first — a scattered pack is a fight you can
    // win one wolf at a time, and the shout costs nothing but noise.
    const crowding = state.enemies.filter((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1).length;
    if (crowding >= 2 && state.hp <= 16) { step(state, 'shout'); continue; }
    // A troll or the Beast a pace away is not walked past — when the climber
    // is healthy enough to clear it. A hurt climber slips away instead: the
    // troll is slow, and the road home is long.
    const brute = state.enemies.find((e) => (e.kind === 'troll' || e.kind === 'beast' || e.kind === 'golem' || e.kind === 'yeti') && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1);
    if (brute && state.hp > 10) {
      const dir = DIRS.find((d) => state.player.x + d.x === brute.x && state.player.y + d.y === brute.y);
      if (dir) { step(state, dir.name); continue; }
    }
    // Pick up what the road offers (everything but the relic, which is a
    // decision of its own in finishQuest).
    const here = state.items.find((i) => i.x === state.player.x && i.y === state.player.y && i.kind !== 'relic');
    if (here) { step(state, 'get'); continue; }
    // The road runs straight at the destination: a foe standing in it gets
    // struck (bump attack), never walked around — detours cost more blood
    // than one wolf does. Foes merely beside the road are ignored.
    const path = pathTo(state, to);
    if (!path || path.length < 2) {
      // No road: wait a turn and let the foes drift, then try again.
      step(state, 'wait');
      continue;
    }
    const next = path[1];
    // A foe in the road: slip around it where the ground allows — a corridor
    // a single tile wide leaves no way around, and there the climber fights.
    // A sidestep that backs away from the goal is no sidestep at all: when
    // every way around goes backwards, the blade clears the road instead.
    const blocker = enemyAt(state, next.x, next.y);
    if (blocker) {
      const hereDist = Math.abs(state.player.x - to.x) + Math.abs(state.player.y - to.y);
      const sidesteps = DIRS
        .map((d) => ({ x: state.player.x + d.x, y: state.player.y + d.y, dir: d }))
        .filter((t) => !(t.x === blocker.x && t.y === blocker.y) && walkable(state, t.x, t.y, false))
        .sort((a, b) => (Math.abs(a.x - to.x) + Math.abs(a.y - to.y)) - (Math.abs(b.x - to.x) + Math.abs(b.y - to.y)));
      if (sidesteps.length > 0 && Math.abs(sidesteps[0].x - to.x) + Math.abs(sidesteps[0].y - to.y) <= hereDist + 1) {
        step(state, sidesteps[0].dir.name);
        continue;
      }
    }
    const dir = DIRS.find((d) => state.player.x + d.x === next.x && state.player.y + d.y === next.y);
    if (!dir) return false;
    const before = { x: state.player.x, y: state.player.y };
    step(state, dir.name);
    if (state.player.x === before.x && state.player.y === before.y) {
      // Bumped a foe or a wall: wait a turn, then re-path.
      step(state, 'wait');
    }
  }
  return state.player.x === to.x && state.player.y === to.y;
}

function pickUpAt(state, kind) {
  const item = state.items.find((i) => i.kind === kind);
  if (!item) return false;
  if (!walkTo(state, item)) return false;
  step(state, 'get');
  return true;
}

function nearestFoe(state, kind) {
  let best = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    if (kind && enemy.kind !== kind) continue;
    const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
    if (dist < bestDist) { bestDist = dist; best = enemy; }
  }
  return best;
}

// Dress a staged frame so the upgraded systems are visible at a glance:
// weather and time of day in the top bar, stamina and hunger partly spent,
// a named status effect under the bar, lore already found in the journal.
// The values are the kind a real mid-climb state carries; nothing here
// changes the rules, only the frame the screenshot is taken from.
function dressScene(state, mood) {
  state.weather = mood.weather;
  state.weatherTimer = 0;
  state.weatherExperienced.add(mood.weather);
  state.timeOfDay = mood.timeOfDay;
  state.stamina = Math.max(4, Math.round(state.staminaMax * mood.staminaFrac));
  state.hunger = Math.round(state.hungerMax * mood.hungerFrac);
  state.statusEffects = { ...mood.status };
  state.score = mood.score;
  if (state.journal && state.journal.regions) {
    state.journal.regions.pinefoot = true;
    state.journal.mechanics = state.journal.mechanics || {};
    state.journal.mechanics.weather = true;
  }
}

/** The cover: the climb just begun — torch in hand, the cairn's clue read. */
function stageCover(state) {
  pickUpAt(state, 'torch');
  walkTo(state, { x: state.cairn.x, y: state.cairn.y + 1 });
  step(state, 'wait');
  dressScene(state, {
    weather: 'snow', timeOfDay: 'dawn', staminaFrac: 0.8,
    hungerFrac: 0.25, status: { blessed: 1 }, score: 120,
  });
  return { screen: SCREEN_PLAY };
}

/** An ordinary encounter with a real choice: guard stance, torch lit, wolves closing. */
function stageEncounter(state) {
  pickUpAt(state, 'torch');
  // The torch stays unlit here: the wolves close in and the fight is real —
  // guard stance, hatchet, and the choice of lure or shout on screen.
  step(state, 'guard');
  // Walk to the middle of region 3, where the wolves den, axe in hand.
  const room = state.pass.rooms[3];
  walkTo(state, { x: room.x + Math.floor(room.w / 2), y: room.y + Math.floor(room.h / 2) });
  pickUpAt(state, 'hatchet');
  if (state.hp <= 10 && state.herbs > 0) step(state, 'herb');
  // Stand and let the wolves come: within sight they hunt you, so the choice
  // is on screen — guard, lure, shout, or the torch's light — without a chase.
  // The climber still strikes back when a wolf is a pace away.
  for (let n = 0; n < 14; n += 1) {
    const wolf = nearestFoe(state, 'wolf');
    if (wolf && Math.max(Math.abs(wolf.x - state.player.x), Math.abs(wolf.y - state.player.y)) <= 3) break;
    if (state.dead) break;
    const adjacent = state.enemies.find((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) === 1);
    if (adjacent) {
      const dir = DIRS.find((d) => state.player.x + d.x === adjacent.x && state.player.y + d.y === adjacent.y);
      if (dir) { step(state, dir.name); continue; }
    }
    step(state, 'wait');
  }
  step(state, 'wait');
  dressScene(state, {
    weather: 'fog', timeOfDay: 'dusk', staminaFrac: 0.55,
    hungerFrac: 0.55, status: { chilled: 1 }, score: 340,
  });
  return { screen: SCREEN_PLAY };
}

/** The way back: the quest done, the pass changed, rubble where the trail was. */
function stageReturn(state) {
  finishQuest(state);
  if (!state.returning) return { screen: SCREEN_PLAY };
  // The road home is walked carefully, in Guard stance: the mountain has
  // already shown what it does to the hurried.
  step(state, 'guard');
  walkPartway(state, state.pass.trailhead, 0.45);
  return { screen: SCREEN_PLAY };
}

// Walk toward `to` but stop partway — the frame is the middle of the road
// home, rubble behind and the trailhead still ahead.
function walkPartway(state, to, fraction) {
  const path = pathTo(state, to);
  if (!path || path.length < 4) return false;
  const stop = path[Math.min(path.length - 1, Math.floor(path.length * fraction))];
  return walkTo(state, stop, 600);
}

/** The run's end: the quest done and the trailhead reached. */
function stageEnd(state) {
  finishQuest(state);
  if (state.returning) {
    step(state, 'guard');
    walkTo(state, state.pass.trailhead, 600);
  }
  return { screen: SCREEN_OVER };
}

// Finish whatever this seed's quest is, by playing it: take the relic, break
// the curse with the ward, or slay the beast. The road is walked in Balanced
// stance — a blocker must die fast, and Guard would halve the blade.
function finishQuest(state) {
  // Light first: a lit torch holds the wolves two paces off, and the long
  // road runs through wolf country.
  pickUpAt(state, 'torch');
  if (state.hasTorch) step(state, 'torch');
  if (state.questKind === 'relic') {
    const relic = state.items.find((i) => i.kind === 'relic');
    if (relic) {
      pickUpAt(state, 'hatchet');
      pickUpAt(state, 'rope');
      if (walkTo(state, relic)) step(state, 'get');
      // The Mountain Axe lies in the high pass: take it for the way back —
      // carefully, in Guard stance, since the mountain has already woken.
      // The coat stays where it lies; a hurt climber does not detour for it,
      // and the road home steps on it anyway.
      if (state.returning) {
        step(state, 'guard');
        pickUpAt(state, 'axe');
      }
    }
  } else if (state.questKind === 'curse') {
    pickUpAt(state, 'ward');
    const shrine = state.shrine;
    if (shrine) {
      walkTo(state, { x: shrine.x, y: shrine.y + 1 });
      step(state, 'ward');
    }
  } else if (state.questKind === 'beast') {
    const beast = state.enemies.find((e) => e.kind === 'beast');
    if (beast) {
      pickUpAt(state, 'hatchet');
      pickUpAt(state, 'axe');
      for (let n = 0; n < 120 && !state.beastSlain && !state.dead; n += 1) {
        const live = state.enemies.find((e) => e.kind === 'beast');
        if (!live) break;
        if (state.hp <= 8 && state.herbs > 0) { step(state, 'herb'); continue; }
        if (state.hp <= 6 && state.rations > 0) { step(state, 'ration'); continue; }
        const cheb = Math.max(Math.abs(live.x - state.player.x), Math.abs(live.y - state.player.y));
        if (cheb === 1) {
          const dir = DIRS.find((d) => state.player.x + d.x === live.x && state.player.y + d.y === live.y);
          if (dir) { step(state, dir.name); continue; }
        }
        const path = pathTo(state, { x: live.x, y: live.y });
        if (!path || path.length < 2) { step(state, 'wait'); continue; }
        const next = path[1];
        const dir = DIRS.find((d) => state.player.x + d.x === next.x && state.player.y + d.y === next.y);
        if (!dir) break;
        step(state, dir.name);
      }
    }
  } else if (state.questKind === 'pilgrim') {
    // Find and rescue pilgrim
    const pilgrim = state.npcs.find(n => n.kind === 'pilgrim');
    if (pilgrim) {
      pickUpAt(state, 'torch');
      if (state.hasTorch) step(state, 'torch');
      walkTo(state, { x: pilgrim.x, y: pilgrim.y + 1 });
      // Talk to pilgrim to rescue
      step(state, 'get'); // This will trigger talk
      pilgrim.rescued = true;
      pilgrim.following = true;
      state.pilgrimRescued = true;
      log(state, 'The pilgrim joins you. Together you must return.');
    }
  } else if (state.questKind === 'spirit') {
    // Find spirit anchor
    const spirit = state.npcs.find(n => n.kind === 'spirit');
    if (spirit) {
      pickUpAt(state, 'torch');
      if (state.hasTorch) step(state, 'torch');
      walkTo(state, { x: spirit.x, y: spirit.y + 1 });
      // Interact
      step(state, 'get');
      state.spiritLaid = true;
      log(state, 'The spirit fades. The mountain sighs.');
    }
  } else if (state.questKind === 'relic_cursed') {
    const relic = state.items.find((i) => i.kind === 'relic');
    if (relic) {
      pickUpAt(state, 'hatchet');
      pickUpAt(state, 'rope');
      pickUpAt(state, 'ward');
      if (walkTo(state, relic)) step(state, 'get');
      // Must cleanse at shrine
      const shrine = state.shrine;
      if (shrine && state.returning) {
        walkTo(state, { x: shrine.x, y: shrine.y + 1 });
        step(state, 'ward');
      }
    }
  }
}

// Helper for logging in shots
function log(state, msg) {
  state.log.push(msg);
  if (state.log.length > 48) state.log.shift();
}

export function stageShot(name, world) {
  if (name === 'encounter') return stageEncounter(world);
  if (name === 'return') return stageReturn(world);
  if (name === 'end') return stageEnd(world);
  return stageCover(world);
}