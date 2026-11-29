// shots.js — the four screenshot scenes, staged from the real match rules.
// One job: put the game into a photogenic state. Every shot is a real render
// of the game's own code, not a mock-up: the cover and fight shots run the
// engine with scripted inputs and stop two frames after a hit actually lands,
// so the sparks and hit-stop are fresh in the frame.
import { FIGHTERS } from './config.js';
import { PHASE, createMatch, stepMatch } from './engine.js';
import { STATE } from './fighters.js';
import { SCREEN } from './render.js';

const idleInput = () => ({ move: 0, jump: false, dash: false, block: false, attack: null });

/**
 * Walk both fighters together, throw `attackKey` with P1 (or P2), and stop two
 * frames after the hit lands. Falls back to a point-blank staged hit so the
 * shot never comes out empty.
 */
function stageHit(match, attackKey, attackerIsA) {
  const attacker = attackerIsA ? match.a : match.b;
  const defender = attackerIsA ? match.b : match.a;
  const hpBefore = defender.hp;
  let attacked = false;
  let landedAt = -1;
  for (let i = 0; i < 600; i += 1) {
    let aIn = idleInput();
    let bIn = idleInput();
    if (match.phase === PHASE.INTRO) {
      // Intro runs 90 frames; nobody moves yet.
    } else if (!attacked) {
      const dist = Math.abs(match.a.x - match.b.x);
      if (dist > 95) {
        aIn = { ...idleInput(), move: 1 };
        bIn = { ...idleInput(), move: -1 };
      } else {
        if (attackerIsA) aIn = { ...idleInput(), attack: attackKey };
        else bIn = { ...idleInput(), attack: attackKey };
        attacked = true;
      }
    }
    stepMatch(match, { a: aIn, b: bIn });
    if (attacked && (defender.hp < hpBefore || match.hitstop > 0)) {
      landedAt = i;
      break;
    }
  }
  if (landedAt < 0) {
    // Fallback: point-blank, then throw the move and let it land.
    attacker.x = 430;
    defender.x = 500;
    attacker.facing = 1;
    defender.facing = -1;
    for (let i = 0; i < 90; i += 1) {
      const input = { ...idleInput(), attack: i === 2 ? attackKey : null };
      stepMatch(match, attackerIsA ? { a: input, b: idleInput() } : { a: idleInput(), b: input });
      if (defender.hp < hpBefore || match.hitstop > 0) break;
    }
  }
  // Two more frames: the hit-stop freeze and the spark burst are at their best.
  for (let i = 0; i < 2; i += 1) stepMatch(match, { a: idleInput(), b: idleInput() });
}

/**
 * Stage `name` and return { screen, state } for the renderer.
 * cover: P1's special lands on P2 mid-fight, sparks flying, health bars showing.
 * fight: P2's kick connects — a second action beat.
 * select: the character-select screen with both players hovering.
 * ko: the match-end screen, winner standing, loser down.
 */
export function stageShot(name, seed) {
  if (name === 'select') {
    return {
      screen: SCREEN.SELECT,
      state: { mode: 'versus', picks: [0, 2], selectCursor: 0, modeCursor: 0, match: null },
    };
  }
  if (name === 'ko') {
    const match = createMatch(FIGHTERS[0], FIGHTERS[2]);
    match.phase = PHASE.MATCH_END;
    match.a.wins = 2;
    match.b.wins = 1;
    match.a.hp = 34;
    match.b.hp = 0;
    match.winner = match.a;
    match.a.state = STATE.WIN;
    match.b.state = STATE.KO;
    return { screen: SCREEN.MATCH_END, state: { mode: 'versus', picks: [0, 2], selectCursor: 0, modeCursor: 0, match } };
  }

  const match = createMatch(FIGHTERS[0], FIGHTERS[1]);
  if (name === 'fight') {
    stageHit(match, 'kick', false);
    match.a.hp = 71;
    match.b.hp = 88;
    return { screen: SCREEN.FIGHT, state: { mode: 'versus', picks: [0, 1], selectCursor: 0, modeCursor: 0, match } };
  }

  // cover (default): P1's Ember Rush special connects.
  stageHit(match, 'special', true);
  match.a.hp = 84;
  match.b.hp = 62;
  return { screen: SCREEN.FIGHT, state: { mode: 'versus', picks: [0, 1], selectCursor: 0, modeCursor: 0, match } };
}
