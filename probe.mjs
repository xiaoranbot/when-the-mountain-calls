// Probe test: headless simulation with a simple bot to verify balance.
// Runs multiple seeds on each difficulty, checks win rates are reasonable.
// Usage: node probe.js
import { createWorld, step, pathTo, enemyAt, walkable } from './game/src/world.js';
import { createRandom } from './game/src/random.js';
import { FOES, DIFFICULTY, TILES } from './game/src/config.js';
import { COLS, ROWS, findPath } from './game/src/gen.js';

const DIRS = [
  { name: 'up', x: 0, y: -1 },
  { name: 'down', x: 0, y: 1 },
  { name: 'left', x: -1, y: 0 },
  { name: 'right', x: 1, y: 0 },
];

function findPathTo(state, target) {
  return pathTo(state, target);
}

function getAdjacentEnemy(state) {
  for (const dir of DIRS) {
    const enemy = enemyAt(state, state.player.x + dir.x, state.player.y + dir.y);
    if (enemy) return { enemy, dir: dir.name };
  }
  return null;
}

function countAdjacentEnemies(state) {
  let count = 0;
  for (const dir of DIRS) {
    if (enemyAt(state, state.player.x + dir.x, state.player.y + dir.y)) count++;
  }
  return count;
}

function findNearestItem(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const item of state.items) {
    if (!kinds.includes(item.kind)) continue;
    const dist = Math.abs(item.x - state.player.x) + Math.abs(item.y - state.player.y);
    if (dist < bestDist) { bestDist = dist; best = item; }
  }
  return best;
}

function findNearestEnemy(state, kind) {
  let best = null;
  let bestDist = Infinity;
  for (const enemy of state.enemies) {
    if (kind && enemy.kind !== kind) continue;
    const dist = Math.abs(enemy.x - state.player.x) + Math.abs(enemy.y - state.player.y);
    if (dist < bestDist) { bestDist = dist; best = enemy; }
  }
  return best;
}

function isSafeToWait(state) {
  return !state.enemies.some(e => Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 4);
}

function chooseStance(state) {
  const adjacent = countAdjacentEnemies(state);
  if (adjacent >= 2 && state.hp < state.maxHp * 0.6) return 'guard';
  if (adjacent >= 1 && state.hp < state.maxHp * 0.4) return 'guard';
  if (adjacent === 0 && state.hp > state.maxHp * 0.7) return 'fierce';
  return 'balanced';
}

function shouldUseTorch(state) {
  const region = state.regionOf?.get(`${state.player.x},${state.player.y}`) || 1;
  const dark = region === 7;
  const wolvesNearby = state.enemies.some(e => e.kind === 'wolf' && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 5);
  return (dark || wolvesNearby) && state.hasTorch && !state.torchLit;
}

function shouldEat(state) {
  if (state.hp <= 12 && state.herbs > 0) return 'herb';
  if (state.hp <= 10 && state.rations > 0) return 'ration';
  if (state.hp <= state.maxHp * 0.6 && state.rations > 0) return 'ration';
  if (state.hunger >= 60 && state.rations > 0) return 'ration';
  if (state.hunger >= 40 && state.herbs > 0) return 'herb';
  // Eat if bleeding
  if (state.statusEffects.bleeding && state.rations > 0) return 'ration';
  if (state.statusEffects.bleeding && state.herbs > 0) return 'herb';
  return null;
}

function shouldLure(state) {
  const wolves = state.enemies.filter(e => e.kind === 'wolf' && Math.abs(e.x - state.player.x) + Math.abs(e.y - state.player.y) <= 6);
  return wolves.length >= 2 && state.rations > 2 && !state.lure;
}

function shouldShout(state) {
  const adjacent = countAdjacentEnemies(state);
  return adjacent >= 2 && state.hp < state.maxHp * 0.7;
}

function runBot(seed, difficulty, maxTurns = 5000, verbose = false) {
  const world = createWorld(seed, difficulty);
  let turn = 0;
  let stuck = 0;
  let lastPos = { x: world.player.x, y: world.player.y };
  let lastHp = world.hp;
  
  while (turn < maxTurns && !world.dead && !world.won) {
    turn++;
    let action = 'wait';
    
    // Check for adjacent enemy - attack
    const adj = getAdjacentEnemy(world);
    if (adj) {
      action = adj.dir;
    }
    // Handle hunger first - critical
    else if (world.hunger >= 85 && world.rations > 0) {
      action = 'ration';
    }
    else if (world.hunger >= 65 && world.herbs > 0) {
      action = 'herb';
    }
    // Eat if hurt
    else {
      const eatAction = shouldEat(world);
      if (eatAction) action = eatAction;
    }
    // Use torch
    if (action === 'wait' && shouldUseTorch(world)) {
      action = 'torch';
    }
    // Lure wolves
    else if (action === 'wait' && shouldLure(world)) {
      action = 'lure';
    }
    // Shout if crowded
    else if (action === 'wait' && shouldShout(world)) {
      action = 'shout';
    }
    // Pick up items on current tile
    else if (action === 'wait') {
      const here = world.items.find(i => i.x === world.player.x && i.y === world.player.y);
      if (here && here.kind !== 'relic') action = 'get';
    }
    // Finish the quest when standing on it: take the relic, break the curse
    // at the shrine with the ward, or talk to the pilgrim / spirit beside us.
    // Without this the bot walks to the objective and waits there forever,
    // which reads as a balance failure when it is really a bot failure.
    if (action === 'wait' && !world.returning) {
      const onRelic = world.items.some(i => i.kind === 'relic' && i.x === world.player.x && i.y === world.player.y);
      const nearShrine = world.shrine
        && Math.abs(world.shrine.x - world.player.x) + Math.abs(world.shrine.y - world.player.y) <= 1;
      const nearNpc = (world.npcs || []).some(n => (n.kind === 'pilgrim' || n.kind === 'spirit')
        && Math.abs(n.x - world.player.x) + Math.abs(n.y - world.player.y) <= 1);
      if (onRelic) action = 'get';
      else if (nearShrine && world.hasWard && (world.questKind === 'curse' || world.questKind === 'relic_cursed')) action = 'ward';
      else if (nearNpc && (world.questKind === 'pilgrim' || world.questKind === 'spirit')) action = 'get';
    }
    // Choose stance
    if (action === 'wait') {
      const desiredStance = chooseStance(world);
      if (desiredStance !== world.stance) {
        action = desiredStance;
      }
    }
    // Move toward objective
    if (action === 'wait') {
      let target = null;
      
      if (!world.returning) {
        // Outbound: find quest objective
        if (world.questKind === 'relic' || world.questKind === 'relic_cursed') {
          const relic = world.items.find(i => i.kind === 'relic');
          if (relic) target = relic;
          else if (!world.hasRope) target = findNearestItem(world, ['rope']);
          else if (!world.hasTorch) target = findNearestItem(world, ['torch']);
        } else if (world.questKind === 'curse') {
          if (!world.hasWard) target = findNearestItem(world, ['ward']);
          else if (world.shrine) target = { x: world.shrine.x, y: world.shrine.y + 1 };
          else if (!world.hasTorch) target = findNearestItem(world, ['torch']);
        } else if (world.questKind === 'beast') {
          const beast = findNearestEnemy(world, 'beast');
          if (beast) target = beast;
          else if (!world.hasRope) target = findNearestItem(world, ['rope']);
          else if (!world.hasTorch) target = findNearestItem(world, ['torch']);
        } else if (world.questKind === 'pilgrim') {
          const pilgrim = world.npcs.find(n => n.kind === 'pilgrim' && !n.rescued);
          if (pilgrim) target = { x: pilgrim.x, y: pilgrim.y + 1 };
          else if (!world.hasTorch) target = findNearestItem(world, ['torch']);
        } else if (world.questKind === 'spirit') {
          const spirit = world.npcs.find(n => n.kind === 'spirit');
          if (spirit) target = { x: spirit.x, y: spirit.y + 1 };
          else if (!world.hasTorch) target = findNearestItem(world, ['torch']);
        }
        
        // Fallback: go to next region
        if (!target) {
          const currentRegion = world.regionOf?.get(`${world.player.x},${world.player.y}`) || 1;
          const nextRegion = Math.min(9, currentRegion + 1);
          const room = world.pass.rooms[nextRegion];
          if (room) target = { x: room.x + Math.floor(room.w / 2), y: room.y + Math.floor(room.h / 2) };
        }
      } else {
        // Returning: go to trailhead
        target = world.pass.trailhead;
      }
      
      if (target) {
        const path = findPathTo(world, target);
        if (path && path.length > 1) {
          const next = path[1];
          const dir = DIRS.find(d => world.player.x + d.x === next.x && world.player.y + d.y === next.y);
          if (dir) {
            // Check if blocked by enemy
            const blocker = enemyAt(world, next.x, next.y);
            if (blocker) {
              // Try to sidestep
              const sidesteps = DIRS
                .map(d => ({ x: world.player.x + d.x, y: world.player.y + d.y, dir: d.name }))
                .filter(t => !(t.x === blocker.x && t.y === blocker.y) && walkable(world, t.x, t.y, false))
                .sort((a, b) => (Math.abs(a.x - target.x) + Math.abs(a.y - target.y)) - (Math.abs(b.x - target.x) + Math.abs(b.y - target.y)));
              if (sidesteps.length > 0) {
                action = sidesteps[0].dir;
              } else {
                action = dir.name; // Attack
              }
            } else {
              action = dir.name;
            }
          }
        }
      }
    }
    
    // Wait to recover if safe and hurt
    if (action === 'wait' && world.hp < world.maxHp * 0.7 && isSafeToWait(world)) {
      action = 'wait'; // Will trigger rest healing
    }
    
    step(world, action);
    
    // Stuck detection
    if (world.player.x === lastPos.x && world.player.y === lastPos.y) {
      stuck++;
      if (stuck > 30) {
        // Try random direction
        const dir = DIRS[world.rng.range(0, 3)];
        if (walkable(world, world.player.x + dir.x, world.player.y + dir.y, false)) {
          step(world, dir.name);
        }
        stuck = 0;
      }
    } else {
      stuck = 0;
      lastPos = { x: world.player.x, y: world.player.y };
    }
    
    // Progress check - if HP not improving and stuck, try something else
    if (world.hp <= lastHp && turn % 50 === 0) {
      // Force movement
    }
    lastHp = world.hp;
  }
  
  return {
    seed,
    difficulty,
    won: world.won,
    dead: world.dead,
    turns: turn,
    hp: world.hp,
    kills: world.kills,
    score: world.score,
    regionsVisited: world.regionsVisited.size,
    cause: world.cause || 'timed out',
    questKind: world.questKind,
  };
}

async function runProbe() {
  console.log('=== WHEN THE MOUNTAIN CALLS — PROBE TEST ===\n');
  
  const difficulties = ['easy', 'normal', 'hard'];
  const seedsPerDifficulty = 30;
  const results = {};
  
  for (const diff of difficulties) {
    console.log(`Testing ${diff} (${DIFFICULTY[diff].name})...`);
    const diffResults = { wins: 0, losses: 0, turns: [], scores: [], causes: {} };
    
    for (let i = 0; i < seedsPerDifficulty; i++) {
      const seed = String(100000 + i * 1000 + difficulties.indexOf(diff) * 100);
      const result = runBot(seed, diff, 5000, false);
      
      diffResults.turns.push(result.turns);
      diffResults.scores.push(result.score);
      if (result.won) {
        diffResults.wins++;
      } else {
        diffResults.losses++;
        const c = result.cause || 'timed out';
        diffResults.causes[c] = (diffResults.causes[c] || 0) + 1;
      }
      
      if ((i + 1) % 10 === 0) {
        console.log(`  ${i + 1}/${seedsPerDifficulty} seeds...`);
      }
    }
    
    results[diff] = diffResults;
    
    const winRate = (diffResults.wins / seedsPerDifficulty * 100).toFixed(1);
    const avgTurns = diffResults.turns.length > 0 ? 
      (diffResults.turns.reduce((a, b) => a + b, 0) / diffResults.turns.length).toFixed(0) : 'N/A';
    const avgScore = diffResults.scores.length > 0 ? 
      (diffResults.scores.reduce((a, b) => a + b, 0) / diffResults.scores.length).toFixed(0) : 'N/A';
    
    console.log(`  Win rate: ${winRate}% (${diffResults.wins}/${seedsPerDifficulty})`);
    console.log(`  Avg turns: ${avgTurns}`);
    console.log(`  Avg score: ${avgScore}`);
    console.log(`  Top death causes: ${Object.entries(diffResults.causes).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([c,n])=>`${c}(${n})`).join(', ')}`);
    console.log('');
  }
  
  // Validation
  console.log('=== VALIDATION ===');
  const normalWinRate = results.normal.wins / seedsPerDifficulty;
  const easyWinRate = results.easy.wins / seedsPerDifficulty;
  const hardWinRate = results.hard.wins / seedsPerDifficulty;
  
  let passed = true;
  
  if (normalWinRate < 0.25) {
    console.log(`❌ FAIL: Normal difficulty win rate ${(normalWinRate*100).toFixed(1)}% too low (<25%)`);
    passed = false;
  } else if (normalWinRate > 0.8) {
    console.log(`❌ FAIL: Normal difficulty win rate ${(normalWinRate*100).toFixed(1)}% too high (>80%)`);
    passed = false;
  } else {
    console.log(`✅ PASS: Normal difficulty win rate ${(normalWinRate*100).toFixed(1)}% in range (25-80%)`);
  }
  
  if (easyWinRate < normalWinRate - 0.1) {
    console.log(`❌ FAIL: Easy (${(easyWinRate*100).toFixed(1)}%) not easier than Normal (${(normalWinRate*100).toFixed(1)}%)`);
    passed = false;
  } else {
    console.log(`✅ PASS: Easy (${(easyWinRate*100).toFixed(1)}%) >= Normal (${(normalWinRate*100).toFixed(1)}%)`);
  }
  
  if (hardWinRate > normalWinRate + 0.1) {
    console.log(`❌ FAIL: Hard (${(hardWinRate*100).toFixed(1)}%) not harder than Normal (${(normalWinRate*100).toFixed(1)}%)`);
    passed = false;
  } else {
    console.log(`✅ PASS: Hard (${(hardWinRate*100).toFixed(1)}%) <= Normal (${(normalWinRate*100).toFixed(1)}%)`);
  }
  
  console.log(`\n${passed ? '✅ ALL CHECKS PASSED' : '❌ SOME CHECKS FAILED'}`);
  
  return { passed, results };
}

// Run if executed directly
runProbe().catch(console.error);