// Map generation: a seeded mountain pass of nine connected regions. The grid is
// 54 x 40; the regions sit in a 3x3 zone grid and the chain snakes through them,
// so region n always borders region n+1. Corridors join the rooms; a chasm cuts
// Wind Gap, a dark hollow needs a torch, and a shortcut links regions 3 and 7.
import { REGIONS, TILES } from './config.js';

export const COLS = 54;
export const ROWS = 40;
const ZONE_W = 17;
const ZONE_H = 12;

// Zone (zx, zy) -> chain order, snaking left-to-right, then right-to-left.
export function zoneOrder(zx, zy) {
  return zy % 2 === 0 ? zy * 3 + zx + 1 : zy * 3 + (2 - zx) + 1;
}

export function zoneOfOrder(order) {
  const index = order - 1;
  const zy = Math.floor(index / 3);
  const zx = zy % 2 === 0 ? index % 3 : 2 - (index % 3);
  return { zx, zy };
}

function zoneOrigin(order) {
  const { zx, zy } = zoneOfOrder(order);
  return { x: 1 + zx * (ZONE_W + 1), y: 1 + zy * (ZONE_H + 1) };
}

function inBounds(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

function key(x, y) {
  return `${x},${y}`;
}

// Carve a 1-wide corridor between two points, first along x then along y.
function carveCorridor(grid, ax, ay, bx, by, floor) {
  let x = ax;
  let y = ay;
  const stepX = bx > ax ? 1 : -1;
  while (x !== bx) {
    if (inBounds(x, y) && grid[y][x] === TILES.wall) grid[y][x] = floor;
    x += stepX;
  }
  const stepY = by > ay ? 1 : -1;
  while (y !== by) {
    if (inBounds(x, y) && grid[y][x] === TILES.wall) grid[y][x] = floor;
    y += stepY;
  }
  if (inBounds(bx, by) && grid[by][bx] === TILES.wall) grid[by][bx] = floor;
}

// Scatter theme terrain inside a room: trees, water, ice, embers, scree.
function scatterTheme(grid, room, theme, rng) {
  const count = theme === 'pine' ? 7 : theme === 'ember' ? 6 : theme === 'ice' ? 6 : 3;
  for (let n = 0; n < count; n += 1) {
    const x = rng.range(room.x + 1, room.x + room.w - 2);
    const y = rng.range(room.y + 1, room.y + room.h - 2);
    if (grid[y][x] !== TILES.floor) continue;
    if (theme === 'pine') grid[y][x] = TILES.tree;
    else if (theme === 'ember') grid[y][x] = TILES.ember;
    else if (theme === 'ice') grid[y][x] = TILES.ice;
    else if (theme === 'scree') grid[y][x] = TILES.ice;
    else if (theme === 'den') grid[y][x] = TILES.water;
    else if (theme === 'stair') grid[y][x] = TILES.water;
  }
}

/**
 * Build the pass for `seed`. Returns { grid, rooms, corridors, regionOf, start,
 * trailhead, chasm, darkRegion, shortcut } where regionOf maps "x,y" to a region
 * number (1..9) or 0 for rock between regions.
 */
export function generatePass(rng) {
  const grid = [];
  for (let y = 0; y < ROWS; y += 1) grid.push(new Array(COLS).fill(TILES.wall));
  const regionOf = new Map();
  const rooms = {};
  const corridors = [];

  for (let order = 1; order <= 9; order += 1) {
    const origin = zoneOrigin(order);
    const room = {
      x: origin.x + rng.range(0, 2),
      y: origin.y + rng.range(0, 1),
      w: rng.range(12, 15),
      h: rng.range(8, 10),
    };
    if (room.x + room.w > origin.x + ZONE_W) room.w = origin.x + ZONE_W - room.x;
    if (room.y + room.h > origin.y + ZONE_H) room.h = origin.y + ZONE_H - room.y;
    rooms[order] = room;
    for (let y = room.y; y < room.y + room.h; y += 1) {
      for (let x = room.x; x < room.x + room.w; x += 1) {
        grid[y][x] = TILES.floor;
        regionOf.set(key(x, y), order);
      }
    }
    scatterTheme(grid, room, REGIONS[order - 1].theme, rng);
  }

  // Corridors: the chain 1-2-...-9, plus a shortcut between regions 3 and 7.
  const centers = {};
  for (let order = 1; order <= 9; order += 1) {
    const room = rooms[order];
    centers[order] = {
      x: room.x + Math.floor(room.w / 2),
      y: room.y + Math.floor(room.h / 2),
    };
  }
  function link(a, b) {
    carveCorridor(grid, centers[a].x, centers[a].y, centers[b].x, centers[b].y, TILES.floor);
    corridors.push([centers[a], centers[b]]);
    // Corridor tiles belong to the region they leave, for the region display.
    const midX = Math.floor((centers[a].x + centers[b].x) / 2);
    const midY = Math.floor((centers[a].y + centers[b].y) / 2);
    regionOf.set(key(midX, midY), a);
  }
  for (let order = 1; order < 9; order += 1) link(order, order + 1);
  link(3, 7);

  // Wind Gap (region 6) is cut by a chasm: a band of '=' across its room, with one
  // crossing tile that only a rope opens. The band splits the room; the corridor
  // in and out stays on the near side so the far side is a real detour.
  const gap = rooms[6];
  const chasmY = gap.y + Math.floor(gap.h / 2);
  const chasm = [];
  for (let x = gap.x + 1; x < gap.x + gap.w - 1; x += 1) {
    if (grid[chasmY][x] === TILES.floor) {
      grid[chasmY][x] = TILES.chasm;
      chasm.push({ x, y: chasmY });
    }
  }
  const crossing = chasm[Math.floor(chasm.length / 2)];

  // The trailhead: where the climb starts, in region 1, and where a finished run ends.
  const startRoom = rooms[1];
  const start = { x: startRoom.x + 1, y: startRoom.y + Math.floor(startRoom.h / 2) };

  return {
    grid, rooms, corridors, regionOf, start, trailhead: { ...start },
    chasm, crossing, darkRegion: 7, shortcut: [centers[3], centers[7]],
  };
}

// Breadth-first path over walkable tiles (used by the screenshot autopilot and
// by the return-journey shortcut carving). `passable(x, y)` decides each tile.
export function findPath(grid, from, to, passable) {
  const prev = new Map();
  const seen = new Set([key(from.x, from.y)]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === to.x && current.y === to.y) {
      const path = [];
      let node = current;
      while (node) {
        path.unshift(node);
        node = prev.get(key(node.x, node.y));
      }
      return path;
    }
    const neighbours = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ];
    for (const next of neighbours) {
      if (!inBounds(next.x, next.y)) continue;
      if (seen.has(key(next.x, next.y))) continue;
      if (!passable(next.x, next.y)) continue;
      seen.add(key(next.x, next.y));
      prev.set(key(next.x, next.y), current);
      queue.push(next);
    }
  }
  return null;
}
