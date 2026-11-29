// fighters.js — one fighter's body, state machine and animation clock.
// One job: a fighter. No rules about rounds, no drawing, no input.
import { ARENA, GROUND_Y, MOVES, moveDamage, moveRange } from './config.js';

export const STATE = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', DASH: 'dash',
  JAB: 'jab', HEAVY: 'heavy', KICK: 'kick', SPECIAL: 'special',
  BLOCK: 'block', HIT: 'hit', KO: 'ko', WIN: 'win',
};

const ATTACK_STATES = new Set([STATE.JAB, STATE.HEAVY, STATE.KICK, STATE.SPECIAL]);

export function createFighter(def, x, facing) {
  return {
    def, x, y: GROUND_Y, vx: 0, vy: 0,
    facing, // 1 = faces right, -1 = faces left
    hp: 100, state: STATE.IDLE, stateTime: 0,
    attackHasHit: false, onGround: true,
    blocking: false, blockStun: 0,
    // Input buffering: an attack pressed mid-recovery fires when the move ends.
    buffered: null, bufferAge: 0,
    dashTime: 0, dashDir: 0,
    specialCooldown: 0, walkPhase: 0,
    wins: 0,
  };
}

export function fighterWidth(f) { return f.def.width; }
export function fighterHeight(f) { return f.def.height; }

/** Body rectangle used for hurtboxes and for drawing. */
export function bodyRect(f) {
  const w = fighterWidth(f);
  const h = fighterHeight(f);
  const crouch = f.state === STATE.BLOCK ? 10 : 0;
  return { x: f.x - w / 2, y: f.y - h + crouch, w, h: h - crouch };
}

/** The attack's reach box while it is in its active frames, else null. */
export function attackRect(f) {
  if (!ATTACK_STATES.has(f.state)) return null;
  const moveKey = f.state;
  const move = MOVES[moveKey];
  const t = f.stateTime;
  if (t < move.startup || t >= move.startup + move.active) return null;
  const range = moveRange(f.def, moveKey);
  const body = bodyRect(f);
  const reach = f.facing === 1
    ? { x: body.x + body.w - 6, y: body.y + 14, w: range, h: 34 }
    : { x: body.x - range + 6, y: body.y + 14, w: range, h: 34 };
  if (moveKey === 'kick') reach.y = body.y + 44;
  if (moveKey === 'special') { reach.y = body.y + 8; reach.h = 46; }
  return reach;
}

export function isAttacking(f) { return ATTACK_STATES.has(f.state); }
export function isBusy(f) {
  return ATTACK_STATES.has(f.state) || f.state === STATE.HIT || f.blockStun > 0;
}

/** Start an attack; returns false when the fighter cannot act. */
export function startAttack(f, moveKey) {
  if (isBusy(f) || f.state === STATE.KO) return false;
  if (moveKey === 'special' && f.specialCooldown > 0) return false;
  f.state = moveKey;
  f.stateTime = 0;
  f.attackHasHit = false;
  f.vx = 0;
  if (moveKey === 'special') f.specialCooldown = 150; // 2.5 s between specials
  return true;
}

/** Queue an attack pressed while busy; it fires the moment the move ends. */
export function bufferAttack(f, moveKey) {
  f.buffered = moveKey;
  f.bufferAge = 0;
}

export function startDash(f, dir) {
  if (isBusy(f) || f.state === STATE.KO || !f.onGround) return false;
  f.state = STATE.DASH;
  f.stateTime = 0;
  f.dashDir = dir;
  f.dashTime = 10;
  return true;
}

export function takeHit(f, damage, knock, attackerFacing) {
  if (f.state === STATE.KO) return;
  if (f.blocking && f.onGround) {
    // Chip damage only, and the block visibly absorbs the blow.
    f.hp = Math.max(0, f.hp - Math.max(1, Math.round(damage * 0.15)));
    f.blockStun = 8;
    f.vx = attackerFacing * 1.2;
    return;
  }
  f.hp = Math.max(0, f.hp - damage);
  f.vx = attackerFacing * knock * 0.45;
  f.state = f.hp <= 0 ? STATE.KO : STATE.HIT;
  f.stateTime = 0;
  f.blocking = false;
}

/** Advance one fixed step of a fighter's own state (not the match rules). */
export function stepFighter(f, dt) {
  f.stateTime += 1;
  if (f.bufferAge < 99) f.bufferAge += 1;
  if (f.specialCooldown > 0) f.specialCooldown -= 1;
  if (f.blockStun > 0) f.blockStun -= 1;

  if (f.state === STATE.DASH) {
    f.vx = f.dashDir * 9;
    if (f.stateTime >= f.dashTime) { f.state = STATE.IDLE; f.stateTime = 0; f.vx = 0; }
  } else if (ATTACK_STATES.has(f.state)) {
    const move = MOVES[f.state];
    const total = move.startup + move.active + move.recovery;
    // A special lunges forward during its startup.
    if (f.state === STATE.SPECIAL && f.stateTime < move.startup) f.vx = f.facing * 4.2;
    else if (f.vx !== 0 && f.onGround) f.vx *= 0.8;
    if (f.stateTime >= total) {
      f.state = STATE.IDLE;
      f.stateTime = 0;
      f.vx = 0;
      // The buffered input comes out now, exactly when the player meant it.
      if (f.buffered && f.bufferAge <= 14) {
        const next = f.buffered;
        f.buffered = null;
        startAttack(f, next);
      } else {
        f.buffered = null;
      }
    }
  } else if (f.state === STATE.HIT) {
    if (f.stateTime >= 12) { f.state = STATE.IDLE; f.stateTime = 0; }
  } else if (f.state === STATE.KO) {
    f.vx *= 0.9;
  } else {
    if (f.onGround) f.vx *= 0.7;
  }

  // Gravity and the floor.
  if (!f.onGround || f.vy !== 0) {
    f.vy += 0.7;
    f.y += f.vy;
    if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.onGround = true; if (f.state === STATE.JUMP) { f.state = STATE.IDLE; f.stateTime = 0; } }
  }
  f.x += f.vx;
  if (f.x < ARENA.left + fighterWidth(f) / 2) f.x = ARENA.left + fighterWidth(f) / 2;
  if (f.x > ARENA.right - fighterWidth(f) / 2) f.x = ARENA.right - fighterWidth(f) / 2;
  if (f.state === STATE.WALK) f.walkPhase += 0.25;
}

export { moveDamage, moveRange };
