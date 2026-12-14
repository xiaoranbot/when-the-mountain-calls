// The game itself: state, one keyboard turn at a time. No DOM here, so the rules
// can be driven by the browser loop, the screenshot autopilot, or a node test.
// A turn is: the player acts, the foes act, the mountain answers (embers, rest).
import { createRandom } from './random.js';
import {
  FOES, GEAR, PLAYER_START_HP, PLAYER_START_WEAPON, QUESTS, REGIONS, STANCES, TILES,
  WEATHER, TIME_OF_DAY, STATUS_EFFECTS, TRAPS, SECRETS, NPCS, EVENTS, LORE_FRAGMENTS,
  JOURNAL_ENTRIES, DIFFICULTY, UNLOCKABLES, ACHIEVEMENTS, RANKS, PALETTE,
  PLAYER_START_RATIONS, PLAYER_START_HERBS
} from './config.js';
import { COLS, ROWS, findPath, generatePass, zoneOfOrder } from './gen.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_QUEST = 4;
export const EVENT_CHANGED = 8;
export const EVENT_GET = 16;
export const EVENT_LORE = 32;
export const EVENT_NPC = 64;
export const EVENT_SECRET = 128;
export const EVENT_TRAP = 256;
export const EVENT_LEVELUP = 512;

const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const DIR_LIST = Object.values(DIRS);

function tileKey(x, y) {
  return `${x},${y}`;
}

function losClear(grid, ax, ay, bx, by) {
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
    if (state.traps.some((t) => t.x === x && t.y === y)) continue;
    if (state.secrets.some((s) => s.x === x && s.y === y)) continue;
    if (state.npcs.some((n) => n.x === x && n.y === y)) continue;
    if (awayFrom && Math.abs(x - awayFrom.x) + Math.abs(y - awayFrom.y) < 4) continue;
    if (x === state.player.x && y === state.player.y) continue;
    return { x, y };
  }
  return { x: room.x + 1, y: room.y + 1 };
}

function applyDifficulty(state, difficultyKey) {
  const diff = DIFFICULTY[difficultyKey] || DIFFICULTY.normal;
  state.difficulty = difficultyKey;
  state.difficultyData = diff;
  state.maxHp = Math.round(PLAYER_START_HP * diff.hpMult);
  state.hp = state.maxHp;
  state.staminaMax = Math.round(20 * diff.staminaMult);
  state.stamina = state.staminaMax;
  state.hungerMax = 100;
  state.hunger = 0;
  state.foodMult = diff.foodMult;
  state.dmgMult = diff.dmgMult;
  state.scoreMult = diff.scoreMult;
}

function loadMeta(state) {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('wtmc_meta') : null;
    if (saved) {
      state.meta = JSON.parse(saved);
    } else {
      state.meta = { unlocks: {}, achievements: {}, stats: { runs: 0, wins: 0, kills: 0, turns: 0, bestScore: 0 } };
    }
  } catch {
    state.meta = { unlocks: {}, achievements: {}, stats: { runs: 0, wins: 0, kills: 0, turns: 0, bestScore: 0 } };
  }
}

function saveMeta(state) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('wtmc_meta', JSON.stringify(state.meta));
    }
  } catch {}
}

function unlockAchievement(state, id) {
  if (!state.meta.achievements[id]) {
    state.meta.achievements[id] = true;
    saveMeta(state);
    log(state, `Achievement unlocked: ${ACHIEVEMENTS[id].name} — ${ACHIEVEMENTS[id].desc}`);
    return true;
  }
  return false;
}

function checkAchievements(state) {
  if (state.won) {
    unlockAchievement(state, 'first_win');
    if (state.difficulty === 'hard') unlockAchievement(state, 'hard_win');
    if (state.turn < 200) unlockAchievement(state, 'speed_run');
    if (state.kills < 5) unlockAchievement(state, 'pacifist');
    if (state.regionsVisited.size === 9) unlockAchievement(state, 'all_regions');
    let weatherTypes = new Set();
    // Track weather experienced (would need to be stored in state)
    // Simplified for now
  }
  const itemsCarried = (state.rations || 0) + (state.herbs || 0) + (state.hasTorch ? 1 : 0) + (state.hasRope ? 1 : 0) + (state.hasWard ? 1 : 0) + (state.hasBoots ? 1 : 0) + (state.hasCoat ? 1 : 0) + (state.weapon.name !== 'Rusty Dagger' ? 1 : 0);
  if (itemsCarried >= 10) unlockAchievement(state, 'hoarder');
  if (state.loreCollected >= 20) unlockAchievement(state, 'lore_master');
  if (state.won && state.weapon.name === 'Rusty Dagger') unlockAchievement(state, 'no_gear');
}

export function createWorld(seedText, difficultyKey = 'normal') {
  const rng = createRandom(seedText);
  const pass = generatePass(rng);
  const grid = pass.grid;
  
  // Select quest - expanded pool based on difficulty
  const questPool = ['relic', 'curse', 'beast'];
  if (difficultyKey === 'hard') {
    questPool.push('pilgrim', 'spirit', 'relic_cursed');
  }
  const questKind = rng.pick(questPool);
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
    stamina: 20,
    staminaMax: 20,
    hunger: 0,
    hungerMax: 100,
    stance: 'balanced',
    torchLit: false,
    hasTorch: false,
    hasLantern: false,
    lanternFuel: 0,
    hasRope: false,
    hasWard: false,
    hasBoots: false,
    hasCoat: false,
    hasHook: false,
    hasAmulet: false,
    hasGloves: false,
    hasCloak: false,
    hasBandolier: false,
    hasWaterskin: false,
    waterskinUses: 0,
    hasCharm: false,
    charmUsed: false,
    hasBomb: false,
    weapon: { ...PLAYER_START_WEAPON },
    rations: PLAYER_START_RATIONS,
    herbs: PLAYER_START_HERBS,
    relic: false,
    curseBroken: false,
    beastSlain: false,
    pilgrimRescued: false,
    spiritLaid: false,
    relicCleansed: false,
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
    traps: [],
    secrets: [],
    npcs: [],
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
    // New systems
    weather: 'clear',
    weatherTimer: 0,
    timeOfDay: 'dawn',
    timeTimer: 0,
    statusEffects: {},
    statusTimers: {},
    journalLatest: 'The cairn clue waits by the trailhead.',
    difficulty: difficultyKey,
    difficultyData: DIFFICULTY[difficultyKey],
    foodMult: 1.0,
    dmgMult: 1.0,
    scoreMult: 1.0,
    score: 0,
    loreCollected: 0,
    loreFragments: [],
    journal: { regions: {}, gear: {}, foes: {}, mechanics: {} },
    meta: { unlocks: {}, achievements: {}, stats: { runs: 0, wins: 0, kills: 0, turns: 0, bestScore: 0 } },
    npcsTalked: new Set(),
    trapsTriggered: 0,
    secretsFound: 0,
    weatherExperienced: new Set(['clear']),
    lastWeatherChange: 0,
    autoSaveTimer: 0,
  };

  applyDifficulty(state, difficultyKey);
  loadMeta(state);
  state.meta.stats.runs += 1;
  saveMeta(state);

  // The cairn by the trailhead carries the one true clue.
  const cairn = { x: pass.start.x + 2, y: pass.start.y };
  if (grid[cairn.y][cairn.x] === TILES.floor) grid[cairn.y][cairn.x] = TILES.cairn;
  state.cairn = cairn;

  // The quest's mark in its region.
  const targetRoom = pass.rooms[targetRegion];
  const mark = { x: targetRoom.x + Math.floor(targetRoom.w / 2), y: targetRoom.y + 1 };
  if (questKind === 'curse' || questKind === 'relic_cursed') {
    grid[mark.y][mark.x] = TILES.shrine;
    state.shrine = mark;
  } else if (questKind === 'relic') {
    state.items.push({ x: mark.x, y: mark.y, kind: 'relic' });
  } else if (questKind === 'beast') {
    const tile = { x: targetRoom.x + Math.floor(targetRoom.w / 2), y: targetRoom.y + Math.floor(targetRoom.h / 2) };
    const def = FOES.beast;
    state.enemies.push({
      kind: 'beast', x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
      name: def.name, glyph: def.glyph, color: def.color,
      moveTick: 0, fleeing: 0, distracted: 0, cool: 0,
    });
  } else if (questKind === 'pilgrim') {
    const tile = randomFloorTile(state, targetRegion, rng, state.player);
    const npcDef = NPCS.pilgrim;
    state.npcs.push({
      kind: 'pilgrim', x: tile.x, y: tile.y, name: npcDef.name, glyph: npcDef.glyph, color: npcDef.color,
      rescued: false, following: false,
      dialogue: [...npcDef.dialogue], trade: npcDef.trade,
    });
    state.pilgrimTarget = tile;
  } else if (questKind === 'spirit') {
    const tile = { x: targetRoom.x + Math.floor(targetRoom.w / 2), y: targetRoom.y + Math.floor(targetRoom.h / 2) };
    const npcDef = NPCS.spirit;
    state.npcs.push({
      kind: 'spirit', x: tile.x, y: tile.y, name: npcDef.name, glyph: npcDef.glyph, color: npcDef.color,
      anchor: true,
      dialogue: [...npcDef.dialogue], trade: npcDef.trade,
    });
    state.spiritAnchor = tile;
  }

  // Place gear
  function placeItem(kind, region, nearStart) {
    const tile = randomFloorTile(state, region, rng, nearStart ? state.player : null);
    state.items.push({ x: tile.x, y: tile.y, kind });
    return tile;
  }
  function placeTrap(kind, region) {
    const tile = randomFloorTile(state, region, rng, state.player);
    state.traps.push({ x: tile.x, y: tile.y, kind, triggered: false, detected: false });
    return tile;
  }
  function placeSecret(kind, region) {
    const room = state.pass.rooms[region];
    // Place on a wall adjacent to floor
    for (let tries = 0; tries < 30; tries += 1) {
      const x = rng.range(room.x, room.x + room.w - 1);
      const y = rng.range(room.y, room.y + room.h - 1);
      if (state.grid[y][x] === TILES.wall) {
        // Check if adjacent to floor
        for (const dir of DIR_LIST) {
          if (state.grid[y + dir.y][x + dir.x] === TILES.floor) {
            state.secrets.push({ x, y, kind, revealed: false });
            return;
          }
        }
      }
    }
  }
  function placeNPC(kind, region) {
    const tile = randomFloorTile(state, region, rng, state.player);
    const npcDef = NPCS[kind];
    state.npcs.push({
      kind, x: tile.x, y: tile.y, name: npcDef.name, glyph: npcDef.glyph, color: npcDef.color,
      dialogue: [...npcDef.dialogue], trade: npcDef.trade,
    });
  }

  // Original gear placement
  placeItem('torch', 1, true);
  placeItem('rope', rng.pick([2, 3]));
  placeItem('ward', rng.pick([3, 4]));
  placeItem('boots', rng.pick([4, 5]));
  placeItem('hatchet', 3);
  placeItem('axe', 6);
  placeItem('coat', 5);
  placeItem('ration', 1, true);
  placeItem('ration', 2);
  placeItem('ration', 3);
  placeItem('ration', 4);
  placeItem('ration', 5);
  placeItem('ration', 6);
  placeItem('ration', 7);
  placeItem('ration', 8);
  placeItem('ration', 9);
  placeItem('herb', 1, true);
  placeItem('herb', 2);
  placeItem('herb', 3);
  placeItem('herb', 4);
  placeItem('herb', 6);
  placeItem('herb', 8);
  placeItem('herb', 9);
  placeItem('chest', rng.pick([2, 4]));
  placeItem('chest', rng.pick([6, 8]));

  // New gear - rarer
  if (rng.chance(0.3)) placeItem('climbing_hook', rng.pick([2, 3, 4]));
  if (rng.chance(0.2)) placeItem('lantern', rng.pick([3, 4, 5]));
  if (rng.chance(0.15)) placeItem('amulet', rng.pick([4, 5, 6]));
  if (rng.chance(0.2)) placeItem('gloves', rng.pick([2, 3]));
  if (rng.chance(0.15)) placeItem('cloak', rng.pick([5, 6, 7]));
  if (rng.chance(0.1)) placeItem('spear', rng.pick([6, 7, 8]));
  if (rng.chance(0.25)) placeItem('bandolier', rng.pick([3, 4, 5]));
  if (rng.chance(0.3)) placeItem('waterskin', rng.pick([1, 2, 3, 4]));
  if (rng.chance(0.1)) placeItem('charm', rng.pick([5, 6, 7]));
  if (rng.chance(0.2)) placeItem('bomb', rng.pick([4, 5, 6]));

  // Traps - fewer on lower difficulties
  const trapCount = difficultyKey === 'hard' ? 8 : difficultyKey === 'normal' ? 5 : 3;
  const trapKinds = ['spike', 'gas', 'rune', 'collapse', 'ice'];
  for (let i = 0; i < trapCount; i++) {
    const region = rng.pick([2, 3, 4, 5, 6, 7, 8]);
    const kind = rng.pick(trapKinds);
    placeTrap(kind, region);
  }

  // Secrets
  const secretCount = difficultyKey === 'hard' ? 6 : difficultyKey === 'normal' ? 4 : 2;
  const secretKinds = ['passage', 'cache', 'shrine', 'fountain', 'crystal', 'mushroom', 'bone'];
  for (let i = 0; i < secretCount; i++) {
    const region = rng.pick([2, 3, 4, 5, 6, 7, 8, 9]);
    const kind = rng.pick(secretKinds);
    placeSecret(kind, region);
  }

  // NPCs: a hermit always waits in region 2, on the only road up, so a first
  // climb reliably meets someone — talk (step beside them) for lore and trade.
  placeNPC('hermit', 2);
  if (rng.chance(0.3)) placeNPC('hermit', rng.pick([3, 4]));
  if (rng.chance(0.3)) placeNPC('merchant', rng.pick([4, 5, 6]));
  if (rng.chance(0.3)) placeNPC('pilgrim', rng.pick([3, 4, 5]));
  if (rng.chance(0.1)) placeNPC('spirit', rng.pick([7, 8, 9]));

  // Foes by depth
  function spawn(kind, region, count = 1) {
    for (let i = 0; i < count; i++) {
      const tile = randomFloorTile(state, region, rng, state.player);
      const def = FOES[kind];
      state.enemies.push({
        kind, x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
        name: def.name, glyph: def.glyph, color: def.color,
        moveTick: 0, fleeing: 0, distracted: 0, cool: 0,
        behavior: def.behavior,
      });
    }
  }

  // Difficulty scales spawns
  const mult = difficultyKey === 'hard' ? 1.5 : difficultyKey === 'easy' ? 0.5 : 0.8;
  spawn('wolf', 2, Math.round(2 * mult));
  spawn('wolf', 3, Math.round(1 * mult)); spawn('imp', 3, Math.round(0.5 * mult));
  spawn('wolf', 4, Math.round(2 * mult)); spawn('imp', 4, Math.round(0.5 * mult));
  spawn('troll', 5, Math.round(1 * mult)); spawn('wolf', 5, Math.round(1 * mult));
  spawn('wolf', 6, Math.round(2 * mult)); spawn('imp', 6, Math.round(0.5 * mult));
  spawn('troll', 7, Math.round(1 * mult)); spawn('imp', 7, Math.round(0.5 * mult)); spawn('wolf', 7, Math.round(1 * mult));
  spawn('imp', 8, Math.round(1 * mult)); spawn('troll', 8, Math.round(1 * mult));
  spawn('wolf', 9, Math.round(2 * mult));

  // New foes by region theme - fewer on lower difficulties
  const newFoeMult = difficultyKey === 'hard' ? 1.0 : difficultyKey === 'easy' ? 0.3 : 0.5;
  if (rng.chance(0.4 * newFoeMult)) spawn('stalker', 4);
  if (rng.chance(0.3 * newFoeMult)) spawn('yeti', 3);
  if (rng.chance(0.3 * newFoeMult)) spawn('wisp', 7);
  if (rng.chance(0.2 * newFoeMult)) spawn('harpy', 6);
  if (rng.chance(0.2 * newFoeMult)) spawn('golem', 8);
  if (rng.chance(0.15 * newFoeMult)) spawn('mimic', rng.pick([3, 5, 7]));
  if (rng.chance(0.4 * newFoeMult)) spawn('bat', 4, 2);
  if (rng.chance(0.2 * newFoeMult)) spawn('shade', 8);
  if (rng.chance(0.15 * newFoeMult)) spawn('elemental', 9);

  // Apply unlocks from meta
  if (state.meta.unlocks.iron_will) { state.maxHp += 5; state.hp = state.maxHp; }
  if (state.meta.unlocks.pack_rat) { state.rations += 2; }
  if (state.meta.unlocks.survivor) { state.herbs += 1; }
  if (state.meta.unlocks.light_step) { state.hasBoots = true; log(state, 'Your steps are light on ice. (Iron Will)'); }
  if (state.meta.unlocks.wolf_friend) { log(state, 'The wolves sense a kindred spirit. (Wolf Friend)'); }
  if (state.meta.unlocks.fire_walker) { log(state, 'Embers feel warm, not burning. (Fire Walker)'); }

  log(state, `Seed ${state.seedText} — ${quest.title}. ${quest.objective}`);
  log(state, `Clue: seek ${quest.target} ${REGIONS[targetRegion - 1].hint}.`);
  log(state, `Trail: ${DIFFICULTY[difficultyKey].name}.`);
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
  let radius = isDarkRegion(state) ? (state.torchLit ? 9 : 3) : (state.torchLit ? 8 : 6);
  // Weather modifies
  const weather = WEATHER[state.weather];
  if (weather) radius += weather.visMod;
  // Time of day modifies
  const tod = TIME_OF_DAY[state.timeOfDay];
  if (tod) radius += tod.visMod;
  // Status effects
  if (state.statusEffects.chilled) radius = Math.max(1, radius - 1);
  if (state.statusEffects.blessed) radius += 1;
  return Math.max(1, Math.min(12, radius));
}

function log(state, message) {
  state.log.push(message);
  if (state.log.length > 60) state.log.shift();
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

function trapAt(state, x, y) {
  return state.traps.find((t) => t.x === x && t.y === y && !t.triggered) || null;
}

function secretAt(state, x, y) {
  return state.secrets.find((s) => s.x === x && s.y === y && !s.revealed) || null;
}

function npcAt(state, x, y) {
  return state.npcs.find((n) => n.x === x && n.y === y) || null;
}

function rollDamage(state, min, max) {
  return state.rng.range(min, max);
}

function stanceOf(state) {
  return STANCES[state.stance];
}

function applyStatus(state, effect, stacks = 1) {
  const def = STATUS_EFFECTS[effect];
  if (!def) return;
  const current = state.statusEffects[effect] || 0;
  const newStacks = Math.min(def.maxStacks || 5, current + stacks);
  state.statusEffects[effect] = newStacks;
  log(state, `You are ${def.name.toLowerCase()}! (${newStacks})`);
}

function removeStatus(state, effect, stacks = 1) {
  const current = state.statusEffects[effect] || 0;
  const newStacks = Math.max(0, current - stacks);
  if (newStacks === 0) delete state.statusEffects[effect];
  else state.statusEffects[effect] = newStacks;
}

// Status effects tick once per turn and then age: each effect carries a
// timer, and when the timer passes the effect's duration one stack falls
// off and the timer restarts. Without the ageing half, bleeding stacked to
// five and never left, which turned every stalker fight into a death
// sentence no herb could answer.
function processStatusEffects(state) {
  if (!state.statusTimers) state.statusTimers = {};
  for (const [effect, stacks] of Object.entries(state.statusEffects)) {
    const def = STATUS_EFFECTS[effect];
    if (!def) continue;
    if (def.tickDmg) {
      state.hp -= def.tickDmg * stacks;
      log(state, `${def.name} deals ${def.tickDmg * stacks} damage. (${state.hp}/${state.maxHp})`);
      if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = `succumbed to ${def.name.toLowerCase()}`; return; }
    }
    if (def.healPerTurn && state.hp < state.maxHp) {
      state.hp = Math.min(state.maxHp, state.hp + def.healPerTurn * stacks);
      log(state, `${def.name} heals ${def.healPerTurn * stacks} HP. (${state.hp}/${state.maxHp})`);
    }
    state.statusTimers[effect] = (state.statusTimers[effect] || 0) + 1;
    if (state.statusTimers[effect] >= (def.duration || 10)) {
      state.statusTimers[effect] = 0;
      removeStatus(state, effect, 1);
      if (!state.statusEffects[effect]) log(state, `${def.name} fades.`);
    }
  }
}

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
  // Critical chance
  if (state.rng.chance(0.1)) { damage *= 2; }
  // Stance modifier
  damage = Math.max(1, Math.round(damage * stance.dealt));
  // Enemy armor (golem)
  if (enemy.kind === 'golem') damage = Math.max(1, damage - 2);
  // Apply damage
  enemy.hp -= damage;
  let critical = damage > (state.weapon.max * stance.dealt);
  log(state, `You hit the ${enemy.name} for ${damage}${critical ? ' — a critical blow!' : '.'}`);
  // Apply status on hit
  if (enemy.kind === 'stalker') applyStatus(state, 'bleeding', 1);
  if (enemy.kind === 'yeti') applyStatus(state, 'chilled', 1);
  if (enemy.kind === 'wisp') applyStatus(state, 'burning', 1);
  if (enemy.kind === 'shade') applyStatus(state, 'cursed', 1);
  if (state.weapon.name === 'Mountain Axe' && state.rng.chance(0.15)) {
    applyStatus(enemy, 'stunned', 1);
  }
  if (enemy.hp <= 0) {
    state.enemies = state.enemies.filter((e) => e !== enemy);
    state.kills += 1;
    state.score += 10 * state.difficultyData.scoreMult;
    log(state, `The ${enemy.name} falls. (${state.kills} slain)`);
    // Loot
    const def = FOES[enemy.kind];
    if (def.loot && def.loot.length > 0) {
      const loot = state.rng.pick(def.loot);
      state.items.push({ x: enemy.x, y: enemy.y, kind: loot });
      log(state, `The ${enemy.name} drops a ${GEAR[loot]?.name || loot}.`);
    }
    if (enemy.kind === 'beast') {
      state.beastSlain = true;
      return completeQuest(state);
    }
    return EVENT_NONE;
  }
  // Wolf flees when hurt
  if (enemy.kind === 'wolf' && enemy.hp <= 2) {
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
  damage = Math.max(1, Math.round(damage * stance.taken * state.dmgMult));
  if (state.hasCoat) damage = Math.max(1, damage - 1);
  if (state.statusEffects.blessed) damage = Math.max(1, Math.round(damage * (1 - STATUS_EFFECTS.blessed.dmgReduction)));
  state.hp -= damage;
  log(state, `The ${enemy.name} hits you for ${damage}. (${state.hp}/${state.maxHp})`);
  // Apply enemy status effects
  if (enemy.kind === 'stalker') applyStatus(state, 'bleeding', 1);
  if (enemy.kind === 'yeti') applyStatus(state, 'chilled', 1);
  if (enemy.kind === 'wisp') applyStatus(state, 'burning', 1);
  if (enemy.kind === 'shade') applyStatus(state, 'cursed', 1);
  if (enemy.kind === 'imp') applyStatus(state, 'poisoned', 1);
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
  // Quest completion score
  state.score += 500 * state.difficultyData.scoreMult;
  return EVENT_QUEST | EVENT_CHANGED;
}

function applyReturnChange(state) {
  const rng = state.rng;
  const home = state.pass.trailhead;
  const road = pathTo(state, home);
  let blocked = 0;
  if (road && road.length > 8) {
    const candidates = road.slice(3, road.length - 2);
    for (const tile of candidates) {
      if (blocked >= 4) break;
      if (tileAt(state, tile.x, tile.y) !== TILES.floor) continue;
      if (Math.abs(tile.x - state.player.x) + Math.abs(tile.y - state.player.y) < 3) continue;
      if (enemyAt(state, tile.x, tile.y) || itemAt(state, tile.x, tile.y)) continue;
      state.grid[tile.y][tile.x] = TILES.rubble;
      if (pathTo(state, home) === null) {
        state.grid[tile.y][tile.x] = TILES.floor;
        continue;
      }
      blocked += 1;
    }
  }
  // New crack opens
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
  // Mountain wakes
  const wakeRegions = [];
  for (let region = 3; region < state.targetRegion; region += 1) {
    if (region !== currentRegion(state)) wakeRegions.push(region);
  }
  if (wakeRegions.length === 0) wakeRegions.push(3, 4, 5);
  const foeKinds = ['wolf', 'wolf', 'troll', 'imp', 'stalker'];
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
      // Check for secret revelation
      const secret = secretAt(state, x, y);
      if (secret && state.rng.chance(0.3)) {
        revealSecret(state, secret);
      }
    }
  }
  // Detect traps nearby
  for (const trap of state.traps) {
    if (!trap.triggered && !trap.detected) {
      const dist = Math.abs(trap.x - px) + Math.abs(trap.y - py);
      if (dist <= (state.hasGloves ? 2 : 1)) {
        trap.detected = true;
        log(state, `You notice a ${TRAPS[trap.kind].name} nearby!`);
      }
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
    if (enemy.stunned > 0) { enemy.stunned -= 1; continue; }
    const dist = Math.abs(enemy.x - px) + Math.abs(enemy.y - py);
    const cheb = Math.max(Math.abs(enemy.x - px), Math.abs(enemy.y - py));

    // Imp: ranged
    if (enemy.kind === 'imp') {
      if (enemy.cool > 0) enemy.cool -= 1;
      if (cheb <= 3 && cheb >= 2 && enemy.cool === 0 && losClear(state.grid, enemy.x, enemy.y, px, py) && state.rng.chance(0.6)) {
        const stance = stanceOf(state);
        const damage = Math.max(1, Math.round(rollDamage(state, def.dmg[0], def.dmg[1]) * stance.taken) - (state.hasCoat ? 1 : 0));
        state.hp -= damage;
        enemy.cool = 3; // Longer cooldown
        log(state, `The Cave Imp spits a stone for ${damage}. (${state.hp}/${state.maxHp})`);
        if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = 'spat to death by a Cave Imp'; }
        continue;
      }
      if (cheb < 3) { stepAway(state, enemy, px, py); continue; }
    }

    // Stalker: invisible in dark, revealed by torch
    if (enemy.kind === 'stalker') {
      const inDark = isDarkRegion(state) && !state.torchLit;
      if (inDark && cheb > 1) {
        // Stalker moves unseen
        if (dist <= def.sight) stepToward(state, enemy, px, py);
        continue;
      }
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) stepToward(state, enemy, px, py);
      continue;
    }

    // Yeti: chills on hit
    if (enemy.kind === 'yeti') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) stepToward(state, enemy, px, py);
      continue;
    }

    // Wisp: flies over everything, burns on touch
    if (enemy.kind === 'wisp') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) {
        // Can fly over chasms, walls
        const options = [];
        const dx = Math.sign(px - enemy.x);
        const dy = Math.sign(py - enemy.y);
        if (dx !== 0) options.push({ x: enemy.x + dx, y: enemy.y });
        if (dy !== 0) options.push({ x: enemy.x, y: enemy.y + dy });
        if (dx !== 0 && dy !== 0) options.push({ x: enemy.x + dx, y: enemy.y + dy });
        for (const next of options) {
          if (!(next.x === px && next.y === py)) {
            enemy.x = next.x; enemy.y = next.y; break;
          }
        }
      }
      continue;
    }

    // Harpy: flies, shoves
    if (enemy.kind === 'harpy') {
      if (cheb === 1) {
        // Shove player back
        const dir = { x: Math.sign(px - enemy.x), y: Math.sign(py - enemy.y) };
        const nx = px + dir.x, ny = py + dir.y;
        if (walkable(state, nx, ny, false)) {
          state.player.x = nx; state.player.y = ny;
          log(state, `The Wind Harpy shoves you back!`);
        }
        continue;
      }
      if (dist <= def.sight) {
        const options = [];
        const dx = Math.sign(px - enemy.x);
        const dy = Math.sign(py - enemy.y);
        if (dx !== 0) options.push({ x: enemy.x + dx, y: enemy.y });
        if (dy !== 0) options.push({ x: enemy.x, y: enemy.y + dy });
        if (dx !== 0 && dy !== 0) options.push({ x: enemy.x + dx, y: enemy.y + dy });
        for (const next of options) {
          if (!(next.x === px && next.y === py)) {
            enemy.x = next.x; enemy.y = next.y; break;
          }
        }
      }
      continue;
    }

    // Golem: slow, armored
    if (enemy.kind === 'golem') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) stepToward(state, enemy, px, py);
      continue;
    }

    // Mimic: ambush when adjacent
    if (enemy.kind === 'mimic') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      // Mimic doesn't chase far
      if (dist <= 3) stepToward(state, enemy, px, py);
      continue;
    }

    // Bat: swarm
    if (enemy.kind === 'bat') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) stepToward(state, enemy, px, py);
      continue;
    }

    // Shade: curses
    if (enemy.kind === 'shade') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) stepToward(state, enemy, px, py);
      continue;
    }

    // Elemental: terrain master
    if (enemy.kind === 'elemental') {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (dist <= def.sight) stepToward(state, enemy, px, py);
      continue;
    }

    // Torch holds wolves
    if (enemy.kind === 'wolf' && enemy.cowed) {
      if (cheb <= 3) stepAway(state, enemy, px, py);
      continue;
    }
    if (enemy.kind === 'wolf' && state.torchLit && cheb <= 2 && enemy.fleeing === 0) {
      stepAway(state, enemy, px, py);
      continue;
    }

    // Lure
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

    // Chase within sight
    if (dist <= def.sight) {
      if (cheb === 1) { enemyAttack(state, enemy); continue; }
      if (enemy.kind === 'wolf') {
        const crowding = state.enemies.filter((e) => e.kind === 'wolf' && e !== enemy && Math.max(Math.abs(e.x - px), Math.abs(e.y - py)) === 1).length;
        if (crowding >= 2) continue;
      }
      stepToward(state, enemy, px, py);
    } else if (state.rng.chance(0.3)) {
      const dir = state.rng.pick(DIR_LIST);
      const nx = enemy.x + dir.x;
      const ny = enemy.y + dir.y;
      if (walkable(state, nx, ny, true) && !(nx === px && ny === py) && regionAt(state, nx, ny) === regionAt(state, enemy.x, enemy.y)) {
        enemy.x = nx; enemy.y = ny;
      }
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
    // Journal entry
    if (!state.journal.regions[region]) {
      state.journal.regions[region] = true;
      log(state, `Journal updated: ${JOURNAL_ENTRIES.region[region] || 'New region discovered.'}`);
    }
    // Score for new region
    state.score += 50 * state.difficultyData.scoreMult;
  }
  // Ice slides
  if (tile === TILES.ice && !state.hasBoots && !state.hasGloves) {
    const sx = nx + dir.x;
    const sy = ny + dir.y;
    if (walkable(state, sx, sy, false) && !enemyAt(state, sx, sy)) {
      state.player.x = sx;
      state.player.y = sy;
      log(state, 'The ice carries you a step further.');
    }
  }
  // Water slows
  if (tile === TILES.water) {
    log(state, 'Cold water drags at your boots.');
    enemiesAct(state);
  }
  // Embers burn
  if (tile === TILES.ember && !state.hasBoots && !state.meta.unlocks.fire_walker) {
    state.hp -= 1;
    log(state, `The embers bite your feet. (${state.hp}/${state.maxHp})`);
    if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = 'burned on the embers of Ember Hollow'; }
  }
  // Check for trap
  const trap = trapAt(state, nx, ny);
  if (trap && !trap.triggered) {
    triggerTrap(state, trap);
  }
  // Check for secret
  const secret = secretAt(state, nx, ny);
  if (secret && !secret.revealed && state.rng.chance(0.2)) {
    revealSecret(state, secret);
  }
  // Check for NPC
  const npc = npcAt(state, nx, ny);
  if (npc) {
    talkToNPC(state, npc);
  }
  return EVENT_NONE;
}

function triggerTrap(state, trap) {
  trap.triggered = true;
  state.trapsTriggered += 1;
  const def = TRAPS[trap.kind];
  log(state, `${def.name} triggers! ${def.desc}`);
  if (def.dmg[0] > 0 || def.dmg[1] > 0) {
    const dmg = state.rng.range(def.dmg[0], def.dmg[1]);
    state.hp -= dmg;
    log(state, `You take ${dmg} damage. (${state.hp}/${state.maxHp})`);
    if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = `killed by a ${def.name.toLowerCase()}`; }
  }
  if (def.effect) {
    applyStatus(state, def.effect, 1);
  }
  if (trap.kind === 'collapse') {
    // Create rubble
    state.grid[trap.y][trap.x] = TILES.rubble;
    log(state, 'The ceiling collapses behind you!');
  }
}

function revealSecret(state, secret) {
  secret.revealed = true;
  state.secretsFound += 1;
  const def = SECRETS[secret.kind];
  log(state, `You discover a ${def.name}! ${def.desc}`);
  state.score += 100 * state.difficultyData.scoreMult;
  // Rewards based on secret type
  if (secret.kind === 'cache') {
    const loot = state.rng.pick(['ration', 'ration', 'herb', 'herb', 'gold']);
    state.items.push({ x: secret.x, y: secret.y, kind: loot });
    log(state, `The cache contains a ${GEAR[loot]?.name || loot}!`);
  } else if (secret.kind === 'fountain') {
    state.hp = Math.min(state.maxHp, state.hp + 10);
    state.hunger = Math.max(0, state.hunger - 20);
    log(state, 'The spring water heals and refreshes you.');
  } else if (secret.kind === 'shrine') {
    applyStatus(state, 'blessed', 2);
    log(state, 'The forgotten shrine bestows its blessing.');
  } else if (secret.kind === 'crystal') {
    state.items.push({ x: secret.x, y: secret.y, kind: 'crystal' });
    log(state, 'A shard of singing crystal lies here.');
  } else if (secret.kind === 'mushroom') {
    state.herbs += 1;
    log(state, 'The glowing fungi yield a Mountain Herb.');
  } else if (secret.kind === 'bone') {
    const loot = state.rng.pick(['ration', 'herb', 'hatchet', 'coat', 'rope']);
    state.items.push({ x: secret.x, y: secret.y, kind: loot });
    log(state, `The climber's pack holds a ${GEAR[loot]?.name || loot}.`);
  } else if (secret.kind === 'passage') {
    // Carve a passage through the wall
    state.grid[secret.y][secret.x] = TILES.floor;
    log(state, 'The false wall crumbles, revealing a hidden passage!');
  }
}

function talkToNPC(state, npc) {
  const key = `${npc.kind}_${npc.x}_${npc.y}`;
  if (state.npcsTalked.has(key)) {
    // Repeat dialogue
    const line = state.rng.pick(npc.dialogue);
    log(state, `${npc.name}: "${line}"`);
    return;
  }
  state.npcsTalked.add(key);
  const line = npc.dialogue[0];
  log(state, `${npc.name}: "${line}"`);
  // Journal
  if (!state.journal.mechanics.npcs) {
    state.journal.mechanics.npcs = true;
    log(state, 'Journal updated: NPCs offer dialogue, trade, and lore.');
  }
  // Trade
  if (npc.trade) {
    if (npc.kind === 'hermit' && state.rations > 0) {
      state.rations -= 1;
      giveLore(state);
      log(state, `You share a ration. The hermit shares a secret.`);
    } else if (npc.kind === 'merchant' && state.rations > 0) {
      state.rations -= 1;
      const gear = state.rng.pick(['rope', 'ward', 'hatchet', 'coat', 'herb']);
      state.items.push({ x: state.player.x, y: state.player.y, kind: gear });
      log(state, `The merchant trades for a ration. You receive a ${GEAR[gear].name}.`);
    } else if (npc.kind === 'pilgrim' && !npc.rescued) {
      state.herbs += 1;
      log(state, `The pilgrim gives you a herb. "Take it. I have no use."`);
    } else if (npc.kind === 'spirit') {
      applyStatus(state, 'blessed', 3);
      state.hp = Math.min(state.maxHp, state.hp + 5);
      log(state, `The spirit blesses you. You feel the mountain's grace.`);
    }
  }
}

function giveLore(state) {
  const fragment = state.rng.pick(LORE_FRAGMENTS.filter(f => !state.loreFragments.includes(f)));
  if (fragment) {
    state.loreFragments.push(fragment);
    state.loreCollected += 1;
    log(state, `Lore found: "${fragment}"`);
    if (state.meta.unlocks.scholar) {
      state.maxHp += 1;
      state.hp = Math.min(state.maxHp, state.hp + 1);
    }
  }
}

function pickUp(state) {
  const item = itemAt(state, state.player.x, state.player.y);
  if (!item) {
    log(state, 'Nothing here to pick up.');
    return EVENT_NONE;
  }
  state.items = state.items.filter((i) => i !== item);
  let events = EVENT_GET;
  switch (item.kind) {
    case 'torch':
      state.hasTorch = true;
      log(state, 'Picked up a Torch — press T to light it. Wolves hate the light.');
      if (!state.journal.gear.torch) { state.journal.gear.torch = true; log(state, 'Journal updated: Torch mechanics.'); }
      break;
    case 'rope':
      state.hasRope = true;
      log(state, 'Picked up a Rope — the chasm at Wind Gap can be crossed now.');
      if (!state.journal.gear.rope) { state.journal.gear.rope = true; log(state, 'Journal updated: Rope mechanics.'); }
      break;
    case 'ward':
      state.hasWard = true;
      log(state, 'Picked up a Ward Charm — the cursed shrine will let you in.');
      if (!state.journal.gear.ward) { state.journal.gear.ward = true; log(state, 'Journal updated: Ward charm mechanics.'); }
      break;
    case 'boots':
      state.hasBoots = true;
      log(state, 'Iron Boots — embers will not burn you, and ice will hold you.');
      if (!state.journal.gear.boots) { state.journal.gear.boots = true; log(state, 'Journal updated: Iron boots mechanics.'); }
      break;
    case 'hatchet':
      state.weapon = { name: 'Hatchet', min: 3, max: 6, reach: 1 };
      log(state, 'Picked up a Hatchet — your blows hit 3-6 now.');
      if (!state.journal.gear.hatchet) { state.journal.gear.hatchet = true; log(state, 'Journal updated: Hatchet mechanics.'); }
      break;
    case 'axe':
      state.weapon = { name: 'Mountain Axe', min: 4, max: 8, reach: 1 };
      log(state, 'Picked up a Mountain Axe — your blows hit 4-8 now.');
      if (!state.journal.gear.axe) { state.journal.gear.axe = true; log(state, 'Journal updated: Mountain axe mechanics.'); }
      break;
    case 'coat':
      state.hasCoat = true;
      log(state, 'Padded Coat — every blow against you hurts 1 less.');
      if (!state.journal.gear.coat) { state.journal.gear.coat = true; log(state, 'Journal updated: Padded coat mechanics.'); }
      break;
    case 'ration':
      state.rations += 1;
      log(state, `Picked up a Ration. (${state.rations} carried)`);
      if (!state.journal.gear.ration) { state.journal.gear.ration = true; log(state, 'Journal updated: Ration mechanics.'); }
      break;
    case 'herb':
      state.herbs += 1;
      log(state, `Picked up a Mountain Herb. (${state.herbs} carried)`);
      if (!state.journal.gear.herb) { state.journal.gear.herb = true; log(state, 'Journal updated: Herb mechanics.'); }
      break;
    case 'chest': {
      const found = state.rng.pick(['ration', 'ration', 'herb', 'gold']);
      if (found === 'ration') { state.rations += 1; log(state, 'The chest holds a Ration.'); }
      else if (found === 'herb') { state.herbs += 1; log(state, 'The chest holds a Mountain Herb.'); }
      else { state.score += 50; log(state, 'The chest holds gold!'); }
      break;
    }
    case 'relic':
      state.relic = true;
      log(state, 'The Sun Relic is yours — warm as a coal, heavy as a promise.');
      return completeQuest(state);
    case 'climbing_hook':
      state.hasHook = true;
      state.staminaMax += 2;
      log(state, 'Climbing Hook — scale short cliffs. Stamina increased.');
      break;
    case 'lantern':
      state.hasLantern = true;
      state.lanternFuel = 100;
      log(state, 'Oil Lantern — burns longer than a torch. Repels wisps. Fuel: 100');
      break;
    case 'amulet':
      state.hasAmulet = true;
      applyStatus(state, 'blessed', 1);
      log(state, 'Warding Amulet — curses slide off you. You feel blessed.');
      break;
    case 'gloves':
      state.hasGloves = true;
      log(state, 'Climbing Gloves — ice holds your step. Traps reveal at 2 tiles.');
      break;
    case 'cloak':
      state.hasCloak = true;
      log(state, 'Shadow Cloak — wolves ignore you unless adjacent.');
      break;
    case 'spear':
      state.weapon = { name: 'Long Spear', min: 2, max: 5, reach: 2 };
      log(state, 'Long Spear — strike from 2 tiles away. Reach stance (4) enables this.');
      break;
    case 'bandolier':
      state.hasBandolier = true;
      log(state, 'Bandolier — you can carry 3 more rations and herbs.');
      break;
    case 'waterskin':
      state.hasWaterskin = true;
      state.waterskinUses = 5;
      log(state, 'Waterskin — auto-drinks at 25% hunger. 5 uses.');
      break;
    case 'charm':
      state.hasCharm = true;
      log(state, 'Luck Charm — reroll one failed check per region.');
      break;
    case 'bomb':
      state.hasBomb = true;
      log(state, 'Flash Bomb — blind foes in 3 tiles for 3 turns. One use.');
      break;
    case 'gold':
      state.score += 100;
      log(state, 'Gold! Score increased.');
      break;
    default:
      break;
  }
  return events;
}

function useWard(state) {
  const shrine = state.shrine;
  if ((state.questKind !== 'curse' && state.questKind !== 'relic_cursed') || state.curseBroken) {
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
  if (state.questKind === 'relic_cursed') {
    state.relicCleansed = true;
    log(state, 'The ward flares — the curse breaks! The relic glows pure.');
  } else {
    log(state, 'The ward flares — the curse breaks like thin ice.');
  }
  return completeQuest(state);
}

function useLantern(state) {
  if (!state.hasLantern) {
    log(state, 'You carry no lantern.');
    return;
  }
  state.lanternFuel = Math.max(0, state.lanternFuel - 5);
  state.torchLit = !state.torchLit;
  if (state.torchLit) {
    log(state, `You light the lantern. Fuel: ${state.lanternFuel}`);
  } else {
    log(state, 'You douse the lantern.');
  }
}

function useBomb(state) {
  if (!state.hasBomb) {
    log(state, 'You have no flash bomb.');
    return;
  }
  state.hasBomb = false;
  let count = 0;
  for (const enemy of state.enemies) {
    const dist = Math.max(Math.abs(enemy.x - state.player.x), Math.abs(enemy.y - state.player.y));
    if (dist <= 3) {
      enemy.blinded = 3;
      count += 1;
    }
  }
  log(state, `Flash bomb detonates! ${count} foe${count !== 1 ? 's' : ''} blinded for 3 turns.`);
}

function sprint(state) {
  const cost = state.meta.unlocks.sprinter ? 1 : 2;
  if (state.stamina < cost) {
    log(state, 'Too winded to sprint.');
    return EVENT_NONE;
  }
  state.stamina -= cost;
  // Move two steps in last direction or prompt
  log(state, `You sprint! (-${cost} stamina)`);
  // For simplicity, just wait - sprint would need direction queue
  return EVENT_NONE;
}

export function step(state, action) {
  if (state.dead || state.won) return EVENT_OVER;
  let events = EVENT_NONE;
  state.turn += 1;
  state.waitStreak = action === 'wait' ? state.waitStreak + 1 : 0;
  state.autoSaveTimer += 1;

  // Hunger is pressure, not a clock: roughly one point per ten turns, so a
  // careful climber who forages rations on the road never starves, and only
  // a lost or greedy one feels it bite.
  if (state.rng.chance(0.10)) state.hunger = Math.min(state.hungerMax, state.hunger + 1);
  // Waterskin auto-drink
  if (state.hasWaterskin && state.waterskinUses > 0 && state.hunger >= 20) {
    state.hunger = Math.max(0, state.hunger - 20);
    state.waterskinUses -= 1;
    log(state, `Waterskin used. Uses left: ${state.waterskinUses}`);
  }
  // Starving only at the very end of the hunger bar, with log warnings
  // long before it (the HUD bar turns red at 75).
  if (state.hunger >= 90) {
    state.hp -= 1;
    log(state, `Starving! (${state.hp}/${state.maxHp})`);
    if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = 'starved on the mountain'; }
  }
  // Stamina regen
  if (action === 'wait' && state.stamina < state.staminaMax) {
    const regen = state.statusEffects.winded ? 0.5 : 1;
    state.stamina = Math.min(state.staminaMax, state.stamina + regen);
  }
  // Slow stamina regen while moving
  if (DIRS[action] && state.stamina < state.staminaMax && state.rng.chance(0.3)) {
    const regen = state.statusEffects.winded ? 0.5 : 1;
    state.stamina = Math.min(state.staminaMax, state.stamina + 0.5 * regen);
  }

  // Weather timer
  state.weatherTimer += 1;
  if (state.weatherTimer >= 50 + state.rng.range(0, 50)) {
    changeWeather(state);
    state.weatherTimer = 0;
  }

  // Time of day timer
  state.timeTimer += 1;
  if (state.timeTimer >= 30) {
    advanceTimeOfDay(state);
    state.timeTimer = 0;
  }

  // Process status effects at start of turn
  processStatusEffects(state);
  if (state.dead) return events | EVENT_OVER;

  if (DIRS[action]) {
    events |= movePlayer(state, DIRS[action]);
  } else if (action === 'wait') {
    if (state.waitStreak >= 3 && state.hp < state.maxHp && nearestEnemy(state, 4) === null) {
      state.hp = Math.min(state.maxHp, state.hp + 1);
      state.waitStreak = 0;
      log(state, 'You catch your breath. (+1 HP)');
    }
    // Stamina regen on wait
    state.stamina = Math.min(state.staminaMax, state.stamina + 2);
  } else if (action === 'get') {
    events |= pickUp(state);
  } else if (action === 'herb') {
    if (state.herbs > 0) {
      state.herbs -= 1;
      state.hp = Math.min(state.maxHp, state.hp + 8);
      state.hunger = Math.max(0, state.hunger - 10);
      // Herbs are the answer the status descriptions promise: they staunch
      // bleeding and draw out poison, two stacks at a time.
      removeStatus(state, 'bleeding', 2);
      removeStatus(state, 'poisoned', 2);
      log(state, `You chew a Mountain Herb. (+8 HP, wounds staunched, ${state.hp}/${state.maxHp})`);
      applyStatus(state, 'fed', 1);
    } else log(state, 'You carry no herbs.');
  } else if (action === 'ration') {
    if (state.rations > 0) {
      state.rations -= 1;
      state.hp = Math.min(state.maxHp, state.hp + 4);
      state.hunger = Math.max(0, state.hunger - 40);
      log(state, `You eat a Ration. (+4 HP, ${state.hp}/${state.maxHp})`);
      applyStatus(state, 'fed', 1);
    } else log(state, 'You carry no rations.');
  } else if (action === 'lure') {
    if (state.rations > 0) {
      state.rations -= 1;
      const spots = DIR_LIST.map(d => ({ x: state.player.x + d.x, y: state.player.y + d.y }))
        .filter(s => walkable(state, s.x, s.y, false));
      const spot = spots.length > 0 ? spots[0] : { x: state.player.x, y: state.player.y };
      state.lure = { x: spot.x, y: spot.y, turns: 3 };
      log(state, 'You drop a ration as a lure — the wolves turn toward it.');
    } else log(state, 'You carry no rations to lure with.');
  } else if (action === 'shout') {
    let fled = 0;
    for (const enemy of state.enemies) {
      const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
      if (enemy.kind === 'wolf' && dist <= 4) { enemy.fleeing = 2; fled += 1; }
      if (enemy.kind === 'harpy' && dist <= 4) { enemy.grounded = 2; fled += 1; }
    }
    log(state, fled > 0 ? `Your shout scatters ${fled} ${fled === 1 ? 'foe' : 'foes'} — but the noise carries.` : 'Your shout echoes off the rock. Something heard it.');
    // Chance to reveal secret
    if (state.rng.chance(0.15)) {
      for (const secret of state.secrets) {
        if (!secret.revealed && Math.abs(secret.x - state.player.x) + Math.abs(secret.y - state.player.y) <= 5) {
          revealSecret(state, secret);
          break;
        }
      }
    }
    // Attract distant foes
    for (const enemy of state.enemies) {
      const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
      if (dist > 8 && dist <= 15 && enemy.kind !== 'wolf' && state.rng.chance(0.3)) {
        enemy.moveTick += 1; // Extra move toward player
      }
    }
  } else if (action === 'torch') {
    if (!state.hasTorch && !state.hasLantern) log(state, 'You carry no light source.');
    else if (state.hasLantern) {
      useLantern(state);
    } else {
      state.torchLit = !state.torchLit;
      log(state, state.torchLit ? 'You light the torch — the dark pulls back, and the wolves keep their distance.' : 'You douse the torch.');
    }
  } else if (action === 'ward') {
    events |= useWard(state);
  } else if (action === 'bomb') {
    useBomb(state);
  } else if (action === 'sprint') {
    events |= sprint(state);
  } else if (action === 'journal') {
    // Handled in main.js - just log
    log(state, 'Journal opened. Press J to close.');
  } else if (action === 'map') {
    log(state, 'Map view toggled. Press M to close.');
  } else if (action === 'search') {
    // Search for secrets/traps adjacent
    let found = false;
    for (const dir of DIR_LIST) {
      const x = state.player.x + dir.x;
      const y = state.player.y + dir.y;
      const secret = secretAt(state, x, y);
      if (secret && !secret.revealed && state.rng.chance(0.5)) {
        revealSecret(state, secret);
        found = true;
      }
      const trap = trapAt(state, x, y);
      if (trap && !trap.detected && state.rng.chance(0.5)) {
        trap.detected = true;
        log(state, `You find a ${TRAPS[trap.kind].name}!`);
        found = true;
      }
    }
    if (!found) log(state, 'You find nothing unusual.');
  } else if (STANCES[action]) {
    const stance = STANCES[action];
    if (state.stamina >= (stance.staminaCost || 0)) {
      state.stance = action;
      if (stance.staminaCost) state.stamina -= stance.staminaCost;
      log(state, `Stance: ${stance.name}.`);
    } else {
      log(state, `Not enough stamina for ${stance.name}.`);
    }
  }

  // Cairn clue
  if (!state.clueRead) {
    const dist = Math.abs(state.player.x - state.cairn.x) + Math.abs(state.player.y - state.cairn.y);
    if (dist <= 1) {
      state.clueRead = true;
      log(state, `The cairn reads: "Seek ${state.quest.target} ${REGIONS[state.targetRegion - 1].hint}."`);
    }
  }

  enemiesAct(state);

  // Embers burn (redundant with movePlayer but safe)
  if (!state.dead && tileAt(state, state.player.x, state.player.y) === TILES.ember && !state.hasBoots && !state.meta.unlocks.fire_walker) {
    state.hp -= 1;
    log(state, `The embers bite your feet. (${state.hp}/${state.maxHp})`);
    if (state.hp <= 0) { state.hp = 0; state.dead = true; state.cause = 'burned on the embers of Ember Hollow'; }
  }

  // Home
  if (!state.dead && state.returning && state.player.x === state.pass.trailhead.x && state.player.y === state.pass.trailhead.y) {
    state.won = true;
    // Pilgrim quest check
    if (state.questKind === 'pilgrim') {
      const pilgrim = state.npcs.find(n => n.kind === 'pilgrim' && n.following);
      if (!pilgrim) {
        log(state, 'The pilgrim is not with you!');
        state.won = false;
      } else {
        log(state, 'You and the pilgrim reach the trailhead. The mountain lets you go.');
      }
    } else {
      log(state, 'You reach the trailhead. The mountain lets you go.');
    }
    // Final score calculation
    state.score += Math.round((state.maxHp - state.hp) * -10 + state.turn * -1 + state.kills * 10 + state.regionsVisited.size * 50 + state.loreCollected * 25 + state.secretsFound * 100);
    state.score = Math.round(state.score * state.difficultyData.scoreMult);
    if (state.score > state.meta.stats.bestScore) state.meta.stats.bestScore = state.score;
    state.meta.stats.wins += 1;
    state.meta.stats.kills += state.kills;
    state.meta.stats.turns += state.turn;
    saveMeta(state);
    checkAchievements(state);
    return events | EVENT_OVER;
  }

  // Lantern fuel drain
  if (state.torchLit && state.hasLantern) {
    state.lanternFuel = Math.max(0, state.lanternFuel - 0.5);
    if (state.lanternFuel === 0) {
      state.torchLit = false;
      log(state, 'The lantern gutters out.');
    }
  }

  updateSeen(state);
  if (state.dead) {
    state.meta.stats.kills += state.kills;
    state.meta.stats.turns += state.turn;
    saveMeta(state);
    return events | EVENT_OVER;
  }
  return events;
}

function changeWeather(state) {
  const current = state.weather;
  const options = Object.keys(WEATHER).filter(w => w !== current);
  // Weight by region
  const region = currentRegion(state);
  let weights = {};
  if (region === 3) weights = { snow: 3, fog: 2, clear: 1, storm: 1, ash: 1 };
  else if (region === 7) weights = { ash: 3, storm: 2, clear: 1, fog: 1, snow: 1 };
  else if (region === 6) weights = { storm: 3, fog: 2, clear: 1, ash: 1, snow: 1 };
  else if (region === 9) weights = { storm: 2, snow: 2, clear: 1, fog: 1, ash: 1 };
  else weights = { clear: 3, fog: 2, storm: 1, snow: 1, ash: 1 };
  let total = 0;
  for (const w of options) total += weights[w] || 1;
  let roll = state.rng.range(1, total);
  for (const w of options) {
    roll -= weights[w] || 1;
    if (roll <= 0) {
      state.weather = w;
      state.weatherExperienced.add(w);
      log(state, `The weather changes: ${WEATHER[w].name}. ${WEATHER[w].desc}`);
      break;
    }
  }
}

function advanceTimeOfDay(state) {
  const order = ['dawn', 'day', 'dusk', 'night'];
  const idx = order.indexOf(state.timeOfDay);
  state.timeOfDay = order[(idx + 1) % 4];
  const tod = TIME_OF_DAY[state.timeOfDay];
  log(state, `${tod.name} breaks over the pass.`);
  // Night spawns more foes
  if (state.timeOfDay === 'night') {
    const region = currentRegion(state);
    if (region >= 3 && region <= 8 && state.rng.chance(0.3)) {
      const kind = state.rng.pick(['wolf', 'imp', 'bat']);
      const tile = randomFloorTile(state, region, state.rng, state.player);
      const def = FOES[kind];
      state.enemies.push({
        kind, x: tile.x, y: tile.y, hp: def.hp, maxHp: def.hp,
        name: def.name, glyph: def.glyph, color: def.color,
        moveTick: 0, fleeing: 0, distracted: 0, cool: 0,
      });
      log(state, `A ${def.name} stirs in the night.`);
    }
  }
}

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