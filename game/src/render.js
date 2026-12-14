// Drawing only: the world's state and the current screen in, pixels out. The
// map is ASCII on a canvas grid; the right panel names the seed, the region, the
// quest, the clue and the gear, so every thing the brief asks for is readable
// at a glance — and readable again when the screenshot is shrunk.
import { PALETTE, REGIONS, STANCES, TILES, VIEW, WEATHER, TIME_OF_DAY, STATUS_EFFECTS, DIFFICULTY, RANKS } from './config.js';
import { COLS, ROWS } from './gen.js';
import { currentRegion, isDarkRegion, regionAt, sightRadius } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HELP = 'help';
export const SCREEN_OVER = 'over';
export const SCREEN_JOURNAL = 'journal';
export const SCREEN_MAP = 'map';
export const SCREEN_DIFFICULTY = 'difficulty';

const TILE_COLORS = {
  [TILES.wall]: PALETTE.wall,
  [TILES.floor]: PALETTE.dim,
  [TILES.tree]: PALETTE.green,
  [TILES.water]: PALETTE.blue,
  [TILES.ice]: '#a8c8e8',
  [TILES.chasm]: '#3a2a4a',
  [TILES.ember]: PALETTE.orange,
  [TILES.rubble]: '#7a6a55',
  [TILES.shrine]: PALETTE.purple,
  [TILES.cairn]: PALETTE.gold,
  [TILES.chest]: PALETTE.gold,
  [TILES.relic]: PALETTE.gold,
  [TILES.trap]: PALETTE.red,
  [TILES.secret]: PALETTE.muted,
  [TILES.npc]: PALETTE.blue,
  [TILES.altar]: PALETTE.purple,
  [TILES.fountain]: PALETTE.blue,
  [TILES.crystal]: PALETTE.gold,
  [TILES.mushroom]: PALETTE.green,
  [TILES.bone]: PALETTE.muted,
  [TILES.rune]: PALETTE.purple,
};

const ITEM_GLYPHS = {
  torch: 'T', rope: 'R', ward: 'W', boots: 'B', hatchet: 'H', axe: 'A',
  coat: 'C', ration: 'r', herb: 'h', chest: '!', relic: '*',
  climbing_hook: 'K', lantern: 'L', amulet: 'A', gloves: 'G', cloak: 'C',
  spear: 'S', bandolier: 'B', waterskin: 'W', charm: 'C', bomb: '*',
  gold: '$', crystal: ':',
};
const ITEM_COLORS = {
  torch: PALETTE.orange, rope: PALETTE.gold, ward: PALETTE.purple,
  boots: PALETTE.blue, hatchet: '#c8b090', axe: '#c8b090', coat: PALETTE.green,
  ration: PALETTE.green, herb: PALETTE.green, chest: PALETTE.gold, relic: PALETTE.gold,
  climbing_hook: PALETTE.blue, lantern: PALETTE.orange, amulet: PALETTE.purple,
  gloves: PALETTE.green, cloak: PALETTE.muted, spear: '#c8b090',
  bandolier: PALETTE.gold, waterskin: PALETTE.blue, charm: PALETTE.gold,
  bomb: PALETTE.red, gold: PALETTE.gold, crystal: PALETTE.gold,
};

function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line.length > 0) {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const fonts = new Map();
  function font(size, bold) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ui-monospace, Menlo, Consolas, "Liberation Mono", monospace`);
    return fonts.get(key);
  }
  function text(value, x, y, size, color, align, bold) {
    context.font = font(size, bold);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }
  function cellGlyph(glyph, cx, cy, color, dim) {
    context.font = font(VIEW.cell, true);
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.globalAlpha = dim ? 0.35 : 1;
    context.fillText(glyph, VIEW.mapX + cx * VIEW.cell + VIEW.cell / 2, VIEW.mapY + cy * VIEW.cell + VIEW.cell / 2);
    context.globalAlpha = 1;
  }
  function miniCellGlyph(glyph, cx, cy, color, dim) {
    context.font = font(VIEW.miniMapCell, true);
    context.fillStyle = color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.globalAlpha = dim ? 0.4 : 1;
    context.fillText(glyph, VIEW.miniMapX + cx * VIEW.miniMapCell + VIEW.miniMapCell / 2, VIEW.miniMapY + cy * VIEW.miniMapCell + VIEW.miniMapCell / 2);
    context.globalAlpha = 1;
  }

  function drawMap(state) {
    const seen = state.seen;
    const explored = state.explored;
    for (let y = 0; y < state.grid.length; y += 1) {
      for (let x = 0; x < state.grid[y].length; x += 1) {
        const tile = state.grid[y][x];
        const key = `${x},${y}`;
        const px = VIEW.mapX + x * VIEW.cell;
        const py = VIEW.mapY + y * VIEW.cell;
        if (!explored.has(key)) {
          context.fillStyle = '#0d1122';
          context.fillRect(px, py, VIEW.cell, VIEW.cell);
          if (tile === TILES.wall) cellGlyph('#', x, y, '#232c4d', true);
          continue;
        }
        const dim = !seen.has(key);
        context.fillStyle = dim ? PALETTE.floorDark : PALETTE.floor;
        context.fillRect(px, py, VIEW.cell, VIEW.cell);
        if (tile === TILES.wall) {
          cellGlyph('#', x, y, dim ? PALETTE.wallDark : TILE_COLORS[TILES.wall], dim);
        } else if (tile !== TILES.floor) {
          cellGlyph(tile, x, y, TILE_COLORS[tile] || PALETTE.dim, dim);
        }
      }
    }
    // Items
    for (const item of state.items) {
      const key = `${item.x},${item.y}`;
      if (!seen.has(key)) continue;
      cellGlyph(ITEM_GLYPHS[item.kind] || '?', item.x, item.y, ITEM_COLORS[item.kind] || PALETTE.gold, false);
    }
    // Traps (detected)
    for (const trap of state.traps) {
      const key = `${trap.x},${trap.y}`;
      if (!seen.has(key)) continue;
      if (trap.detected || trap.triggered) {
        cellGlyph(TILES.trap, trap.x, trap.y, trap.triggered ? PALETTE.red : PALETTE.orange, false);
      }
    }
    // Secrets (revealed)
    for (const secret of state.secrets) {
      const key = `${secret.x},${secret.y}`;
      if (!seen.has(key)) continue;
      if (secret.revealed) {
        cellGlyph(TILES.secret, secret.x, secret.y, PALETTE.gold, false);
      }
    }
    // NPCs
    for (const npc of state.npcs) {
      const key = `${npc.x},${npc.y}`;
      if (!seen.has(key)) continue;
      cellGlyph(npc.glyph, npc.x, npc.y, npc.color, false);
    }
    // Foes
    for (const enemy of state.enemies) {
      const key = `${enemy.x},${enemy.y}`;
      if (!seen.has(key)) continue;
      cellGlyph(enemy.glyph, enemy.x, enemy.y, enemy.color, false);
      if (enemy.hp < enemy.maxHp) {
        context.fillStyle = PALETTE.red;
        context.fillRect(VIEW.mapX + enemy.x * VIEW.cell + 2, VIEW.mapY + enemy.y * VIEW.cell + VIEW.cell - 4, (VIEW.cell - 4) * (enemy.hp / enemy.maxHp), 2);
      }
      // Status indicators
      if (enemy.blinded > 0) {
        context.fillStyle = 'rgba(255,255,255,0.7)';
        context.fillRect(VIEW.mapX + enemy.x * VIEW.cell, VIEW.mapY + enemy.y * VIEW.cell, VIEW.cell, 2);
      }
    }
    // Player
    const p = state.player;
    cellGlyph('@', p.x, p.y, PALETTE.player, false);
    // Trailhead cairn
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 1;
    context.strokeRect(VIEW.mapX + state.cairn.x * VIEW.cell + 1, VIEW.mapY + state.cairn.y * VIEW.cell + 1, VIEW.cell - 2, VIEW.cell - 2);
  }

  function drawMiniMap(state) {
    const mmX = VIEW.miniMapX;
    const mmY = VIEW.miniMapY;
    const mmCell = VIEW.miniMapCell;
    const mmW = COLS * mmCell;
    const mmH = ROWS * mmCell;
    // Background
    context.fillStyle = '#080a14';
    context.fillRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(mmX - 2, mmY - 2, mmW + 4, mmH + 4);
    // Draw explored tiles
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const key = `${x},${y}`;
        if (!state.explored.has(key)) continue;
        const tile = state.grid[y][x];
        const dim = !state.seen.has(key);
        let color = PALETTE.floor;
        if (tile === TILES.wall) color = dim ? PALETTE.wallDark : PALETTE.wall;
        else if (tile === TILES.tree) color = PALETTE.green;
        else if (tile === TILES.water) color = PALETTE.blue;
        else if (tile === TILES.ice) color = '#a8c8e8';
        else if (tile === TILES.chasm) color = '#3a2a4a';
        else if (tile === TILES.ember) color = PALETTE.orange;
        else if (tile === TILES.rubble) color = '#7a6a55';
        else if (tile === TILES.shrine) color = PALETTE.purple;
        else if (tile === TILES.cairn) color = PALETTE.gold;
        else color = dim ? PALETTE.floorDark : PALETTE.floor;
        context.fillStyle = dim ? '#141830' : color;
        context.fillRect(mmX + x * mmCell, mmY + y * mmCell, mmCell, mmCell);
      }
    }
    // Player
    context.fillStyle = PALETTE.player;
    context.fillRect(mmX + state.player.x * mmCell, mmY + state.player.y * mmCell, mmCell, mmCell);
    // Trailhead
    context.fillStyle = PALETTE.gold;
    context.fillRect(mmX + state.cairn.x * mmCell, mmY + state.cairn.y * mmCell, mmCell, mmCell);
    // Quest target region center
    const targetRoom = state.pass.rooms[state.targetRegion];
    if (targetRoom) {
      const cx = targetRoom.x + Math.floor(targetRoom.w / 2);
      const cy = targetRoom.y + Math.floor(targetRoom.h / 2);
      context.fillStyle = PALETTE.red;
      context.fillRect(mmX + cx * mmCell, mmY + cy * mmCell, mmCell, mmCell);
    }
    // Regions visited markers
    for (const region of state.regionsVisited) {
      const room = state.pass.rooms[region];
      if (room) {
        const cx = room.x + Math.floor(room.w / 2);
        const cy = room.y + Math.floor(room.h / 2);
        context.strokeStyle = PALETTE.green;
        context.strokeRect(mmX + cx * mmCell - 1, mmY + cy * mmCell - 1, mmCell + 2, mmCell + 2);
      }
    }
  }

  function drawTopBar(state, screen) {
    context.fillStyle = PALETTE.topBar;
    context.fillRect(0, 0, VIEW.width, VIEW.topBarHeight);
    // Title
    text('WHEN THE MOUNTAIN CALLS', 16, 14, 20, PALETTE.title, 'left', true);
    // Region info
    const region = currentRegion(state);
    text(`REGION ${region}/9 · ${REGIONS[region - 1].name}`, 16, 40, 15, PALETTE.muted, 'left');
    // Seed and turn
    text(`SEED ${state.seedText}`, 320, 14, 15, PALETTE.muted, 'left');
    text(`TURN ${state.turn}`, 320, 40, 15, PALETTE.muted, 'left');
    // Difficulty, score and journal progress: the run at a glance.
    const diff = DIFFICULTY[state.difficulty];
    const diffColor = state.difficulty === 'hard' ? PALETTE.red
      : state.difficulty === 'easy' ? PALETTE.green : PALETTE.orange;
    text(`${diff.name}`, 480, 14, 15, diffColor, 'left', true);
    const loreFound = state.journal
      ? Object.values(state.journal).reduce((n, bucket) => n + Object.keys(bucket || {}).length, 0)
      : 0;
    text(`SCORE ${state.score || 0} · LORE ${loreFound}`, 480, 40, 14, PALETTE.muted, 'left');
    // HP
    const hearts = '♥'.repeat(Math.ceil(state.hp / 3)) + '♡'.repeat(Math.max(0, Math.ceil(state.maxHp / 3) - Math.ceil(state.hp / 3)));
    text(`HP ${hearts} ${state.hp}/${state.maxHp}`, 640, 14, 17, state.hp <= 6 ? PALETTE.red : PALETTE.green, 'left', true);
    // Stamina
    const stamPct = state.stamina / state.staminaMax;
    const stamBar = '█'.repeat(Math.round(stamPct * 10)) + '░'.repeat(10 - Math.round(stamPct * 10));
    text(`SP ${stamBar} ${Math.round(state.stamina)}/${state.staminaMax}`, 640, 40, 15, PALETTE.stamina, 'left');
    // Hunger
    const hungerPct = state.hunger / state.hungerMax;
    const hungerBar = '█'.repeat(Math.round(hungerPct * 10)) + '░'.repeat(10 - Math.round(hungerPct * 10));
    const hungerColor = state.hunger >= 75 ? PALETTE.red : state.hunger >= 50 ? PALETTE.orange : PALETTE.hunger;
    text(`HUN ${hungerBar} ${state.hunger}/${state.hungerMax}`, 850, 14, 15, hungerColor, 'left');
    // Weather & Time
    const weather = WEATHER[state.weather];
    const tod = TIME_OF_DAY[state.timeOfDay];
    text(`${weather?.glyph || ''} ${weather?.name || 'Clear'}  ${tod?.glyph || ''} ${tod?.name || 'Day'}`, 850, 40, 14, PALETTE.muted, 'left');
    // Quest title / returning
    text(state.returning ? 'RETURNING — the pass has changed' : state.quest.title, 1080, 14, 15, state.returning ? PALETTE.orange : PALETTE.gold, 'left');
    // Dark region indicator
    if (isDarkRegion(state)) text('DARK — light a torch (T)', 1080, 40, 14, PALETTE.purple, 'left');
    // Status effects with names, so a screenshot reader knows what the
    // glyphs mean without opening help.
    let sx = 16;
    const sy = VIEW.topBarHeight - 18;
    for (const [effect, stacks] of Object.entries(state.statusEffects)) {
      const def = STATUS_EFFECTS[effect];
      if (def) {
        const label = `${def.glyph} ${def.name}${stacks > 1 ? ' x' + stacks : ''}`;
        text(label, sx, sy, 13, def.color, 'left', true);
        sx += label.length * 8 + 18;
      }
    }
    if (state.weather && state.weather !== 'clear') {
      const w = WEATHER[state.weather];
      if (w) text(`${w.glyph} ${w.name} — ${w.desc || 'the mountain turns'}`, sx, sy, 13, PALETTE.muted, 'left');
    }
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, VIEW.topBarHeight - 1, VIEW.width, 1);
  }

  function panelSection(y, title) {
    text(title, VIEW.panelX + 12, y, 14, PALETTE.gold, 'left', true);
    return y + 22;
  }

  function drawPanel(state) {
    const x = VIEW.panelX;
    const w = VIEW.panelWidth;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, VIEW.topBarHeight, w, VIEW.height - VIEW.topBarHeight);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(x, VIEW.topBarHeight, 1, VIEW.height - VIEW.topBarHeight);
    let y = VIEW.topBarHeight + 10;

    // QUEST
    y = panelSection(y, 'QUEST');
    const quest = state.quest;
    text(quest.title, x + 12, y, 16, PALETTE.text, 'left', true);
    y += 22;
    let status = '';
    if (state.questKind === 'relic') status = state.relic ? '✓ Relic carried — return to the trailhead' : 'Relic: not yet found';
    else if (state.questKind === 'curse') status = state.curseBroken ? '✓ Curse broken — return to the trailhead' : 'Curse: unbroken — bring a ward charm';
    else if (state.questKind === 'beast') status = state.beastSlain ? '✓ Beast slain — return to the trailhead' : 'Beast: still holds the high pass';
    else if (state.questKind === 'pilgrim') status = state.pilgrimRescued ? '✓ Pilgrim rescued — return together' : 'Pilgrim: lost in the high passes';
    else if (state.questKind === 'spirit') status = state.spiritLaid ? '✓ Spirit laid to rest — descend' : 'Spirit: anchor at the summit';
    else if (state.questKind === 'relic_cursed') status = state.relicCleansed ? '✓ Relic cleansed — return to the trailhead' : 'Cursed Relic: cleanse at the shrine';
    for (const line of wrapText(status, 44)) { text(line, x + 12, y, 14, PALETTE.muted, 'left'); y += 18; }
    y += 6;

    // TRUE CLUE
    y = panelSection(y, 'TRUE CLUE — read from the cairn');
    const clue = `Seek ${quest.target} ${REGIONS[state.targetRegion - 1].hint}.`;
    for (const line of wrapText(`“${clue}”`, 44)) { text(line, x + 12, y, 14, PALETTE.text, 'left'); y += 18; }
    y += 6;

    // GEAR
    y = panelSection(y, 'GEAR — what you carry opens the way');
    const gearLines = [];
    gearLines.push(`Weapon: ${state.weapon.name} (${state.weapon.min}-${state.weapon.max}${state.weapon.reach > 1 ? `, reach ${state.weapon.reach}` : ''})`);
    if (state.hasTorch) gearLines.push(`Torch ${state.torchLit ? '(lit — wolves keep back)' : '(unlit — press T)'}`);
    if (state.hasLantern) gearLines.push(`Lantern ${state.torchLit ? `(lit — fuel ${Math.round(state.lanternFuel)})` : '(unlit — press T)'}`);
    if (state.hasRope) gearLines.push('Rope — cross the chasm');
    if (state.hasWard) gearLines.push('Ward Charm — enter the shrine');
    if (state.hasBoots) gearLines.push('Iron Boots — embers & ice');
    if (state.hasCoat) gearLines.push('Padded Coat — -1 damage taken');
    if (state.hasHook) gearLines.push('Climbing Hook — +stamina');
    if (state.hasAmulet) gearLines.push('Warding Amulet — resist curses');
    if (state.hasGloves) gearLines.push('Climbing Gloves — ice grip, trap sense');
    if (state.hasCloak) gearLines.push('Shadow Cloak — wolves ignore');
    if (state.hasBandolier) gearLines.push('Bandolier — +3 carry capacity');
    if (state.hasWaterskin) gearLines.push(`Waterskin — auto-drink (${state.waterskinUses} uses)`);
    if (state.hasCharm) gearLines.push(`Luck Charm ${state.charmUsed ? '(used)' : '(ready)'}`);
    if (state.hasBomb) gearLines.push('Flash Bomb — blind foes (B)');
    if (state.rations > 0) gearLines.push(`Rations ×${state.rations} — eat (E) or lure (L)`);
    if (state.herbs > 0) gearLines.push(`Mountain Herbs ×${state.herbs} — use (U) to heal 8`);
    if (gearLines.length === 0) gearLines.push('Only a rusty dagger and stubbornness.');
    for (const line of gearLines) { text(line, x + 12, y, 14, PALETTE.text, 'left'); y += 18; }
    y += 6;

    // STATUS EFFECTS
    if (Object.keys(state.statusEffects).length > 0) {
      y = panelSection(y, 'STATUS');
      for (const [effect, stacks] of Object.entries(state.statusEffects)) {
        const def = STATUS_EFFECTS[effect];
        if (def) {
          text(`${def.glyph} ${def.name}${stacks > 1 ? ' ×' + stacks : ''}`, x + 12, y, 14, def.color, 'left');
          y += 18;
        }
      }
      y += 6;
    }

    // TACTICS
    y = panelSection(y, 'TACTICS');
    const stance = STANCES[state.stance];
    text(`Stance: ${stance.name}`, x + 12, y, 14, PALETTE.text, 'left', true);
    y += 18;
    text('[1] Balanced [2] Guard [3] Fierce', x + 12, y, 13, PALETTE.text, 'left');
    y += 16;
    text('[4] Reach*   [5] Evade*   (* gear)', x + 12, y, 13, PALETTE.text, 'left');
    y += 18;
    for (const line of wrapText('Guard: half damage both ways. Fierce: +50% dealt, +25% taken. Reach: spear only. Evade: dodge more.', 42)) { text(line, x + 12, y, 13, PALETTE.muted, 'left'); y += 17; }
    for (const line of wrapText('Lure (L) turns wolves aside · Shout (H) scatters them · Search (S) finds secrets.', 42)) { text(line, x + 12, y, 13, PALETTE.muted, 'left'); y += 17; }
    for (const line of wrapText('Corridors are 1 wide: only one foe can reach you there. Sprint (Shift+dir) costs stamina.', 42)) { text(line, x + 12, y, 13, PALETTE.muted, 'left'); y += 17; }
    y += 6;

    // NEARBY
    y = panelSection(y, 'NEARBY');
    const near = state.enemies
      .filter((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= sightRadius(state))
      .slice(0, 5);
    if (near.length === 0) { text('Nothing stirs within sight.', x + 12, y, 14, PALETTE.muted, 'left'); y += 18; }
    for (const enemy of near) {
      const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
      text(`${enemy.glyph} ${enemy.name} — ${enemy.hp}/${enemy.maxHp} HP (${dist} tiles)`, x + 12, y, 14, enemy.color, 'left');
      y += 18;
    }
    y += 6;

    // LOG
    y = panelSection(y, 'LOG');
    const lines = state.log.slice(-3);
    for (const line of lines) {
      for (const wrapped of wrapText(line, 44)) {
        text(wrapped, x + 12, y, 13, PALETTE.muted, 'left');
        y += 17;
        if (y > VIEW.height - 80) break;
      }
      if (y > VIEW.height - 80) break;
    }

    // Controls hint at bottom
    text('Arrows/WASD move · . wait · G get · E eat · U herb', x + 12, VIEW.height - 66, 12, PALETTE.dim, 'left');
    text('L lure · H shout · T torch · 1-5 stances · S search', x + 12, VIEW.height - 50, 12, PALETTE.dim, 'left');
    text('B bomb · J journal · M map · Shift+dir sprint · ? help', x + 12, VIEW.height - 34, 12, PALETTE.dim, 'left');
    text(`Original ASCII roguelike by xiaoranbot · for make.fun · Score: ${Math.round(state.score)}`, x + 12, VIEW.height - 16, 12, PALETTE.dim, 'left');
  }

  function drawJournal(state) {
    const width = 900;
    const height = 600;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(5, 6, 13, 0.9)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text('QUEST JOURNAL', VIEW.width / 2, y + 28, 34, PALETTE.title, 'center', true);
    text(`${state.quest.title} · Seed ${state.seedText} · Turn ${state.turn}`, VIEW.width / 2, y + 60, 16, PALETTE.muted, 'center');
    
    let jy = y + 100;
    const colW = 280;
    
    // Regions
    text('REGIONS VISITED', x + 20, jy, 16, PALETTE.gold, 'left', true);
    jy += 24;
    for (let i = 1; i <= 9; i++) {
      const visited = state.regionsVisited.has(i);
      const reg = REGIONS[i - 1];
      text(`${i}. ${reg.name} ${visited ? '✓' : '✗'}`, x + 30, jy, 13, visited ? PALETTE.green : PALETTE.muted, 'left');
      jy += 18;
    }
    jy += 10;
    
    // Gear found
    text('GEAR DISCOVERED', x + 20, jy, 16, PALETTE.gold, 'left', true);
    jy += 24;
    const gearFound = [
      ['Torch', state.hasTorch], ['Rope', state.hasRope], ['Ward Charm', state.hasWard],
      ['Iron Boots', state.hasBoots], ['Hatchet', state.weapon.name === 'Hatchet' || state.weapon.name === 'Mountain Axe'],
      ['Mountain Axe', state.weapon.name === 'Mountain Axe'], ['Padded Coat', state.hasCoat],
      ['Climbing Hook', state.hasHook], ['Oil Lantern', state.hasLantern], ['Warding Amulet', state.hasAmulet],
      ['Climbing Gloves', state.hasGloves], ['Shadow Cloak', state.hasCloak], ['Long Spear', state.weapon.name === 'Long Spear'],
      ['Bandolier', state.hasBandolier], ['Waterskin', state.hasWaterskin], ['Luck Charm', state.hasCharm],
    ];
    for (const [name, found] of gearFound) {
      text(`${name} ${found ? '✓' : '✗'}`, x + 30, jy, 13, found ? PALETTE.green : PALETTE.muted, 'left');
      jy += 18;
    }
    jy += 10;
    
    // Foes slain
    text('FOES SLAIN', x + 320, y + 100, 16, PALETTE.gold, 'left', true);
    let fy = y + 124;
    const foeCounts = {};
    for (const enemy of state.enemies) {} // Would need kill tracking per type
    // Simplified
    text(`Total kills: ${state.kills}`, x + 330, fy, 14, PALETTE.text, 'left');
    fy += 20;
    text(`Regions crossed: ${state.regionsVisited.size}/9`, x + 330, fy, 14, PALETTE.text, 'left');
    fy += 20;
    text(`Secrets found: ${state.secretsFound}`, x + 330, fy, 14, PALETTE.text, 'left');
    fy += 20;
    text(`Traps triggered: ${state.trapsTriggered}`, x + 330, fy, 14, PALETTE.text, 'left');
    fy += 20;
    text(`Lore fragments: ${state.loreCollected}`, x + 330, fy, 14, PALETTE.text, 'left');
    fy += 20;
    text(`Weather seen: ${state.weatherExperienced.size}/5`, x + 330, fy, 14, PALETTE.text, 'left');
    
    // Lore
    text('LORE FRAGMENTS', x + 620, y + 100, 16, PALETTE.gold, 'left', true);
    let ly = y + 124;
    for (const fragment of state.loreFragments.slice(-10)) {
      for (const line of wrapText(fragment, 40)) {
        text(line, x + 630, ly, 12, PALETTE.muted, 'left');
        ly += 16;
        if (ly > y + height - 40) break;
      }
      if (ly > y + height - 40) break;
    }
    
    text('Press J to close', VIEW.width / 2, y + height - 36, 16, PALETTE.gold, 'center');
  }

  function drawMapView(state) {
    const width = 1000;
    const height = 600;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(5, 6, 13, 0.9)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text('EXPLORED MAP', VIEW.width / 2, y + 28, 34, PALETTE.title, 'center', true);
    
    // Draw full explored map
    const mapX = x + 50;
    const mapY = y + 80;
    const cell = 5;
    for (let ry = 0; ry < ROWS; ry++) {
      for (let rx = 0; rx < COLS; rx++) {
        const key = `${rx},${ry}`;
        if (!state.explored.has(key)) continue;
        const tile = state.grid[ry][rx];
        let color = PALETTE.floor;
        if (tile === TILES.wall) color = PALETTE.wall;
        else if (tile === TILES.tree) color = PALETTE.green;
        else if (tile === TILES.water) color = PALETTE.blue;
        else if (tile === TILES.ice) color = '#a8c8e8';
        else if (tile === TILES.chasm) color = '#3a2a4a';
        else if (tile === TILES.ember) color = PALETTE.orange;
        else if (tile === TILES.rubble) color = '#7a6a55';
        else if (tile === TILES.shrine) color = PALETTE.purple;
        else if (tile === TILES.cairn) color = PALETTE.gold;
        else color = PALETTE.floor;
        context.fillStyle = color;
        context.fillRect(mapX + rx * cell, mapY + ry * cell, cell, cell);
      }
    }
    // Player
    context.fillStyle = PALETTE.player;
    context.fillRect(mapX + state.player.x * cell, mapY + state.player.y * cell, cell, cell);
    // Trailhead
    context.fillStyle = PALETTE.gold;
    context.fillRect(mapX + state.cairn.x * cell, mapY + state.cairn.y * cell, cell, cell);
    // Quest target
    const targetRoom = state.pass.rooms[state.targetRegion];
    if (targetRoom) {
      const cx = targetRoom.x + Math.floor(targetRoom.w / 2);
      const cy = targetRoom.y + Math.floor(targetRoom.h / 2);
      context.fillStyle = PALETTE.red;
      context.fillRect(mapX + cx * cell, mapY + cy * cell, cell, cell);
    }
    
    text('Press M to close', VIEW.width / 2, y + height - 36, 16, PALETTE.gold, 'center');
  }

  function drawDifficultySelect(state) {
    const width = 700;
    const height = 450;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(5, 6, 13, 0.92)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text('CHOOSE YOUR TRAIL', VIEW.width / 2, y + 28, 34, PALETTE.title, 'center', true);
    
    let dy = y + 90;
    for (const [key, diff] of Object.entries(DIFFICULTY)) {
      const unlocked = diff.unlock || state.meta.unlocks[key];
      const color = key === 'hard' ? PALETTE.red : key === 'easy' ? PALETTE.green : PALETTE.orange;
      text(`${key.toUpperCase()} — ${diff.name} ${!unlocked ? '(LOCKED)' : ''}`, VIEW.width / 2, dy, 22, unlocked ? color : PALETTE.muted, 'center', true);
      dy += 28;
      text(`HP: ${Math.round(PLAYER_START_HP * diff.hpMult)}  DMG: ${(diff.dmgMult * 100)}%  Food: ${(diff.foodMult * 100)}%  Stamina: ${(diff.staminaMult * 100)}%  Score: ${(diff.scoreMult * 100)}%`, VIEW.width / 2, dy, 14, PALETTE.muted, 'center');
      dy += 22;
      text(`${key === 'easy' ? 'Forgiving. More health, less damage, abundant food.' : key === 'normal' ? 'Balanced. The intended experience.' : 'Brutal. Less health, more damage, scarce resources. True test.'}`, VIEW.width / 2, dy, 14, unlocked ? PALETTE.text : PALETTE.dim, 'center');
      dy += 30;
    }
    
    text('Press 1/2/3 to select · Esc to cancel', VIEW.width / 2, y + height - 36, 16, PALETTE.gold, 'center');
  }

  function drawOverlay(title, lines, prompt, color) {
    const width = 640;
    const height = 120 + lines.length * 30;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(5, 6, 13, 0.82)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, VIEW.width / 2, y + 28, 34, color || PALETTE.title, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], VIEW.width / 2, y + 84 + index * 30, 17, PALETTE.text, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 36, 16, PALETTE.gold, 'center');
  }

  function gearCount(state) {
    let count = 0;
    if (state.hasTorch) count += 1;
    if (state.hasRope) count += 1;
    if (state.hasWard) count += 1;
    if (state.hasBoots) count += 1;
    if (state.hasCoat) count += 1;
    if (state.weapon.name !== 'Rusty Dagger') count += 1;
    if (state.hasHook) count += 1;
    if (state.hasLantern) count += 1;
    if (state.hasAmulet) count += 1;
    if (state.hasGloves) count += 1;
    if (state.hasCloak) count += 1;
    if (state.weapon.name === 'Long Spear') count += 1;
    if (state.hasBandolier) count += 1;
    if (state.hasWaterskin) count += 1;
    if (state.hasCharm) count += 1;
    if (state.hasBomb) count += 1;
    return count;
  }

  function getRank(score) {
    for (let i = RANKS.length - 1; i >= 0; i--) {
      if (score >= RANKS[i].min) return RANKS[i];
    }
    return RANKS[0];
  }

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE || screen === SCREEN_HELP || screen === SCREEN_OVER) {
      drawTopBar(state, screen);
      drawMap(state);
      drawMiniMap(state);
      drawPanel(state);
    } else if (screen === SCREEN_JOURNAL) {
      drawJournal(state);
      return;
    } else if (screen === SCREEN_MAP) {
      drawMapView(state);
      return;
    } else if (screen === SCREEN_DIFFICULTY) {
      drawDifficultySelect(state);
      return;
    }

    if (screen === SCREEN_TITLE) {
      // Title screen shows the game behind it
      drawOverlay('WHEN THE MOUNTAIN CALLS', [
        'An original ASCII roguelike: nine regions, one climber, one quest.',
        `${state.quest.title} — ${state.quest.objective}`,
        'Every turn is a decision: stance, lure, shout, torch, terrain.',
        'Weather, day/night, hunger, stamina, status effects, traps, secrets.',
        'Death ends the run. The pass changes on the way back.',
        `Best score: ${Math.round(state.meta.stats.bestScore)}  Wins: ${state.meta.stats.wins}/${state.meta.stats.runs}`,
      ], 'Press Enter to climb · N for new seed · D difficulty · ? help', PALETTE.title);
    } else if (screen === SCREEN_HELP) {
      drawOverlay('HOW TO CLIMB', [
        'Arrows / WASD — move (bump a foe to strike it)    . — wait',
        'G — pick up    E — eat a ration (+4)    U — herb (+8)',
        'L — drop a lure for wolves    H — shout (scatters wolves, reveals secrets)',
        'T — light torch/lantern    1/2/3/4/5 — Balanced/Guard/Fierce/Reach/Evade stance',
        'S — search adjacent tiles    B — flash bomb    Shift+dir — sprint',
        'J — journal    M — full map    D — difficulty (title only)    ? — this help',
        'Find gear to open each danger. Weather and time change the mountain.',
        'Finish the quest, then carry it home: the pass will have changed.',
      ], 'Press ? or Esc to return to the climb');
    } else if (screen === SCREEN_OVER) {
      const rank = getRank(state.score);
      if (state.won) {
        drawOverlay('THE MOUNTAIN LETS YOU GO', [
          `${state.quest.title} — done.`,
          `Seed ${state.seedText} · ${state.turn} turns · ${state.kills} foes slain`,
          `Regions crossed: ${state.regionsVisited.size}/9 · Gear found: ${gearCount(state)}`,
          `Secrets: ${state.secretsFound} · Lore: ${state.loreCollected} · Traps: ${state.trapsTriggered}`,
          `Final Score: ${Math.round(state.score)}  Rank: ${rank.glyph} ${rank.name}`,
          'You carried the mountain\'s answer home.',
        ], 'Press R for a new mountain · Enter to try this seed again · D for difficulty', PALETTE.green);
      } else {
        drawOverlay('THE MOUNTAIN KEEPS YOU', [
          `You died — ${state.cause || 'the pass was stronger than you'}.`,
          `Seed ${state.seedText} · ${state.turn} turns · ${state.kills} foes slain`,
          `Regions crossed: ${state.regionsVisited.size}/9 · ${state.returning ? 'The quest was done; the way home was not.' : state.quest.title + ' — unfinished.'}`,
          `Score: ${Math.round(state.score)}  Rank: ${rank.glyph} ${rank.name}`,
          'Death ends the run. A new seed waits.',
        ], 'Press R for a new mountain · Enter to try this seed again · D for difficulty', PALETTE.red);
      }
    }
  }

  return { draw };
}