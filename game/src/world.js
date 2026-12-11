// The game itself: state, one keyboard turn at a time. No DOM here, so the rules
// can be driven by the browser loop, the screenshot autopilot, or a node test.
// A turn is: the player acts, the foes act, the mountain answers (embers, rest).
import { createRandom } from './random.js';
import { FOES, GEAR, PLAYER_START_HP, PLAYER_START_WEAPON, QUESTS, REGIONS, STANCES, TILES } from './config.js';
import { COLS, ROWS, findPath, generatePass, zoneOfOrder } from './gen.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_CHANGED = 8;
export const EVENT_GET = 16;

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function tileKey(x, y) {
  return `${x},${y}`;
}

function losClear(grid, ax, ay, bx, by) {
  // Bresenham: walls and trees block sight; everything else does not.
  let x = ax;
  let y = ay;
  const dx = Math.abs(bx - ax);
  const dy = Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1;
  const sy = ay < by ? 1 : -1;
  let err = dx - dy;
  while (!(x === bx && y === by)) {
    if (!(x === ax && y === ay)) {
      const tile = grid[y][x];
      if (tile === TILES.wall || tile === TILES.tree) return false;
    }
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
  return true;
}

function randomFloorTile(state, region, rng, awayFrom) {
  const room = state.pass.rooms[region];
  for (let tries = 0; tries < 60; tries += 1) {
    const x = rng.range(room.x, room.x + room.w - 1);
    const y = rng.range(room.y, room.y + room.h - 1);
    const tile = state.grid[y][x];
    if (tile !== TILES.floor && tile !== TILES.ice && tile !== TILES.water) continue;
    if (state.enemies.some((e) => e.x === x && e.y === y)) continue;
    if (state.items.some((i) => i.x === x && i.y === y)) continue;
    if (awayFrom && Math.abs(x - awayFrom.x) + Math.abs(y - awayFrom.y) < 4) continue;
    if (x === state.player.x && y === state.player.y) continue;
    return { x, y };
  }
  return { x: room.x + 1, y: room.y + 1 };
}

export function createWorld(seedText) {
  const rng = createRandom(seedText);
  const pass = generatePass(rng);
  const grid = pass.grid;
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const targetRegion = rng.pick([6, 7, 8, 9]);
  const quest = QUESTS[questKind];

  const state = {
    seedText: String(seedText),
    questKind,
    quest,
    targetRegion,
    turn: 0,
    hp: PLAYER_START_HP,
    maxHp: PLAYER_START_HP,
    stance: 'balanced',
    torchLit: false,
    hasTorch: false,
    hasRope: false,
    hasWard: false,
    hasBoots: false,
    hasCoat: false,
    weapon: { ...PLAYER_START_WEAPON },
    rations: 1,
    herbs: 0,
    relic: false,
    curseBroken: false,
    beastSlain: false,
    returning: false,
    won: false,
    dead: false,
    cause: '',
    kills: 0,
    regionsVisited: new Set([1]),
    log: [],
    player: { x: pass.start.x, y: pass.start.y },
    enemies: [],
    items: [],
    grid,
    pass,
    regionOf: pass.regionOf,
    explored: new Set(),
    seen: new Set(),
    lure: null,
    waitStreak: 0,
    clueRead: false,
    changedAt: 0,
    rng,
  };

  // The cairn by the trailhead carries the one true clue.
  const cairn = { x: pass.start.x + 2, y: pass.start.y };
  if (grid[cairn.y][cairn.x] === TILES.floor) grid[cairn.y][cairn.x] = TILES.cairn;
  state.cairn = cairn;

  // The quest's mark in its region.
  const targetRoom = pass.rooms[targetRegion];
  const mark = { x: targetRoom.x + Math.floor(targetRoom.w / 2), y: targetRoom.y + 1 };
  if (questKind === 'curse') {
    grid[mark.y][mark.x] = TILES.shrine;
    state.shrine = mark;
  } else if (questKind === 'relic') {
    state.items.push({ x: mark.x, y: mark.y, kind: 'relic' });
  }

  // Gear, laid out so each gate is reachable before it is needed.
  function placeItem(kind, region, nearStart) {
    const tile = randomFloorTile(state, region, rng, nearStart ? state.player : null);
    state.items.push({ x: tile.x, y: tile.y, kind });
    return tile;
  }
  placeItem('torch', 1, true);
  placeItem('rope', rng.pick([2, 3]));
  placeItem('ward', rng.pick([3, 4]));
  placeItem('boots', rng.pick([4, 5]));
  placeItem('hatchet', 3);
  placeItem('axe', 6);
  placeItem('coat', 5);
  placeItem('ration', 1, true);
  placeItem('ration', 3);
  placeItem('ration', 5);
  placeItem('herb', 2);
  placeItem('herb', 6);
  placeItem('chest', rng.pick([2, 4]));
  placeItem('chest', rng.pick([6, 8]));

  // Foes by depth: wolves low, trolls and imps higher, the Beast at the top.
  function spawn(kind, region) {
    const tile = randomFloorTile(state, region, rng, state.player);
    const def = FOES[kind];
    state.enemies.push({
      kind, x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
      name: def.name, glyph: def.glyph, color: def.color,
      moveTick: 0, fleeing: 0, distracted: 0, cool: 0,
    });
  }
  spawn('wolf', 2); spawn('wolf', 2);
  spawn('wolf', 3); spawn('imp', 3);
  spawn('wolf', 4); spawn('wolf', 4); spawn('imp', 4);
  spawn('troll', 5); spawn('wolf', 5);
  spawn('wolf', 6); spawn('wolf', 6); spawn('imp', 6);
  spawn('troll', 7); spawn('imp', 7); spawn('wolf', 7);
  spawn('imp', 8); spawn('imp', 8); spawn('troll', 8);
  spawn('wolf', 9); spawn('wolf', 9);
  if (questKind === 'beast') {
    const tile = { x: targetRoom.x + Math.floor(targetRoom.w / 2), y: targetRoom.y + Math.floor(targetRoom.h / 2) };
    const def = FOES.beast;
    state.enemies.push({
      kind: 'beast', x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
      name: def.name, glyph: def.glyph, color: def.color,
      moveTick: 0, fleeing: 0, distracted: 0, cool: 0,
    });
  }

  log(state, `Seed ${state.seedText} — ${quest.title}. ${quest.objective}`);
  log(state, `Clue: seek ${quest.target} ${REGIONS[targetRegion - 1].hint}.`);
  updateSeen(state);
  return state;
}

export function regionAt(state, x, y) {
  return state.regionOf.get(tileKey(x, y)) || 0;
}

export function currentRegion(state) {
  return regionAt(state, state.player.x, state.player.y) || 1;
}

export function regionName(state) {
  return REGIONS[currentRegion(state) - 1].name;
}

export function isDarkRegion(state) {
  return currentRegion(state) === state.pass.darkRegion;
}

export function sightRadius(state) {
  if (isDarkRegion(state)) return state.torchLit ? 9 : 3;
  return state.torchLit ? 8 : 6;
}

function log(state, message) {
  state.log.push(message);
  if (state.log.length > 48) state.log.shift();
}

function tileAt(state, x, y) {
  if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return TILES.wall;
  return state.grid[y][x];
}

function enemyAt(state, x, y) {
  return state.enemies.find((e) => e.x === x && e.y === y) || null;
}

export { enemyAt };

function itemAt(state, x, y) {
  return state.items.find((i) => i.x === x && i.y === y) || null;
}

function rollDamage(state, min, max) {
  return state.rng.range(min, max);
}

function stanceOf(state) {
  return STANCES[state.stance];
}

// Can the player stand on this tile? Chasm needs a rope, rubble never, the
// shrine needs a ward charm (curse quest), trees and walls never.
export function walkable(state, x, y, forEnemy) {
  const tile = tileAt(state, x, y);
  if (tile === TILES.wall || tile === TILES.tree || tile === TILES.rubble) return false;
  if (tile === TILES.chasm) return forEnemy ? false : state.hasRope;
  if (tile === TILES.shrine && !forEnemy) return state.hasWard;
  if (enemyAt(state, x, y)) return false;
  if (!forEnemy && state.player.x === x && state.player.y === y) return false;
  return true;
}

function attackEnemy(state, enemy) {
  const stance = stanceOf(state);
  let damage = rollDamage(state, state.weapon.min, state.weapon.max);
  damage = Math.max(1, Math.round(damage * stance.dealt));
  let critical = false;
  if (state.rng.chance(0.1)) { damage *= 2; critical = true; }
  enemy.hp -= damage;
  log(state, `You hit the ${enemy.name} for ${damage}${critical ? ' — a critical blow!' : '.'}`);
  if (enemy.hp <= 0) {
    state.enemies = state.enemies.filter((e) => e !== enemy);
    state.kills += 1;
    log(state, `The ${enemy.name} falls. (${state.kills} slain)`);
    if (enemy.kind === 'beast') {
      state.beastSlain = true;
      return completeQuest(state);
    }
    return EVENT_NONE;
  }
  if (enemy.kind === 'wolf' && enemy.hp <= 2) {
    // A hurt wolf is a beaten wolf: it runs off and stays off. You can drive
    // a pack away without killing it — the road clears all the same.
    enemy.fleeing = 6;
    enemy.cowed = true;
  }
  return EVENT_NONE;
}

function enemyAttack(state, enemy) {
  const stance = stanceOf(state);
  const def = FOES[enemy.kind];
  let damage = rollDamage(state, def.dmg[0], def.dmg[1]);
  if (enemy.kind === 'wolf') {
    const pack = state.enemies.filter((e) => e.kind === 'wolf' && e !== enemy && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 2).length;
    if (pack > 0) damage += 1;
  }
  damage = Math.max(1, Math.round(damage * stance.taken));
  if (state.hasCoat) damage = Math.max(1, damage - 1);
  state.hp -= damage;
  log(state, `The ${enemy.name} hits you for ${damage}. (${state.hp}/${state.maxHp})`);
  if (state.hp <= 0) {
    state.hp = 0;
    state.dead = true;
    state.cause = `slain by a ${enemy.name} in ${regionName(state)}`;
  }
}

function completeQuest(state) {
  if (state.returning) return EVENT_NONE;
  state.returning = true;
  state.changedAt = state.turn;
  log(state, state.quest.done);
  applyReturnChange(state);
  return EVENT_QUEST | EVENT_CHANGED;
}

// The pass changes behind you: rockfalls block the very trail home (but never
// the only way home — each fall is checked to leave a road open), a new crack
// opens, and the mountain wakes — fresh foes stir in the regions below.
function applyReturnChange(state) {
  const rng = state.rng;
  const home = state.pass.trailhead;
  const road = pathTo(state, home);
  let blocked = 0;
  if (road && road.length > 8) {
    const candidates = road.slice(3, road.length - 2);
    for (const tile of candidates) {
      if (blocked >= 3) break;
      if (tileAt(state, tile.x, tile.y) !== TILES.floor) continue;
      if (Math.abs(tile.x - state.player.x) + Math.abs(tile.y - state.player.y) < 3) continue;
      if (enemyAt(state, tile.x, tile.y) || itemAt(state, tile.x, tile.y)) continue;
      state.grid[tile.y][tile.x] = TILES.rubble;
      // The fall must not seal the pass: undo it if no road home remains.
      if (pathTo(state, home) === null) {
        state.grid[tile.y][tile.x] = TILES.floor;
        continue;
      }
      blocked += 1;
    }
  }
  // A new crack opens between two neighbouring regions, a shortcut home: carve
  // it straight through the rock, wall tiles and all.
  const order = rng.pick([4, 5, 6]);
  const roomA = state.pass.rooms[order];
  const roomB = state.pass.rooms[order + 1];
  const ax = roomA.x + Math.floor(roomA.w / 2);
  const ay = roomA.y + Math.floor(roomA.h / 2);
  const bx = roomB.x + Math.floor(roomB.w / 2);
  const by = roomB.y + Math.floor(roomB.h / 2);
  let x = ax;
  let y = ay;
  while (x !== bx) {
    if (tileAt(state, x, y) === TILES.wall) state.grid[y][x] = TILES.floor;
    x += bx > ax ? 1 : -1;
  }
  while (y !== by) {
    if (tileAt(state, x, y) === TILES.wall) state.grid[y][x] = TILES.floor;
    y += by > ay ? 1 : -1;
  }
  log(state, 'Rockfalls thunder behind you — the old trail is blocked, a fresh crack opens.');
  // The mountain wakes below you: fresh foes stir in the regions between the
  // quest and the trailhead — never in the region you stand in.
  const wakeRegions = [];
  for (let region = 3; region < state.targetRegion; region += 1) {
    if (region !== currentRegion(state)) wakeRegions.push(region);
  }
  if (wakeRegions.length === 0) wakeRegions.push(3, 4, 5);
  const foeKinds = ['wolf', 'wolf', 'troll'];
  for (const kind of foeKinds) {
    const region = rng.pick(wakeRegions);
    const tile = randomFloorTile(state, region, rng, state.player);
    const def = FOES[kind];
    state.enemies.push({
      kind, x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
      name: def.name, glyph: def.glyph, color: def.color,
      moveTick: 0, fleeing: 0, distracted: 0, cool: 0,
    });
  }
  log(state, 'The mountain wakes: fresh shapes move in the dark below.');
}

function updateSeen(state) {
  const radius = sightRadius(state);
  const px = state.player.x;
  const py = state.player.y;
  state.seen = new Set();
  for (let y = Math.max(0, py - radius); y <= Math.min(ROWS - 1, py + radius); y += 1) {
    for (let x = Math.max(0, px - radius); x <= Math.min(COLS - 1, px + radius); x += 1) {
      const dist = Math.max(Math.abs(x - px), Math.abs(y - py));
      if (dist > radius) continue;
      if (!losClear(state.grid, px, py, x, y)) continue;
      state.seen.add(tileKey(x, y));
      state.explored.add(tileKey(x, y));
    }
  }
}

function nearestEnemy(state, maxDist) {
  let best = null;
  let bestDist = maxDist + 1;
  for (const enemy of state.enemies) {
    const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
    if (dist < bestDist) { bestDist = dist; best = enemy; }
  }
  return best;
}

function enemiesAct(state) {
  const px = state.player.x;
  const py = state.player.y;
  for (const enemy of state.enemies.slice()) {
    if (state.dead) break;
    const def = FOES[enemy.kind];
    enemy.moveTick += def.speed;
    if (enemy.moveTick < 1) continue;
    enemy.moveTick -= 1;
    if (enemy.fleeing > 0) enemy.fleeing -= 1;
    if (enemy.distracted > 0) enemy.distracted -= 1;
    const dist = Math.abs(enemy.x - px) + Math.abs(enemy.y - py);
    const cheb = Math.max(Math.abs(enemy.x - px), Math.abs(enemy.y - py));

    // Imps spit from a distance and keep it; they never close in. A spit costs
    // them a turn to gather, so they fire every other turn at most.
    if (enemy.kind === 'imp') {
      if (enemy.cool > 0) enemy.cool -= 1;
      if (cheb <= 3 && cheb >= 2 && enemy.cool === 0 && losClear(state.grid, enemy.x, enemy.y, px, py)) {
        const stance = stanceOf(state);
        const damage = Math.max(1, Math.round(rollDamage(state, def.dmg[0], def.dmg[1]) * stance.taken) - (state.hasCoat ? 1 : 0));
        state.hp -= damage;
        enemy.cool = 2;
        log(state, `The Cave Imp spits a stone for ${damage}. (${state.hp}/${state.maxHp})`);
        if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = 'spat to death by a Cave Imp'; }
        continue;
      }
      if (cheb < 3) {
        stepAway(state, enemy, px, py);
        continue;
      }
    }

    // A lit torch holds wolves at bay: they circle two paces out.
    if (enemy.kind === 'wolf' && enemy.cowed) {
      if (cheb <= 3) stepAway(state, enemy, px, py);
      continue;
    }
    if (enemy.kind === 'wolf' && state.torchLit && cheb <= 2 && enemy.fleeing === 0) {
      stepAway(state, enemy, px, py);
      continue;
    }

    // A lure pulls wolves off you for a few turns.
    if (enemy.kind === 'wolf' && state.lure && state.lure.turns > 0) {
      const lureDist = Math.abs(enemy.x - state.lure.x) + Math.abs(enemy.y - state.lure.y);
      if (lureDist <= 5) {
        stepToward(state, enemy, state.lure.x, state.lure.y);
        if (enemy.x === state.lure.x && enemy.y === state.lure.y) {
          state.lure = null;
          log(state, 'A wolf wolfs down the dropped ration.');
        }
        continue;
      }
    }

    if (enemy.fleeing > 0) {
      stepAway(state, enemy, px, py);
      continue;
    }

    // Chase only within sight; otherwise wander a step. Wolves hunt as a pack
    // but only two can crowd the climber at once — the rest circle and wait,
    // so a pack is a positioning fight, not an instant pile-on.
    if (dist <= def.sight) {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (enemy.kind === 'wolf') {
        const crowding = state.enemies.filter((e) => e.kind === 'wolf' && e !== enemy && Math.max(Math.abs(e.x - px), Math.abs(e.y - py)) === 1).length;
        if (crowding >= 2) continue;
      }
      stepToward(state, enemy, px, py);
    } else if (state.rng.chance(0.3)) {
      // A foe out of sight wanders — but never out of its own region. The
      // trailhead stays the trailhead; nothing camps it from three regions up.
      const dir = state.rng.pick(Object.values(DIRS));
      const nx = enemy.x + dir.x;
      const ny = enemy.y + dir.y;
      if (walkable(state, nx, ny, true) && !(nx === px && ny === py) && regionAt(state, nx, ny) === regionAt(state, enemy.x, enemy.y)) { enemy.x = nx; enemy.y = ny; }
    }
  }
  if (state.lure && state.lure.turns > 0) state.lure.turns -= 1;
}

function stepToward(state, enemy, tx, ty) {
  const options = [];
  const dx = Math.sign(tx - enemy.x);
  const dy = Math.sign(ty - enemy.y);
  if (dx !== 0) options.push({ x: enemy.x + dx, y: enemy.y });
  if (dy !== 0) options.push({ x: enemy.x, y: enemy.y + dy });
  if (dx !== 0 && dy !== 0) options.push({ x: enemy.x + dx, y: enemy.y + dy });
  for (const next of options) {
    if (walkable(state, next.x, next.y, true) && !(next.x === state.player.x && next.y === state.player.y)) {
      enemy.x = next.x;
      enemy.y = next.y;
      return;
    }
  }
}

function stepAway(state, enemy, tx, ty) {
  const options = [];
  const dx = Math.sign(enemy.x - tx);
  const dy = Math.sign(enemy.y - ty);
  if (dx !== 0) options.push({ x: enemy.x + dx, y: enemy.y });
  if (dy !== 0) options.push({ x: enemy.x, y: enemy.y + dy });
  if (dx !== 0 && dy !== 0) options.push({ x: enemy.x + dx, y: enemy.y + dy });
  options.push({ x: enemy.x + 1, y: enemy.y }, { x: enemy.x - 1, y: enemy.y }, { x: enemy.x, y: enemy.y + 1 }, { x: enemy.x, y: enemy.y - 1 });
  for (const next of options) {
    if (walkable(state, next.x, next.y, true) && !(next.x === state.player.x && next.y === state.player.y)) {
      enemy.x = next.x;
      enemy.y = next.y;
      return;
    }
  }
}

function movePlayer(state, dir) {
  const nx = state.player.x + dir.x;
  const ny = state.player.y + dir.y;
  const foe = enemyAt(state, nx, ny);
  if (foe) {
    return attackEnemy(state, foe);
  }
  const tile = tileAt(state, nx, ny);
  if (tile === TILES.chasm && !state.hasRope) {
    log(state, 'A sheer chasm. You need a rope to cross it.');
    return EVENT_NONE;
  }
  if (tile === TILES.shrine && !state.hasWard) {
    log(state, 'A cold curse bars the shrine. You need a ward charm.');
    return EVENT_NONE;
  }
  if (!walkable(state, nx, ny, false)) return EVENT_NONE;
  state.player.x = nx;
  state.player.y = ny;
  const region = regionAt(state, nx, ny);
  if (region > 0 && !state.regionsVisited.has(region)) {
    state.regionsVisited.add(region);
    log(state, `Region ${region}/9 — ${REGIONS[region - 1].name}.`);
  }
  // Ice slides you on; iron boots hold your step.
  if (tile === TILES.ice && !state.hasBoots) {
    const sx = nx + dir.x;
    const sy = ny + dir.y;
    if (walkable(state, sx, sy, false) && !enemyAt(state, sx, sy)) {
      state.player.x = sx;
      state.player.y = sy;
      log(state, 'The ice carries you a step further.');
    }
  }
  // Water is slow going: the foes get an extra move.
  if (tile === TILES.water) {
    log(state, 'Cold water drags at your boots.');
    enemiesAct(state);
  }
  return EVENT_NONE;
}

function pickUp(state) {
  const item = itemAt(state, state.player.x, state.player.y);
  if (!item) {
    log(state, 'Nothing here to pick up.');
    return EVENT_NONE;
  }
  state.items = state.items.filter((i) => i !== item);
  switch (item.kind) {
    case 'torch':
      state.hasTorch = true;
      log(state, 'Picked up a Torch — press T to light it. Wolves hate the light.');
      break;
    case 'rope':
      state.hasRope = true;
      log(state, 'Picked up a Rope — the chasm at Wind Gap can be crossed now.');
      break;
    case 'ward':
      state.hasWard = true;
      log(state, 'Picked up a Ward Charm — the cursed shrine will let you in.');
      break;
    case 'boots':
      state.hasBoots = true;
      log(state, 'Iron Boots — embers will not burn you, and ice will hold you.');
      break;
    case 'hatchet':
      state.weapon = { name: 'Hatchet', min: 3, max: 6 };
      log(state, 'Picked up a Hatchet — your blows hit 3-6 now.');
      break;
    case 'axe':
      state.weapon = { name: 'Mountain Axe', min: 4, max: 8 };
      log(state, 'Picked up a Mountain Axe — your blows hit 4-8 now.');
      break;
    case 'coat':
      state.hasCoat = true;
      log(state, 'Padded Coat — every blow against you hurts 1 less.');
      break;
    case 'ration':
      state.rations += 1;
      log(state, `Picked up a Ration. (${state.rations} carried)`);
      break;
    case 'herb':
      state.herbs += 1;
      log(state, `Picked up a Mountain Herb. (${state.herbs} carried)`);
      break;
    case 'chest': {
      const found = state.rng.pick(['ration', 'ration', 'herb']);
      if (found === 'ration') { state.rations += 1; log(state, 'The chest holds a Ration.'); }
      else { state.herbs += 1; log(state, 'The chest holds a Mountain Herb.'); }
      break;
    }
    case 'relic':
      state.relic = true;
      log(state, 'The Sun Relic is yours — warm as a coal, heavy as a promise.');
      return completeQuest(state);
    default:
      break;
  }
  return EVENT_GET;
}

function useWard(state) {
  const shrine = state.shrine;
  if (state.questKind !== 'curse' || state.curseBroken) {
    log(state, 'Nothing here needs a ward.');
    return EVENT_NONE;
  }
  if (!state.hasWard) {
    log(state, 'You carry no ward charm.');
    return EVENT_NONE;
  }
  const dist = Math.abs(state.player.x - shrine.x) + Math.abs(state.player.y - shrine.y);
  if (dist > 1) {
    log(state, 'The shrine is further up the pass. Stand beside it to break the curse.');
    return EVENT_NONE;
  }
  state.curseBroken = true;
  log(state, 'The ward flares — the curse breaks like thin ice.');
  return completeQuest(state);
}

/**
 * One keyboard turn. `action` is a direction ('up'|'down'|'left'|'right'), 'wait',
 * 'get', 'herb', 'ration', 'lure', 'shout', 'torch', 'ward', or a stance name.
 * Returns an event bitmask.
 */
export function step(state, action) {
  if (state.dead || state.won) return EVENT_OVER;
  let events = EVENT_NONE;
  state.turn += 1;
  state.waitStreak = action === 'wait' ? state.waitStreak + 1 : 0;

  if (DIRS[action]) {
    events |= movePlayer(state, DIRS[action]);
  } else if (action === 'wait') {
    // Catch your breath: three quiet waits in a row mend 1 HP.
    if (state.waitStreak >= 3 && state.hp < state.maxHp && nearestEnemy(state, 4) === null) {
      state.hp = Math.min(state.maxHp, state.hp + 1);
      state.waitStreak = 0;
      log(state, 'You catch your breath. (+1 HP)');
    }
  } else if (action === 'get') {
    events |= pickUp(state);
  } else if (action === 'herb') {
    if (state.herbs > 0) {
      state.herbs -= 1;
      state.hp = Math.min(state.maxHp, state.hp + 8);
      log(state, `You chew a Mountain Herb. (+8 HP, ${state.hp}/${state.maxHp})`);
    } else log(state, 'You carry no herbs.');
  } else if (action === 'ration') {
    if (state.rations > 0) {
      state.rations -= 1;
      state.hp = Math.min(state.maxHp, state.hp + 4);
      log(state, `You eat a Ration. (+4 HP, ${state.hp}/${state.maxHp})`);
    } else log(state, 'You carry no rations.');
  } else if (action === 'lure') {
    if (state.rations > 0) {
      state.rations -= 1;
      const spots = [
        { x: state.player.x + 1, y: state.player.y },
        { x: state.player.x - 1, y: state.player.y },
        { x: state.player.x, y: state.player.y + 1 },
        { x: state.player.x, y: state.player.y - 1 },
      ].filter((s) => walkable(state, s.x, s.y, false));
      const spot = spots.length > 0 ? spots[0] : { x: state.player.x, y: state.player.y };
      state.lure = { x: spot.x, y: spot.y, turns: 3 };
      log(state, 'You drop a ration as a lure — the wolves turn toward it.');
    } else log(state, 'You carry no rations to lure with.');
  } else if (action === 'shout') {
    let fled = 0;
    for (const enemy of state.enemies) {
      const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
      if (enemy.kind === 'wolf' && dist <= 4) { enemy.fleeing = 2; fled += 1; }
    }
    log(state, fled > 0 ? `Your shout scatters ${fled} ${fled === 1 ? 'wolf' : 'wolves'} — but the noise carries.` : 'Your shout echoes off the rock. Something heard it.');
  } else if (action === 'torch') {
    if (!state.hasTorch) log(state, 'You carry no torch.');
    else {
      state.torchLit = !state.torchLit;
      log(state, state.torchLit ? 'You light the torch — the dark pulls back, and the wolves keep their distance.' : 'You douse the torch.');
    }
  } else if (action === 'ward') {
    events |= useWard(state);
  } else if (action === 'guard' || action === 'fierce' || action === 'balanced') {
    state.stance = action;
    log(state, `Stance: ${STANCES[action].name}.`);
  }

  // The cairn's clue, read aloud the first time you stand beside it.
  if (!state.clueRead) {
    const dist = Math.abs(state.player.x - state.cairn.x) + Math.abs(state.player.y - state.cairn.y);
    if (dist <= 1) {
      state.clueRead = true;
      log(state, `The cairn reads: "Seek ${state.quest.target} ${REGIONS[state.targetRegion - 1].hint}."`);
    }
  }

  enemiesAct(state);

  // Embers burn the unbooted.
  if (!state.dead && tileAt(state, state.player.x, state.player.y) === TILES.ember && !state.hasBoots) {
    state.hp -= 1;
    log(state, `The embers bite your feet. (${state.hp}/${state.maxHp})`);
    if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = 'burned on the embers of Ember Hollow'; }
  }

  // Home: a finished quest ends at the trailhead.
  if (!state.dead && state.returning && state.player.x === state.pass.trailhead.x && state.player.y === state.pass.trailhead.y) {
    state.won = true;
    log(state, 'You reach the trailhead. The mountain lets you go.');
    return events | EVENT_OVER;
  }

  updateSeen(state);
  if (state.dead) return events | EVENT_OVER;
  return events;
}

// A path of legal turns from the player to `to`, for the screenshot autopilot.
// Foes count as passable: the climber walks straight at a wolf in the road and
// strikes it, instead of wandering half the mountain to go around one wolf.
export function pathTo(state, to) {
  const passable = (x, y) => {
    const tile = tileAt(state, x, y);
    if (tile === TILES.wall || tile === TILES.tree || tile === TILES.rubble) return false;
    if (tile === TILES.chasm) return state.hasRope;
    if (tile === TILES.shrine) return state.hasWard;
    return true;
  };
  return findPath(state.grid, state.player, to, passable);
}

export { COLS, ROWS, zoneOfOrder };
