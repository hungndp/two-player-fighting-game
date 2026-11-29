// engine.js — the match rules: rounds, timer, hits, hit-stop, KO, winner.
// One job: decide what happens. It never draws and never reads keys.
import { ARENA, GROUND_Y, MOVES, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import {
  STATE, attackRect, bodyRect, bufferAttack, createFighter, isAttacking,
  startAttack, startDash, stepFighter, takeHit,
} from './fighters.js';

export const PHASE = {
  INTRO: 'intro', FIGHT: 'fight', ROUND_END: 'roundEnd', MATCH_END: 'matchEnd',
};

export function createMatch(defA, defB) {
  const a = createFighter(defA, 320, 1);
  const b = createFighter(defB, 640, -1);
  return {
    a, b,
    round: 1,
    phase: PHASE.INTRO,
    phaseTime: 0,
    timer: ROUND_TIME,
    timerTick: 0,
    hitstop: 0,
    shake: 0,
    sparks: [], // {x, y, vx, vy, life, color, size}
    floats: [], // damage numbers {x, y, text, life, color}
    banner: 'ROUND 1',
    winner: null,
    roundWinner: null,
    events: [], // sounds the frame wants: 'hit' | 'block' | 'ko' | 'bell' | 'jump'
  };
}

function resetPositions(match) {
  match.a.x = 320; match.b.x = 640;
  for (const f of [match.a, match.b]) {
    f.y = GROUND_Y; f.vx = 0; f.vy = 0; f.hp = 100;
    f.state = STATE.IDLE; f.stateTime = 0; f.blocking = false;
    f.buffered = null; f.specialCooldown = 0; f.onGround = true;
  }
  match.a.facing = 1; match.b.facing = -1;
  match.timer = ROUND_TIME;
  match.sparks = []; match.floats = [];
  match.hitstop = 0; match.shake = 0;
}

function spawnSparks(match, x, y, color, count, power) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const speed = (2 + Math.random() * 4) * power;
    match.sparks.push({
      x, y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1,
      life: 14 + Math.random() * 10, maxLife: 24, color,
      size: 3 + Math.random() * 5,
    });
  }
}

function rectsOverlap(r1, r2) {
  return r1.x < r2.x + r2.w && r1.x + r1.w > r2.x && r1.y < r2.y + r2.h && r1.y + r1.h > r2.y;
}

/** One attack landing: damage, knockback, hit-stop, sparks, float text. */
function landHit(match, attacker, defender, moveKey) {
  const move = MOVES[moveKey];
  const damage = Math.round(move.damage * attacker.def.power);
  const wasBlocking = defender.blocking && defender.onGround;
  takeHit(defender, damage, move.knock, attacker.facing);
  const hitBox = attackRect(attacker);
  const hx = hitBox ? hitBox.x + (attacker.facing === 1 ? hitBox.w : 0) : defender.x;
  const hy = hitBox ? hitBox.y + hitBox.h / 2 : defender.y - 70;
  if (wasBlocking) {
    spawnSparks(match, hx, hy, '#9fd8ff', 8, 0.8);
    match.floats.push({ x: hx, y: hy - 24, text: 'BLOCK', life: 26, color: '#9fd8ff' });
    match.events.push('block');
    match.hitstop = 2;
  } else {
    const color = moveKey === 'special' ? attacker.def.accent : '#ffe066';
    spawnSparks(match, hx, hy, color, moveKey === 'special' ? 22 : 14, moveKey === 'heavy' ? 1.6 : 1.1);
    match.floats.push({ x: hx, y: hy - 24, text: String(damage), life: 30, color: '#ffffff' });
    match.events.push('hit');
    match.hitstop = move.hitstop;
    match.shake = moveKey === 'heavy' || moveKey === 'special' ? 7 : 3;
  }
  attacker.attackHasHit = true;
}

function checkHits(match) {
  for (const [attacker, defender] of [[match.a, match.b], [match.b, match.a]]) {
    if (!isAttacking(attacker) || attacker.attackHasHit) continue;
    const box = attackRect(attacker);
    if (!box) continue;
    if (rectsOverlap(box, bodyRect(defender))) landHit(match, attacker, defender, attacker.state);
  }
}

/** Apply one frame of held input for a fighter (walk, jump, dash, block, attacks). */
function applyInput(match, f, foe, input) {
  if (f.state === STATE.KO) return;
  // Face the opponent whenever free.
  if (!isAttacking(f) && f.state !== STATE.HIT && f.state !== STATE.DASH) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }
  f.blocking = input.block && f.onGround && !isAttacking(f) && f.state !== STATE.HIT && f.blockStun <= 0;
  if (f.blocking) { f.vx = 0; return; }

  if (input.jump && f.onGround && !isAttacking(f) && f.state !== STATE.HIT) {
    f.vy = -f.def.jump;
    f.onGround = false;
    f.state = STATE.JUMP;
    f.stateTime = 0;
    match.events.push('jump');
  }
  if (input.dash && f.onGround && f.state !== STATE.DASH) {
    startDash(f, input.move);
  }
  if (input.move !== 0 && f.onGround && !isAttacking(f) && f.state !== STATE.HIT && f.state !== STATE.DASH) {
    f.vx = input.move * f.def.speed;
    f.state = STATE.WALK;
  } else if (input.move === 0 && f.state === STATE.WALK) {
    f.state = STATE.IDLE;
    f.stateTime = 0;
  }
  if (input.attack) {
    if (!startAttack(f, input.attack)) bufferAttack(f, input.attack);
    input.attack = null; // consumed (edge-triggered)
  }
}

/** Advance the match one fixed step. `inputs` = { a: InputState, b: InputState }. */
export function stepMatch(match, inputs) {
  match.events = [];
  match.phaseTime += 1;

  if (match.phase === PHASE.INTRO) {
    if (match.phaseTime >= 90) {
      match.phase = PHASE.FIGHT;
      match.phaseTime = 0;
      match.banner = 'FIGHT!';
      match.events.push('bell');
    }
    stepFighter(match.a, 1 / 60);
    stepFighter(match.b, 1 / 60);
    return;
  }

  if (match.phase === PHASE.ROUND_END) {
    stepFighter(match.a, 1 / 60);
    stepFighter(match.b, 1 / 60);
    updateParticles(match);
    if (match.phaseTime >= 130) {
      if (match.winner) { match.phase = PHASE.MATCH_END; match.phaseTime = 0; }
      else {
        match.round += 1;
        match.banner = `ROUND ${match.round}`;
        match.phase = PHASE.INTRO;
        match.phaseTime = 0;
        resetPositions(match);
      }
    }
    return;
  }

  if (match.phase === PHASE.MATCH_END) {
    stepFighter(match.a, 1 / 60);
    stepFighter(match.b, 1 / 60);
    updateParticles(match);
    return;
  }

  // PHASE.FIGHT
  if (match.hitstop > 0) { // Hit-stop: the action freezes for a beat on connect.
    match.hitstop -= 1;
    updateParticles(match);
    return;
  }
  match.timerTick += 1;
  if (match.timerTick >= 60) { match.timerTick = 0; match.timer -= 1; }

  applyInput(match, match.a, match.b, inputs.a);
  applyInput(match, match.b, match.a, inputs.b);
  stepFighter(match.a, 1 / 60);
  stepFighter(match.b, 1 / 60);

  // Push apart when bodies overlap so fighters never stand inside each other.
  const ra = bodyRect(match.a);
  const rb = bodyRect(match.b);
  if (rectsOverlap(ra, rb) && Math.abs(match.a.y - match.b.y) < 40) {
    const mid = (match.a.x + match.b.x) / 2;
    const half = (ra.w + rb.w) / 2 / 2 + 2;
    match.a.x = Math.max(ARENA.left + ra.w / 2, Math.min(mid - half, ARENA.right - ra.w / 2));
    match.b.x = Math.max(ARENA.left + rb.w / 2, Math.min(mid + half, ARENA.right - rb.w / 2));
  }

  checkHits(match);
  updateParticles(match);
  if (match.shake > 0) match.shake -= 1;

  // Round end: KO or the clock.
  let loser = null;
  if (match.a.hp <= 0) loser = match.a;
  else if (match.b.hp <= 0) loser = match.b;
  else if (match.timer <= 0) loser = match.a.hp < match.b.hp ? match.a : match.b.hp < match.a.hp ? match.b : null;
  if (loser) endRound(match, loser);
}

function endRound(match, loser) {
  const winner = loser === match.a ? match.b : match.a;
  const draw = match.timer <= 0 && match.a.hp === match.b.hp;
  match.roundWinner = draw ? null : winner;
  if (!draw) {
    winner.wins += 1;
    winner.state = STATE.WIN;
    winner.stateTime = 0;
    loser.state = STATE.KO;
    loser.stateTime = 0;
  }
  match.banner = draw ? 'DRAW' : 'K.O.!';
  match.events.push('ko');
  match.shake = 10;
  if (!draw && winner.wins >= ROUNDS_TO_WIN) match.winner = winner;
  match.phase = PHASE.ROUND_END;
  match.phaseTime = 0;
}

function updateParticles(match) {
  for (const s of match.sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += 0.25; s.life -= 1;
  }
  match.sparks = match.sparks.filter((s) => s.life > 0);
  for (const f of match.floats) { f.y -= 1.2; f.life -= 1; }
  match.floats = match.floats.filter((f) => f.life > 0);
}
