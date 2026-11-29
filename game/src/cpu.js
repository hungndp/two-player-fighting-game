// cpu.js — a simple opponent brain for 1-player mode.
// One job: turn the match state into an input each frame. No drawing, no rules.
import { bodyRect } from './fighters.js';

/** Decide what the CPU does this frame; returns an input shaped like a player's. */
export function cpuInput(match, me, foe, rng) {
  const input = { move: 0, jump: false, dash: false, block: false, attack: null };
  if (match.phase !== 'fight' || me.state === 'ko') return input;

  const dist = Math.abs(foe.x - me.x);
  const dir = foe.x > me.x ? 1 : -1;
  const foeAttacking = ['jab', 'heavy', 'kick', 'special'].includes(foe.state);
  const myBox = bodyRect(me);

  // React: sometimes block an incoming attack, sometimes jump over a special.
  if (foeAttacking && dist < 150 && rng() < 0.35) {
    input.block = true;
    return input;
  }
  if (foe.state === 'special' && dist < 220 && rng() < 0.3) {
    input.jump = true;
    input.move = -dir;
    return input;
  }

  // Approach until in range, then pick a move by distance.
  if (dist > 110) {
    input.move = dir;
    if (dist > 320 && rng() < 0.02) input.dash = true;
    if (rng() < 0.008) input.jump = true;
    return input;
  }
  if (dist > 70) {
    input.move = dir * (rng() < 0.7 ? 1 : 0);
    if (rng() < 0.05) input.attack = 'kick';
    else if (rng() < 0.02) input.attack = 'special';
    return input;
  }
  // In close: mix jabs, heavies and the occasional retreat.
  const roll = rng();
  if (roll < 0.45) input.attack = 'jab';
  else if (roll < 0.6) input.attack = 'heavy';
  else if (roll < 0.72) input.attack = 'kick';
  else if (roll < 0.78) input.attack = 'special';
  else if (roll < 0.88) input.move = -dir;
  else input.block = true;
  return input;
}

/** A tiny deterministic RNG so the CPU plays the same way from one seed. */
export function mulberry32(seed) {
  let t = seed >>> 0;
  return function rng() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
