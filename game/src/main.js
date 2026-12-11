// Boot and the one loop: title, play, help and over. The game is turn-based, so
// the loop only redraws and drains one queued move per animation frame; the
// world advances only when the player acts.
//
// ?seed=N fixes the mountain. ?shot=cover|encounter|return|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { createWorld, step } from './world.js';
import { ACTION_CONFIRM, ACTION_HELP, ACTION_NEW_SEED, createInput } from './input.js';
import { createRenderer, SCREEN_HELP, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
const seed = seedParam !== null && seedParam !== '' ? seedParam : String(Math.floor(Math.random() * 900000) + 100000);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
let world = createWorld(seed);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(window);
  let screen = SCREEN_TITLE;
  announce(`When the Mountain Calls. ${world.quest.title}. Press Enter to climb.`);

  function startGame() {
    screen = SCREEN_PLAY;
    announce(`Climbing. ${world.quest.title}.`);
  }

  function newMountain(newSeed) {
    world = createWorld(newSeed);
    screen = SCREEN_TITLE;
    announce(`A new mountain, seed ${newSeed}. Press Enter to climb.`);
  }

  function frame() {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    if (actions & ACTION_NEW_SEED) {
      newMountain(String(Math.floor(Math.random() * 900000) + 100000));
    } else if (actions & ACTION_HELP) {
      if (screen === SCREEN_HELP) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) screen = SCREEN_HELP;
    } else if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) newMountain(seed);
    }
    if (screen === SCREEN_PLAY) {
      const move = input.takeMove();
      if (move) {
        const before = world.log.length;
        step(world, move);
        if (world.log.length > before) announce(world.log[world.log.length - 1]);
        if (world.dead || world.won) {
          screen = SCREEN_OVER;
          announce(world.won ? 'You made it home. The mountain lets you go.' : `You died — ${world.cause}.`);
        }
      }
    }
    renderer.draw(world, screen, 0);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      // Turn-based: nothing moves while you are away. No pause needed.
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
