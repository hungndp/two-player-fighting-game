// main.js — boot and the one loop: screens, the fixed-step fight, sound hooks.
// ?shot=cover|fight|select|ko stages that scene instead of running the loop,
// paints it and sets window.__shotReady for a screenshot.
//
// Screens: title -> mode -> select -> fight -> matchEnd. Mouse and keyboard
// both work everywhere; P1 uses WASD + F/G/H/J, P2 uses arrows + , . /
import { FIGHTERS, GROUND_Y, STEP } from './config.js';
import { PHASE, createMatch, stepMatch } from './engine.js';
import { cpuInput, mulberry32 } from './cpu.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { SCREEN, createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Date.now() % 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput();
input.attach(canvas);
const audio = createAudio();
const rng = mulberry32(seed);

// The app's state: which screen, the mode, both players' picks, the match.
const state = {
  screen: SCREEN.TITLE,
  mode: 'cpu', // 'cpu' = 1P vs CPU, 'versus' = 2P local
  modeCursor: 0,
  picks: [null, null],
  selectCursor: 0,
  match: null,
  time: 0,
};

// Edge detection: keys pressed since the previous animation frame. Menus read
// these, so one press moves one step and never cascades through two screens.
let prevKeys = new Set();
let edgeKeys = new Set();
function pressed(code) { return edgeKeys.has(code); }

function announce(msg) { status.textContent = msg; }

function startMatch() {
  const defA = FIGHTERS[state.picks[0] ?? 0];
  const defB = state.mode === 'cpu'
    ? FIGHTERS[(state.picks[0] + 1 + Math.floor(Math.random() * 2)) % FIGHTERS.length]
    : FIGHTERS[state.picks[1] ?? 1];
  state.match = createMatch(defA, defB);
  state.screen = SCREEN.FIGHT;
  audio.startMusic();
  announce(`${defA.name} versus ${defB.name}. Round 1.`);
}

/** Menu keys and clicks, handled once per animation frame. */
function updateMenus() {
  const clicked = input.consumeClick();
  const rect = canvas.getBoundingClientRect();
  const mx = (input.mouse.x / rect.width) * 960;
  const my = (input.mouse.y / rect.height) * 540;

  if (state.screen === SCREEN.TITLE) {
    if (clicked || pressed('Enter') || pressed('Space')) {
      audio.unlock(); audio.sfx.select();
      state.screen = SCREEN.MODE;
    }
    return;
  }
  if (state.screen === SCREEN.MODE) {
    if (pressed('ArrowUp') || pressed('KeyW')) state.modeCursor = 0;
    if (pressed('ArrowDown') || pressed('KeyS')) state.modeCursor = 1;
    const pick = (i) => {
      state.mode = i === 0 ? 'cpu' : 'versus';
      state.screen = SCREEN.SELECT;
      state.picks = [0, state.mode === 'versus' ? 1 : null];
      audio.sfx.select();
    };
    if (clicked) {
      if (my >= 210 && my < 310) pick(0);
      else if (my >= 340 && my < 440) pick(1);
    }
    if (pressed('Enter')) pick(state.modeCursor);
    if (pressed('Escape')) state.screen = SCREEN.TITLE;
    return;
  }
  if (state.screen === SCREEN.SELECT) {
    if (pressed('KeyA')) state.picks[0] = (state.picks[0] + FIGHTERS.length - 1) % FIGHTERS.length;
    if (pressed('KeyD')) state.picks[0] = (state.picks[0] + 1) % FIGHTERS.length;
    if (state.mode === 'versus') {
      if (pressed('ArrowLeft')) state.picks[1] = (state.picks[1] + FIGHTERS.length - 1) % FIGHTERS.length;
      if (pressed('ArrowRight')) state.picks[1] = (state.picks[1] + 1) % FIGHTERS.length;
    }
    if (clicked) {
      for (let i = 0; i < FIGHTERS.length; i += 1) {
        const x = 120 + i * 260;
        if (mx >= x && mx < x + 220 && my >= 150 && my < 410) state.picks[0] = i;
      }
      if (my >= 480 && my < 520 && mx >= 380 && mx < 580) startMatch();
    }
    if (pressed('Enter')) {
      const ready = state.mode === 'cpu' ? state.picks[0] !== null : state.picks[0] !== null && state.picks[1] !== null;
      if (ready) startMatch();
    }
    if (pressed('Escape')) state.screen = SCREEN.MODE;
    return;
  }
  if (state.screen === SCREEN.MATCH_END) {
    if (pressed('KeyR') || clicked) { state.screen = SCREEN.TITLE; state.picks = [null, null]; }
    if (pressed('Escape')) state.screen = SCREEN.TITLE;
  }
}

/** One frame of the fight: inputs in, engine step, sounds out. */
function updateFight() {
  const match = state.match;
  if (!match) return;
  const p1 = input.p1;
  const p2 = state.mode === 'cpu' ? cpuInput(match, match.b, match.a, rng) : input.p2;
  stepMatch(match, { a: p1, b: p2 });
  for (const e of match.events) {
    if (e === 'hit') audio.sfx.hit();
    else if (e === 'block') audio.sfx.block();
    else if (e === 'jump') audio.sfx.jump();
    else if (e === 'ko') audio.sfx.ko();
    else if (e === 'bell') audio.sfx.bell();
  }
  // A heavy or special landing gets the heavier thud layered under the hit.
  if (match.events.includes('hit') && (match.a.state === 'heavy' || match.a.state === 'special' || match.b.state === 'heavy' || match.b.state === 'special')) {
    audio.sfx.heavy();
  }
  if (match.phase === PHASE.MATCH_END && state.screen !== SCREEN.MATCH_END) {
    state.screen = SCREEN.MATCH_END;
    announce(`${match.winner ? match.winner.def.name : 'Nobody'} wins the match.`);
  }
  if (pressed('KeyM')) audio.toggleMute();
  if (pressed('KeyR') && match.phase === PHASE.MATCH_END) { state.screen = SCREEN.TITLE; state.picks = [null, null]; }
  if (pressed('Escape')) state.screen = SCREEN.TITLE;
}

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  edgeKeys = new Set([...input.keys].filter((k) => !prevKeys.has(k)));
  if (state.screen === SCREEN.FIGHT) {
    // The fight advances in fixed 1/60 s steps; menus update once per frame.
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      state.time += 1;
      updateFight();
      acc -= STEP;
      steps += 1;
    }
  } else {
    state.time += 1;
    updateMenus();
  }
  renderer.draw(state.screen, state, state.time);
  prevKeys = new Set(input.keys);
  requestAnimationFrame(frame);
}

if (shot) {
  // Screenshot mode: stage the scene, paint it, signal readiness.
  const staged = stageShot(shot, seed);
  state.screen = staged.screen;
  Object.assign(state, staged.state);
  const opts = {};
  if (shot === 'cover' && staged.state.match) {
    // Cover re-capture: 2x zoom on the world layer, centred on the fight
    // action, so the fighters dominate the frame. HUD stays unscaled.
    // Screenshot-only — the live loop never passes opts.
    const m = staged.state.match;
    opts.zoom = { scale: 2, cx: (m.a.x + m.b.x) / 2, cy: GROUND_Y - 62 };
  }
  renderer.draw(state.screen, state, 60, opts);
  renderer.draw(state.screen, state, 61, opts);
  window.__shotReady = true;
} else {
  announce('Ember Clash. Press Enter to play.');
  // Debug hook for play-testing: live screen, mode, picks and match state.
  window.__ember = state;
  requestAnimationFrame(frame);
}
