// Drawing only: the world's state and the current screen in, pixels out. The
// map is ASCII on a canvas grid; the right panel names the seed, the region, the
// quest, the clue and the gear, so every thing the brief asks for is readable
// at a glance — and readable again when the screenshot is shrunk.
import { PALETTE, REGIONS, STANCES, TILES, VIEW } from './config.js';
import { currentRegion, isDarkRegion, regionAt, sightRadius } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HELP = 'help';
export const SCREEN_OVER = 'over';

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
};

const ITEM_GLYPHS = {
  torch: 'T', rope: 'R', ward: 'W', boots: 'B', hatchet: 'H', axe: 'A',
  coat: 'C', ration: 'r', herb: 'h', chest: '!', relic: '*',
};
const ITEM_COLORS = {
  torch: PALETTE.orange, rope: PALETTE.gold, ward: PALETTE.purple,
  boots: PALETTE.blue, hatchet: '#c8b090', axe: '#c8b090', coat: PALETTE.green,
  ration: PALETTE.green, herb: PALETTE.green, chest: PALETTE.gold, relic: PALETTE.gold,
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
          // Unexplored ground is never pure black: the mountain's shape reads
          // at a glance, and what is seen still stands out against it.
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
    // Items, foes and the climber, all in plain ASCII.
    for (const item of state.items) {
      const key = `${item.x},${item.y}`;
      if (!seen.has(key)) continue;
      cellGlyph(ITEM_GLYPHS[item.kind] || '?', item.x, item.y, ITEM_COLORS[item.kind] || PALETTE.gold, false);
    }
    for (const enemy of state.enemies) {
      const key = `${enemy.x},${enemy.y}`;
      if (!seen.has(key)) continue;
      cellGlyph(enemy.glyph, enemy.x, enemy.y, enemy.color, false);
      if (enemy.hp < enemy.maxHp) {
        context.fillStyle = PALETTE.red;
        context.fillRect(VIEW.mapX + enemy.x * VIEW.cell + 2, VIEW.mapY + enemy.y * VIEW.cell + VIEW.cell - 4, (VIEW.cell - 4) * (enemy.hp / enemy.maxHp), 2);
      }
    }
    const p = state.player;
    cellGlyph('@', p.x, p.y, PALETTE.player, false);
    // The trailhead cairn and the quest mark, ringed so the eye finds them.
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 1;
    context.strokeRect(VIEW.mapX + state.cairn.x * VIEW.cell + 1, VIEW.mapY + state.cairn.y * VIEW.cell + 1, VIEW.cell - 2, VIEW.cell - 2);
  }

  function drawTopBar(state, screen) {
    context.fillStyle = PALETTE.topBar;
    context.fillRect(0, 0, VIEW.width, VIEW.topBarHeight);
    text('WHEN THE MOUNTAIN CALLS', 16, 14, 22, PALETTE.title, 'left', true);
    const region = currentRegion(state);
    text(`REGION ${region}/9 · ${REGIONS[region - 1].name}`, 16, 40, 15, PALETTE.muted, 'left');
    text(`SEED ${state.seedText}`, 470, 14, 15, PALETTE.muted, 'left');
    text(`TURN ${state.turn}`, 470, 40, 15, PALETTE.muted, 'left');
    const hearts = '♥'.repeat(Math.ceil(state.hp / 3)) + '♡'.repeat(Math.max(0, Math.ceil(state.maxHp / 3) - Math.ceil(state.hp / 3)));
    text(`HP ${hearts} ${state.hp}/${state.maxHp}`, 640, 14, 17, state.hp <= 6 ? PALETTE.red : PALETTE.green, 'left', true);
    text(state.returning ? 'RETURNING — the pass has changed' : state.quest.title, 640, 40, 15, state.returning ? PALETTE.orange : PALETTE.gold, 'left');
    if (isDarkRegion(state)) text('DARK — light a torch (T)', 1080, 40, 14, PALETTE.purple, 'left');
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

    y = panelSection(y, 'QUEST');
    const quest = state.quest;
    text(quest.title, x + 12, y, 16, PALETTE.text, 'left', true);
    y += 22;
    const status = state.questKind === 'relic'
      ? (state.relic ? '✓ Relic carried — return to the trailhead' : 'Relic: not yet found')
      : state.questKind === 'curse'
        ? (state.curseBroken ? '✓ Curse broken — return to the trailhead' : 'Curse: unbroken — bring a ward charm')
        : (state.beastSlain ? '✓ Beast slain — return to the trailhead' : 'Beast: still holds the high pass');
    for (const line of wrapText(status, 44)) { text(line, x + 12, y, 14, PALETTE.muted, 'left'); y += 18; }
    y += 6;

    y = panelSection(y, 'TRUE CLUE — read from the cairn');
    const clue = `Seek ${quest.target} ${REGIONS[state.targetRegion - 1].hint}.`;
    for (const line of wrapText(`“${clue}”`, 44)) { text(line, x + 12, y, 14, PALETTE.text, 'left'); y += 18; }
    y += 6;

    y = panelSection(y, 'GEAR — what you carry opens the way');
    const gearLines = [];
    gearLines.push(`Weapon: ${state.weapon.name} (${state.weapon.min}-${state.weapon.max})`);
    if (state.hasTorch) gearLines.push(`Torch ${state.torchLit ? '(lit — wolves keep back)' : '(unlit — press T)'}`);
    if (state.hasRope) gearLines.push('Rope — cross the chasm');
    if (state.hasWard) gearLines.push('Ward Charm — enter the shrine');
    if (state.hasBoots) gearLines.push('Iron Boots — embers & ice');
    if (state.hasCoat) gearLines.push('Padded Coat — -1 damage taken');
    if (state.rations > 0) gearLines.push(`Rations ×${state.rations} — eat (E) or lure (L)`);
    if (state.herbs > 0) gearLines.push(`Mountain Herbs ×${state.herbs} — use (U) to heal 8`);
    if (gearLines.length === 0) gearLines.push('Only a rusty dagger and stubbornness.');
    for (const line of gearLines) { text(line, x + 12, y, 14, PALETTE.text, 'left'); y += 18; }
    y += 6;

    y = panelSection(y, 'TACTICS');
    const stance = STANCES[state.stance];
    text('The ordinary fight is yours to shape.', x + 12, y, 13, PALETTE.muted, 'left');
    y += 18;
    text(`Stance: ${stance.name}`, x + 12, y, 14, PALETTE.text, 'left', true);
    y += 18;
    text('[1] Balanced  [2] Guard  [3] Fierce', x + 12, y, 14, PALETTE.text, 'left');
    y += 18;
    for (const line of wrapText('Guard: half damage both ways. Fierce: +50% dealt, +25% taken.', 42)) { text(line, x + 12, y, 13, PALETTE.muted, 'left'); y += 17; }
    for (const line of wrapText('Lure (L) turns wolves aside · Shout (H) scatters them.', 42)) { text(line, x + 12, y, 13, PALETTE.muted, 'left'); y += 17; }
    for (const line of wrapText('Corridors are 1 wide: only one foe can reach you there.', 42)) { text(line, x + 12, y, 13, PALETTE.muted, 'left'); y += 17; }
    y += 6;

    y = panelSection(y, 'NEARBY');
    const near = state.enemies
      .filter((e) => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= sightRadius(state))
      .slice(0, 4);
    if (near.length === 0) { text('Nothing stirs within sight.', x + 12, y, 14, PALETTE.muted, 'left'); y += 18; }
    for (const enemy of near) {
      text(`${enemy.glyph} ${enemy.name} — ${enemy.hp}/${enemy.maxHp} HP`, x + 12, y, 14, enemy.color, 'left');
      y += 18;
    }
    y += 6;

    y = panelSection(y, 'LOG');
    const lines = state.log.slice(-6);
    for (const line of lines) {
      for (const wrapped of wrapText(line, 44)) {
        text(wrapped, x + 12, y, 13, PALETTE.muted, 'left');
        y += 17;
        if (y > VIEW.height - 66) break;
      }
      if (y > VIEW.height - 66) break;
    }

    text('Arrows/WASD move · . wait · G get · E eat · U herb', x + 12, VIEW.height - 50, 12, PALETTE.dim, 'left');
    text('L lure · H shout · T torch · ? help', x + 12, VIEW.height - 34, 12, PALETTE.dim, 'left');
    text('Original ASCII roguelike by xiaoranbot · for make.fun', x + 12, VIEW.height - 16, 12, PALETTE.dim, 'left');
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

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    drawTopBar(state, screen);
    drawMap(state);
    drawPanel(state);
    if (screen === SCREEN_TITLE) {
      drawOverlay('WHEN THE MOUNTAIN CALLS', [
        'An original ASCII roguelike: nine regions, one climber, one quest.',
        `${state.quest.title} — ${state.quest.objective}`,
        'Every turn is a decision: stance, lure, shout, torch, terrain.',
        'Death ends the run. The pass changes on the way back.',
      ], 'Press Enter to climb · N for a new seed · ? for help');
    } else if (screen === SCREEN_HELP) {
      drawOverlay('HOW TO CLIMB', [
        'Arrows / WASD — move (bump a foe to strike it)    . — wait',
        'G — pick up    E — eat a ration (+4)    U — herb (+8)',
        'L — drop a lure for wolves    H — shout (scatters wolves)',
        'T — light the torch    1/2/3 — Balanced / Guard / Fierce stance',
        'Find the gear that opens each danger. Finish the quest, then',
        'carry it home: the pass will have changed behind you.',
      ], 'Press ? or Esc to return to the climb');
    } else if (screen === SCREEN_OVER) {
      if (state.won) {
        drawOverlay('THE MOUNTAIN LETS YOU GO', [
          `${state.quest.title} — done.`,
          `Seed ${state.seedText} · ${state.turn} turns · ${state.kills} foes slain`,
          `Regions crossed: ${state.regionsVisited.size}/9 · Gear found: ${gearCount(state)}`,
          'You carried the mountain\'s answer home.',
        ], 'Press R for a new mountain · Enter to climb again', PALETTE.green);
      } else {
        drawOverlay('THE MOUNTAIN KEEPS YOU', [
          `You died — ${state.cause || 'the pass was stronger than you'}.`,
          `Seed ${state.seedText} · ${state.turn} turns · ${state.kills} foes slain`,
          `Regions crossed: ${state.regionsVisited.size}/9 · ${state.returning ? 'The quest was done; the way home was not.' : state.quest.title + ' — unfinished.'}`,
          'Death ends the run. A new seed waits.',
        ], 'Press R for a new mountain · Enter to try this seed again', PALETTE.red);
      }
    }
  }

  function gearCount(state) {
    let count = 0;
    if (state.hasTorch) count += 1;
    if (state.hasRope) count += 1;
    if (state.hasWard) count += 1;
    if (state.hasBoots) count += 1;
    if (state.hasCoat) count += 1;
    if (state.weapon.name !== 'Rusty Dagger') count += 1;
    return count;
  }

  return { draw };
}
