// Static data and tuning: the mountain's shape, its nine regions, the gear, the
// beasts and the quests. No behaviour lives here, only the tables world.js reads.
export const VIEW = {
  width: 1280,
  height: 720,
  cell: 16,
  cols: 54,
  rows: 40,
  mapX: 8,
  mapY: 72,
  panelX: 880,
  panelWidth: 392,
  topBarHeight: 64,
};

export const PALETTE = {
  backdrop: '#0b0e1a',
  topBar: '#12162a',
  panel: '#12162a',
  panelEdge: '#2a3358',
  floor: '#1b2138',
  floorDark: '#141830',
  wall: '#4a5878',
  wallDark: '#2c3550',
  text: '#e8e4d8',
  muted: '#9aa3c0',
  dim: '#5a6285',
  gold: '#f2c14e',
  green: '#7ec98f',
  red: '#e05d4d',
  blue: '#6fa8dc',
  orange: '#e8913a',
  purple: '#b48ce0',
  player: '#ffd94d',
  title: '#f2c14e',
};

// The nine regions, in chain order 1..9. The chain snakes through the 3x3 zones so
// each region borders the next; the clue names the target by its hint line.
export const REGIONS = [
  { name: 'Pinefoot', hint: 'where the pines crowd the trailhead', theme: 'pine', dark: false },
  { name: 'Goat Trail', hint: 'where the goats pick their way', theme: 'scree', dark: false },
  { name: 'Frozen Spring', hint: 'where the spring freezes', theme: 'ice', dark: false },
  { name: 'Old Shrine', hint: 'where the old shrine keeps its silence', theme: 'shrine', dark: false },
  { name: 'Wolf Den', hint: 'where the wolves den', theme: 'den', dark: false },
  { name: 'Wind Gap', hint: 'where the wind cuts the gap', theme: 'chasm', dark: false },
  { name: 'Ember Hollow', hint: 'where the embers never cool', theme: 'ember', dark: true },
  { name: 'Cloud Stair', hint: 'where the stair climbs into cloud', theme: 'stair', dark: false },
  { name: 'The Summit', hint: 'where the summit touches the sky', theme: 'summit', dark: false },
];

export const TILES = {
  wall: '#',
  floor: '.',
  tree: 'T',
  water: '~',
  ice: ',',
  chasm: '=',
  ember: '^',
  rubble: 'X',
  shrine: '%',
  cairn: '?',
  chest: '!',
  relic: '*',
};

// Gear: every piece opens a door the bare-handed climber cannot open.
export const GEAR = {
  rope: { name: 'Rope', glyph: 'R', blurb: 'cross the chasm at Wind Gap' },
  torch: { name: 'Torch', glyph: 'T', blurb: 'light the dark; wolves keep back' },
  ward: { name: 'Ward Charm', glyph: 'W', blurb: 'enter the cursed shrine' },
  boots: { name: 'Iron Boots', glyph: 'B', blurb: 'walk the embers; hold on ice' },
  hatchet: { name: 'Hatchet', glyph: 'H', blurb: 'weapon 3-6 damage' },
  axe: { name: 'Mountain Axe', glyph: 'A', blurb: 'weapon 4-8 damage' },
  coat: { name: 'Padded Coat', glyph: 'C', blurb: 'armour: -1 damage taken' },
  ration: { name: 'Ration', glyph: 'r', blurb: 'eat to heal 4, or lure wolves' },
  herb: { name: 'Mountain Herb', glyph: 'h', blurb: 'use to heal 8' },
};

// Foes. Speed 1 moves every turn, 0.5 every other turn. Behaviour is in world.js.
export const FOES = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 6, dmg: [2, 3], speed: 1, sight: 8, color: '#9aa3c0' },
  troll: { glyph: 'T', name: 'Rock Troll', hp: 16, dmg: [4, 6], speed: 0.5, sight: 6, color: '#b48ce0' },
  imp: { glyph: 'i', name: 'Cave Imp', hp: 4, dmg: [1, 2], speed: 1, sight: 7, color: '#e8913a' },
  beast: { glyph: 'B', name: 'The Beast', hp: 30, dmg: [5, 8], speed: 1, sight: 9, color: '#e05d4d' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Relic',
    target: 'the Sun Relic',
    objective: 'Find the Sun Relic, then carry it back to the trailhead.',
    done: 'Relic recovered. Now carry it home — the pass has changed.',
  },
  curse: {
    title: 'Break the Curse',
    target: 'the Cursed Shrine',
    objective: 'Reach the cursed shrine with a ward charm, break it, then return.',
    done: 'Curse broken. Now get back down — the pass has changed.',
  },
  beast: {
    title: 'Drive Out the Beast',
    target: 'the Beast',
    objective: 'Slay the Beast that holds the high pass, then return.',
    done: 'Beast slain. Now get back down — the pass has changed.',
  },
};

// Stances: the ordinary encounter's first decision. Guard halves both ways,
// Fierce hits harder and hurts more; Balanced is the middle road.
export const STANCES = {
  balanced: { name: 'Balanced', dealt: 1, taken: 1 },
  guard: { name: 'Guard', dealt: 0.5, taken: 0.5 },
  fierce: { name: 'Fierce', dealt: 1.5, taken: 1.25 },
};

export const PLAYER_START_HP = 30;
export const PLAYER_START_WEAPON = { name: 'Rusty Dagger', min: 3, max: 5 };
