// Static data and tuning: the mountain's shape, its nine regions, the gear,
// the beasts and the quests. No behaviour lives here, only the tables world.js reads.
export const VIEW = {
  width: 1280,
  height: 720,
  cell: 16,
  cols: 54,
  rows: 40,
  mapX: 8,
  mapY: 92,
  panelX: 880,
  panelWidth: 392,
  topBarHeight: 84,
  miniMapX: 880,
  miniMapY: 92,
  miniMapCell: 3,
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
  stamina: '#8fd9a8',
  hunger: '#e8c45e',
  bleed: '#c0392b',
  chill: '#5dade2',
  bless: '#f2c14e',
  poison: '#7dce82',
  curse: '#b48ce0',
  weatherClear: '#f2c14e',
  weatherFog: '#9aa3c0',
  weatherStorm: '#e05d4d',
  weatherSnow: '#a8c8e8',
  weatherAsh: '#7a6a55',
};

export const DIFFICULTY = {
  easy: { name: 'Gentle Trail', hpMult: 1.3, dmgMult: 0.7, foodMult: 1.5, staminaMult: 1.3, scoreMult: 0.8, unlock: false },
  normal: { name: 'Mountain Path', hpMult: 1.0, dmgMult: 1.0, foodMult: 1.5, staminaMult: 1.0, scoreMult: 1.0, unlock: true },
  hard: { name: 'Cruel Ascent', hpMult: 0.8, dmgMult: 1.35, foodMult: 0.75, staminaMult: 0.8, scoreMult: 1.5, unlock: true },
};

// The nine regions, in chain order 1..9. The chain snakes through the 3x3 zones so
// each region borders the next; the clue names the target by its hint line.
export const REGIONS = [
  { name: 'Pinefoot', hint: 'where the pines crowd the trailhead', theme: 'pine', dark: false, depth: 1, lore: 'The pines here grow twisted, their roots clutching secrets older than the pass.' },
  { name: 'Goat Trail', hint: 'where the goats pick their way', theme: 'scree', dark: false, depth: 2, lore: 'Sure-footed beasts once carried pilgrims; now only their bones mark the way.' },
  { name: 'Frozen Spring', hint: 'where the spring freezes', theme: 'ice', dark: false, depth: 3, lore: 'Water that never thaws, fed by a source no climber has found.' },
  { name: 'Old Shrine', hint: 'where the old shrine keeps its silence', theme: 'shrine', dark: false, depth: 4, lore: 'The ward stones still hum. Someone tends them, though no one lives here.' },
  { name: 'Wolf Den', hint: 'where the wolves den', theme: 'den', dark: false, depth: 5, lore: 'The pack does not hunt for hunger. They guard something in the dark.' },
  { name: 'Wind Gap', hint: 'where the wind cuts the gap', theme: 'chasm', dark: false, depth: 6, lore: 'The chasm has no bottom — or so the cairn-builders claimed.' },
  { name: 'Ember Hollow', hint: 'where the embers never cool', theme: 'ember', dark: true, depth: 7, lore: 'Fire that burns without wood. The mountain remembers every hand that fed it.' },
  { name: 'Cloud Stair', hint: 'where the stair climbs into cloud', theme: 'stair', dark: false, depth: 8, lore: 'Steps carved by giants, or so the oldest tales say. Each step a prayer.' },
  { name: 'The Summit', hint: 'where the summit touches the sky', theme: 'summit', dark: false, depth: 9, lore: 'The peak does not touch the sky. The sky bends down to meet it.' },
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
  trap: '^',
  secret: '"',
  npc: '@',
  altar: '&',
  fountain: 'o',
  crystal: ':',
  mushroom: 'p',
  bone: '!',
  rune: '?',
};

export const WEATHER = {
  clear: { name: 'Clear', glyph: '☀', color: PALETTE.weatherClear, visMod: 0, moveMod: 1.0, desc: 'Good visibility, steady footing.' },
  fog: { name: 'Fog', glyph: '≈', color: PALETTE.weatherFog, visMod: -2, moveMod: 0.9, desc: 'Thick fog muffles sound and sight.' },
  storm: { name: 'Storm', glyph: '⚡', color: PALETTE.weatherStorm, visMod: -1, moveMod: 0.7, desc: 'Lightning splits the sky; wind tears at clothes.' },
  snow: { name: 'Snow', glyph: '*', color: PALETTE.weatherSnow, visMod: -1, moveMod: 0.8, desc: 'Snow blankets the trail; cold seeps deep.' },
  ash: { name: 'Ashfall', glyph: '·', color: PALETTE.weatherAsh, visMod: -2, moveMod: 0.9, desc: 'Grey ash drifts from the hollow; breath grows short.' },
};

export const TIME_OF_DAY = {
  dawn: { name: 'Dawn', glyph: '☀', color: PALETTE.gold, visMod: 0, spawnMod: 0.5 },
  day: { name: 'Day', glyph: '☀', color: PALETTE.gold, visMod: 1, spawnMod: 1.0 },
  dusk: { name: 'Dusk', glyph: '☽', color: PALETTE.orange, visMod: -1, spawnMod: 1.5 },
  night: { name: 'Night', glyph: '☾', color: PALETTE.muted, visMod: -2, spawnMod: 2.0 },
};

export const STATUS_EFFECTS = {
  bleeding: { name: 'Bleeding', glyph: '♥', color: PALETTE.bleed, tickDmg: 1, maxStacks: 5, duration: 8, desc: 'An open wound bleeds each turn. Herbs staunch it.' },
  chilled: { name: 'Chilled', glyph: '❄', color: PALETTE.chill, movePenalty: 0.5, dmgMod: 1.25, maxStacks: 3, duration: 12, desc: 'Cold numbs limbs; movement slows, blows strike harder.' },
  blessed: { name: 'Blessed', glyph: '✦', color: PALETTE.bless, healPerTurn: 1, dmgReduction: 0.5, maxStacks: 3, duration: 20, desc: 'A ward\'s grace lingers; wounds close, blows soften.' },
  poisoned: { name: 'Poisoned', glyph: '☠', color: PALETTE.poison, tickDmg: 1, maxStacks: 4, duration: 10, desc: 'Venom courses through your veins. Herbs draw it out.' },
  cursed: { name: 'Cursed', glyph: '✧', color: PALETTE.curse, luckPenalty: true, maxStacks: 2, duration: 15, desc: 'The mountain\'s malice weighs on you.' },
  fed: { name: 'Well Fed', glyph: '🍖', color: PALETTE.green, healPerTurn: 1, maxStacks: 1, duration: 30, desc: 'A good meal steadies the hand.' },
  winded: { name: 'Winded', glyph: '💨', color: PALETTE.orange, staminaRegenPenalty: 0.5, maxStacks: 2, duration: 8, desc: 'Breath comes short; stamina recovers slowly.' },
};

export const TRAPS = {
  spike: { name: 'Spike Trap', glyph: TILES.trap, dmg: [1, 3], effect: 'bleeding', chance: 0.2, desc: 'Hidden spikes tear at the unwary.' },
  gas: { name: 'Gas Vent', glyph: TILES.trap, dmg: [1, 1], effect: 'poisoned', chance: 0.3, desc: 'A hiss, a cloud — the old rock breathes poison.' },
  rune: { name: 'Cursed Rune', glyph: TILES.rune, dmg: [0, 0], effect: 'cursed', chance: 0.4, desc: 'A sigil flares beneath your boot.' },
  collapse: { name: 'Unstable Ceiling', glyph: TILES.rubble, dmg: [2, 4], effect: null, chance: 0.15, desc: 'The roof gives way — run or be buried.' },
  ice: { name: 'Thin Ice', glyph: TILES.ice, dmg: [1, 1], effect: 'chilled', chance: 0.5, desc: 'The ice cracks; freezing water waits below.' },
};

export const SECRETS = {
  passage: { name: 'Hidden Passage', glyph: TILES.secret, desc: 'A draft from nowhere — the wall is false.' },
  cache: { name: 'Hidden Cache', glyph: TILES.chest, desc: 'Loose stones conceal a climber\'s stash.' },
  shrine: { name: 'Forgotten Shrine', glyph: TILES.altar, desc: 'A tiny altar, still tended by unseen hands.' },
  fountain: { name: 'Mountain Spring', glyph: TILES.fountain, desc: 'Water clear as glass, sweet as summer rain.' },
  crystal: { name: 'Crystal Vein', glyph: TILES.crystal, desc: 'The rock sings when struck.' },
  mushroom: { name: 'Glowing Fungi', glyph: TILES.mushroom, desc: 'Soft light pulses from the caps.' },
  bone: { name: 'Old Bones', glyph: TILES.bone, desc: 'A climber who did not make it. Their pack remains.' },
};

export const NPCS = {
  hermit: { name: 'Old Hermit', glyph: 'H', color: PALETTE.blue, dialogue: [
    'The mountain tests those who listen.',
    'Three trails up. One down. Choose wisely.',
    'The wolves serve something older than hunger.',
    'Iron boots save soles. Ward charms save souls.',
  ], trade: { give: 'ration', receive: 'lore', cost: 1 } },
  merchant: { name: 'Wandering Merchant', glyph: 'M', color: PALETTE.gold, dialogue: [
    'Warere for the weary. Coin? No coin. Stories pay.',
    'A torch for a tale. A rope for a secret.',
    'The summit takes more than it gives.',
  ], trade: { give: 'gold', receive: 'gear', cost: 1 } },
  pilgrim: { name: 'Failed Pilgrim', glyph: 'P', color: PALETTE.muted, dialogue: [
    'I turned back at the Gap. The chasm... it stares.',
    'The Beast is not the worst thing up there.',
    'Take my herb. I have no use for it now.',
  ], trade: { give: 'herb', receive: 'nothing', cost: 0 } },
  spirit: { name: 'Mountain Spirit', glyph: 'S', color: PALETTE.purple, dialogue: [
    'You carry the mountain\'s breath.',
    'Three quests, one truth: the mountain remembers.',
    'Break the cycle. Or become it.',
  ], trade: { give: 'blessing', receive: 'sacrifice', cost: 1 } },
};

export const EVENTS = {
  rockfall: { name: 'Rockfall', desc: 'The mountain shifts. Dust and stone thunder down.', effect: 'block_path' },
  tremor: { name: 'Tremor', desc: 'The ground shudders. Something wakes deep below.', effect: 'spawn_foes' },
  aurora: { name: 'Aurora', desc: 'Light dances above the summit. The air hums with power.', effect: 'bless_area' },
  migration: { name: 'Wolf Migration', desc: 'The pack moves as one. A river of fur and fang.', effect: 'move_wolves' },
  spring: { name: 'Sudden Spring', desc: 'Water bursts from the rock — pure, cold, life.', effect: 'heal_player' },
  storm: { name: 'Sudden Storm', desc: 'Lightning splits the peak. Thunder walks the ridges.', effect: 'change_weather' },
  echo: { name: 'Mountain Echo', desc: 'Your shout returns changed — a warning? A reply?', effect: 'reveal_secret' },
  vision: { name: 'Vision', desc: 'The cairn stones glow. A path flashes in your mind.', effect: 'reveal_map' },
};

export const LORE_FRAGMENTS = [
  'The first climber drove a stake of iron into the summit. It still rings when struck.',
  'Wolves do not howl at the moon here. They howl at what the moon reveals.',
  'The chasm at Wind Gap was not always there. The old maps show a bridge.',
  'Every cairn holds a bone. The clue is written on it, in a tongue no scholar knows.',
  'The Sun Relic is not gold. It is a shard of the first dawn, caught in crystal.',
  'The curse on the shrine was laid by a climber who reached the top and refused to leave.',
  'The Beast was once a climber too. The mountain changes those who stay.',
  'Iron boots are forged from meteorite. The mountain gives its own metal to those who dig.',
  'Ward charms are made from the hair of the first wolf. The pack respects its own.',
  'The mountain has nine regions. The old tales speak of a tenth, beneath the roots.',
  'Rations last longer if you share them. The mountain knows greed.',
  'A shout in the dark is heard by everything. Choose your noise.',
  'The trailhead cairn is the oldest. Its clue has never been wrong.',
  'Rockfalls on the return are not random. They seal the way you came.',
  'The shortcut between Frozen Spring and Ember Hollow was carved by something huge.',
  'Embers that never cool burn with a fire that eats shadow, not wood.',
  'Cloud Stair steps are spaced for giants. Or for those who learn to fly.',
  'The summit touches the sky. The sky bleeds onto the snow.',
  'Every climber who returns leaves a piece of themselves in the cairn.',
  'The mountain calls. Not everyone answers. Not everyone who answers returns.',
  'Rope found at the Goat Trail was woven from mountain goat hair. It remembers the climb.',
  'Herbs that heal 8 HP grow only where blood has soaked the soil.',
  'The trolls are not beasts. They are the mountain\'s immune system.',
  'Imps spit stones that were once part of the peak. The mountain throws them back.',
  'A lit torch holds wolves at bay because the first fire was stolen from their den.',
  'The ward charm burns cold. It hurts to hold, but hurts more to lack.',
  'Padded coats are stitched from cloud-wool. The sheep graze on Cloud Stair.',
  'The Mountain Axe was forged at the summit. Its edge never dulls.',
  'Three waits in safety mend flesh. The mountain respects patience.',
  'Lure a wolf with a ration, and it remembers. The pack learns.',
  'A shout scatters wolves but calls the trolls. Everything listens.',
  'The relic warms the hand that carries it. It burns the unworthy.',
  'Breaking the curse requires a ward and a will stronger than the mountain\'s.',
  'Slaying the Beast does not end the mountain. It only changes the name of the peak.',
];

export const JOURNAL_ENTRIES = {
  region: {
    1: 'Pinefoot: The trailhead. Pines crowd close. The cairn stands sentinel.',
    2: 'Goat Trail: Scree shifts underfoot. Goats watch from ledges. Rope lies hidden.',
    3: 'Frozen Spring: Ice that never melts. Water sings beneath. A shortcut yawns deep.',
    4: 'Old Shrine: Ward stones hum. Silence presses. The curse waits for a charm.',
    5: 'Wolf Den: Eyes in the dark. The pack circles. Torchlight holds them back.',
    6: 'Wind Gap: The chasm yawns. Wind screams across. Rope makes a bridge.',
    7: 'Ember Hollow: Embers burn eternal. Iron boots or burned feet. The Beast may lair here.',
    8: 'Cloud Stair: Steps into cloud. Giants\' work. The air grows thin.',
    9: 'The Summit: The peak touches sky. The quest ends here. The way back begins.',
  },
  gear: {
    torch: 'Torch: Light the dark. Wolves fear flame. Press T to toggle.',
    rope: 'Rope: Cross the chasm at Wind Gap. Found in regions 2-3.',
    ward: 'Ward Charm: Enter the cursed shrine. Cold to the touch.',
    boots: 'Iron Boots: Walk embers unburned. Stand firm on ice. Meteorite-forged.',
    hatchet: 'Hatchet: 3-6 damage. Better than a dagger. Found in region 3.',
    axe: 'Mountain Axe: 4-8 damage. Forged at the summit. Never dulls.',
    coat: 'Padded Coat: -1 damage taken. Cloud-wool stitching. Found in region 5.',
    ration: 'Ration: Eat for 4 HP and fills hunger. Lure wolves. Carry many.',
    herb: 'Mountain Herb: Use for 8 HP; staunches bleeding and draws poison.',
    climbing_hook: 'Climbing Hook: Scale short cliffs. Stamina increased.',
    lantern: 'Oil Lantern: Burns long. Press T to light or douse.',
    amulet: 'Warding Amulet: Curses slide off; you feel blessed.',
    gloves: 'Climbing Gloves: No slide on ice. Traps reveal sooner.',
    cloak: 'Shadow Cloak: Wolves ignore you unless adjacent.',
    spear: 'Long Spear: Strike from 2 tiles with Reach stance (4).',
    bandolier: 'Bandolier: Carry more rations and herbs.',
    waterskin: 'Waterskin: Sips automatically when hunger climbs.',
    charm: 'Luck Charm: Reroll one failed check per region.',
    bomb: 'Flash Bomb: Blind nearby foes (B). One use only.',
  },
  foe: {
    wolf: 'Wolf: Hunts in packs. Torch holds at 2 paces. Lure with ration. Shout scatters.',
    troll: 'Rock Troll: Slow, tough, hits hard. 16 HP. Corridors limit its reach.',
    imp: 'Cave Imp: Spits stones from range. Keeps distance. 4 HP. Fragile up close.',
    beast: 'The Beast: 30 HP, 5-8 damage, fast, smart. The mountain\'s champion.',
    stalker: 'Shadow Stalker: Invisible in dark. Revealed by torch. Bleeds on hit.',
    yeti: 'Ice Yeti: Freezes foes. Chills on hit. Immune to cold. 20 HP.',
    wisp: 'Ember Wisp: Floats over chasms. Burns on touch. Dies to one blow.',
    harpy: 'Wind Harpy: Flies over walls. Shoves climbers. Shout grounds them.',
    golem: 'Stone Golem: Armored. Immune to crits. Slow. Weak to axe.',
    mimic: 'Chest Mimic: Looks like loot. Strikes when opened. 12 HP.',
  },
  mechanic: {
    stance: 'Stances: Balanced (1x/1x), Guard (0.5x/0.5x), Fierce (1.5x/1.25x). Change with 1/2/3.',
    torch: 'Torch: Lit torch expands sight, holds wolves 2 tiles back. T to toggle.',
    lure: 'Lure (L): Drop ration. Wolves chase it for 3 turns. Pack learns.',
    shout: 'Shout (H): Scatters wolves in 4 tiles. Calls trolls. Noise carries.',
    wait: 'Wait (.): 3 quiet waits heal 1 HP. No foes within 4 tiles.',
    chasm: 'Chasm: = tiles. Need rope to cross. Wind Gap (region 6).',
    ice: 'Ice: , tiles. Slides you forward. Iron boots stop slide.',
    ember: 'Ember: ^ tiles. Burns 1 HP/turn without boots.',
    water: 'Water: ~ tiles. Slow. Foes get extra move.',
    shrine: 'Shrine: % tiles. Need ward charm to enter (curse quest).',
    dark: 'Dark regions: Sight 3 unlit, 9 lit. Region 7 (Ember Hollow).',
    return: 'Return journey: Rockfalls block old trail. New crack opens. Mountain wakes.',
    weather: 'Weather changes visibility and movement. Check top bar.',
    time: 'Day/night cycle affects sight and spawns. Dawn/Day/Dusk/Night.',
    stamina: 'Stamina: Used for sprint, heavy attacks. Recovers on wait.',
    hunger: 'Hunger: Rises each turn. Eat rations to fill it. At 100, starving bites HP.',
    lore: 'Lore: Tales the mountain keeps. Hermits and old bones share them.',
    status: 'Status effects: Bleeding, Chilled, Blessed, Poisoned, Cursed, Fed, Winded.',
    traps: 'Traps: Hidden. Spike, Gas, Rune, Collapse, Ice. Perception helps.',
    secrets: 'Secrets: Hidden passages, caches, shrines, springs. Search walls.',
    npcs: 'NPCs: Hermit, Merchant, Pilgrim, Spirit. Talk, trade, learn lore.',
  },
};

// Gear: every piece opens a door the bare-handed climber cannot open.
export const GEAR = {
  rope: { name: 'Rope', glyph: 'R', blurb: 'cross the chasm at Wind Gap', weight: 2 },
  torch: { name: 'Torch', glyph: 'T', blurb: 'light the dark; wolves keep back', weight: 1 },
  ward: { name: 'Ward Charm', glyph: 'W', blurb: 'enter the cursed shrine', weight: 1 },
  boots: { name: 'Iron Boots', glyph: 'B', blurb: 'walk the embers; hold on ice', weight: 3 },
  hatchet: { name: 'Hatchet', glyph: 'H', blurb: 'weapon 3-6 damage', weight: 2 },
  axe: { name: 'Mountain Axe', glyph: 'A', blurb: 'weapon 4-8 damage', weight: 4 },
  coat: { name: 'Padded Coat', glyph: 'C', blurb: 'armour: -1 damage taken', weight: 2 },
  ration: { name: 'Ration', glyph: 'r', blurb: 'eat to heal 4 and fill hunger, or lure wolves', weight: 1 },
  herb: { name: 'Mountain Herb', glyph: 'h', blurb: 'heal 8; staunch bleeding, draw poison', weight: 1 },
  // New gear
  climbing_hook: { name: 'Climbing Hook', glyph: 'K', blurb: 'scale short cliffs; +10% stamina', weight: 1 },
  lantern: { name: 'Oil Lantern', glyph: 'L', blurb: 'burns longer than torch; repels wisps', weight: 2 },
  amulet: { name: 'Warding Amulet', glyph: 'A', blurb: 'resist curses; +1 blessed stack', weight: 1 },
  gloves: { name: 'Climbing Gloves', glyph: 'G', blurb: 'no stamina cost on ice; +1 trap find', weight: 1 },
  cloak: { name: 'Shadow Cloak', glyph: 'C', blurb: 'wolves ignore unless adjacent; -1 stealth', weight: 2 },
  spear: { name: 'Long Spear', glyph: 'S', blurb: 'weapon 2-5, reach 2 tiles', weight: 3 },
  bandolier: { name: 'Bandolier', glyph: 'B', blurb: 'carry +3 rations/herbs', weight: 1 },
  waterskin: { name: 'Waterskin', glyph: 'W', blurb: 'auto-drink at 25% hunger; 5 uses', weight: 1 },
  charm: { name: 'Luck Charm', glyph: 'C', blurb: 'reroll one failed check per region', weight: 1 },
  bomb: { name: 'Flash Bomb', glyph: '*', blurb: 'blind foes 3 tiles, 3 turns. 1 use', weight: 1 },
};

export const FOES = {
  wolf: { glyph: 'w', name: 'Wolf', hp: 6, dmg: [2, 3], speed: 1, sight: 8, color: '#9aa3c0', behavior: 'pack', loot: ['ration'] },
  troll: { glyph: 'T', name: 'Rock Troll', hp: 16, dmg: [3, 5], speed: 0.5, sight: 6, color: '#b48ce0', behavior: 'slow_strong', loot: ['herb'] },
  imp: { glyph: 'i', name: 'Cave Imp', hp: 4, dmg: [1, 1], speed: 1, sight: 7, color: '#e8913a', behavior: 'ranged', loot: [] },
  beast: { glyph: 'B', name: 'The Beast', hp: 25, dmg: [4, 7], speed: 1, sight: 9, color: '#e05d4d', behavior: 'boss', loot: ['relic'] },
  // New foes
  stalker: { glyph: 's', name: 'Shadow Stalker', hp: 10, dmg: [3, 5], speed: 1, sight: 10, color: '#4a4a6a', behavior: 'stealth', loot: ['cloak'] },
  yeti: { glyph: 'Y', name: 'Ice Yeti', hp: 20, dmg: [4, 7], speed: 0.75, sight: 7, color: '#a8c8e8', behavior: 'chill', loot: ['boots'] },
  wisp: { glyph: 'W', name: 'Ember Wisp', hp: 1, dmg: [2, 4], speed: 1.5, sight: 12, color: PALETTE.orange, behavior: 'fly_burn', loot: [] },
  harpy: { glyph: 'H', name: 'Wind Harpy', hp: 8, dmg: [2, 3], speed: 1.25, sight: 10, color: PALETTE.blue, behavior: 'fly_shove', loot: ['hook'] },
  golem: { glyph: 'G', name: 'Stone Golem', hp: 25, dmg: [5, 7], speed: 0.4, sight: 5, color: '#7a7a7a', behavior: 'armored', loot: ['axe'] },
  mimic: { glyph: '!', name: 'Chest Mimic', hp: 12, dmg: [4, 6], speed: 0.5, sight: 6, color: PALETTE.gold, behavior: 'ambush', loot: ['ration', 'herb', 'gold'] },
  bat: { glyph: 'b', name: 'Cave Bat', hp: 2, dmg: [1, 1], speed: 2, sight: 8, color: '#3a3a3a', behavior: 'swarm', loot: [] },
  shade: { glyph: 'S', name: 'Mountain Shade', hp: 15, dmg: [3, 4], speed: 1, sight: 9, color: '#2a2a4a', behavior: 'curse', loot: ['amulet'] },
  elemental: { glyph: 'E', name: 'Rock Elemental', hp: 18, dmg: [3, 5], speed: 0.5, sight: 6, color: '#6a6a6a', behavior: 'terrain', loot: ['crystal'] },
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
  // New quest variants
  pilgrim: {
    title: 'Guide the Pilgrim',
    target: 'the Lost Pilgrim',
    objective: 'Find the pilgrim in the high regions and escort them to the trailhead.',
    done: 'Pilgrim safe. Now return together — the pass has changed.',
  },
  spirit: {
    title: 'Lay the Spirit',
    target: 'the Mountain Spirit',
    objective: 'Find the spirit\'s anchor in the summit and put it to rest.',
    done: 'Spirit laid. The mountain sighs. Now descend — the pass has changed.',
  },
  relic_cursed: {
    title: 'Recover the Cursed Relic',
    target: 'the Cursed Sun Relic',
    objective: 'Find the Cursed Relic, cleanse it at the shrine, then return.',
    done: 'Relic cleansed. The curse lifts. Now carry it home — the pass has changed.',
  },
};

export const STANCES = {
  balanced: { name: 'Balanced', dealt: 1, taken: 1, staminaCost: 0, desc: 'Even measure. The default.' },
  guard: { name: 'Guard', dealt: 0.5, taken: 0.5, staminaCost: 1, desc: 'Half damage both ways. Costs stamina.' },
  fierce: { name: 'Fierce', dealt: 1.5, taken: 1.25, staminaCost: 2, desc: 'Hit harder, bleed more. Costs stamina.' },
  reach: { name: 'Reach', dealt: 0.8, taken: 1.1, staminaCost: 1, desc: 'Strike from 2 tiles (spear only).' },
  evade: { name: 'Evade', dealt: 0.7, taken: 0.6, staminaCost: 2, desc: 'Dodge more, hit less. Costs stamina.' },
};

export const PLAYER_START_HP = 30;
export const PLAYER_START_STAMINA = 20;
export const PLAYER_START_HUNGER = 0;
export const PLAYER_MAX_HUNGER = 100;
export const PLAYER_START_RATIONS = 10;
export const PLAYER_START_HERBS = 1;
export const PLAYER_START_WEAPON = { name: 'Rusty Dagger', min: 3, max: 5, reach: 1 };

export const SCORE_RANKS = [
  { min: 0, name: 'Lost Climber', glyph: '💀' },
  { min: 500, name: 'Trail Walker', glyph: '👣' },
  { min: 1500, name: 'Peak Seeker', glyph: '🏔' },
  { min: 3000, name: 'Mountain Warden', glyph: '🛡' },
  { min: 5000, name: 'Summit King', glyph: '👑' },
  { min: 8000, name: 'Legend of the Pass', glyph: '✦' },
];

export const UNLOCKABLES = {
  iron_will: { name: 'Iron Will', desc: 'Start with +5 max HP', cost: 1 },
  light_step: { name: 'Light Step', desc: 'Ice no longer slides you', cost: 1 },
  keen_eye: { name: 'Keen Eye', desc: 'Traps revealed at 2 tiles', cost: 2 },
  pack_rat: { name: 'Pack Rat', desc: 'Start with +2 rations', cost: 1 },
  wolf_friend: { name: 'Wolf Friend', desc: 'Wolves never attack first', cost: 2 },
  fire_walker: { name: 'Fire Walker', desc: 'Embers deal half damage', cost: 2 },
  lucky: { name: 'Lucky', desc: 'One free reroll per run', cost: 3 },
  sprinter: { name: 'Sprinter', desc: 'Sprint costs half stamina', cost: 2 },
  scholar: { name: 'Scholar', desc: 'Lore fragments give +1 HP', cost: 2 },
  survivor: { name: 'Survivor', desc: 'Start with herb', cost: 3 },
};

export const ACHIEVEMENTS = {
  first_win: { name: 'First Ascent', desc: 'Complete any quest on any difficulty' },
  all_quests: { name: 'Quest Master', desc: 'Complete all 6 quest types' },
  hard_win: { name: 'Cruel Conqueror', desc: 'Win on Cruel Ascent difficulty' },
  speed_run: { name: 'Speed Climber', desc: 'Win in under 200 turns' },
  pacifist: { name: 'Peaceful Passage', desc: 'Win with fewer than 5 kills' },
  hoarder: { name: 'Pack Rat', desc: 'Carry 10+ items at once' },
  lore_master: { name: 'Lore Master', desc: 'Collect 20 lore fragments' },
  no_gear: { name: 'Bare Hands', desc: 'Win without hatchet, axe, or spear' },
  all_regions: { name: 'Full Circuit', desc: 'Visit all 9 regions in one run' },
  weathered: { name: 'Weathered', desc: 'Experience all 5 weather types in one run' },
};

export const RANKS = SCORE_RANKS;