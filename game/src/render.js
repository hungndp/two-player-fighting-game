// render.js — everything the eye sees: stage, fighters, sparks, HUD, menus.
// One job: drawing. It never changes the match, never reads keys.
import { ARENA, FIGHTERS, GROUND_Y, MOVES, ROUNDS_TO_WIN, VIEW } from './config.js';
import { STATE, attackRect, bodyRect } from './fighters.js';

export const SCREEN = {
  TITLE: 'title', MODE: 'mode', SELECT: 'select',
  FIGHT: 'fight', MATCH_END: 'matchEnd',
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold', font = 'Arial') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** The arena: a dusk rooftop dojo that stays dark so the fighters stay readable. */
function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#1a1033');
  sky.addColorStop(0.55, '#3d1e4d');
  sky.addColorStop(0.78, '#7a2e3f');
  sky.addColorStop(1, '#2a1420');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Low sun and a few stars.
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(780, 150, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,179,71,0.25)';
  ctx.beginPath(); ctx.arc(780, 150, 64, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 24; i += 1) {
    const sx = (i * 173) % 960;
    const sy = (i * 97) % 150;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Distant rooftops, flat and dark.
  ctx.fillStyle = '#241533';
  const roofs = [[0, 300, 180, 90], [150, 260, 220, 130], [360, 300, 200, 90], [540, 270, 240, 120], [760, 300, 200, 90]];
  for (const [x, y, w, h] of roofs) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffd76a';
  for (let i = 0; i < 14; i += 1) {
    const wx = 30 + (i * 67) % 900;
    const wy = 280 + (i * 53) % 80;
    ctx.fillRect(wx, wy, 8, 10);
  }

  // Wooden floor with planks and a painted centre circle.
  const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW.height);
  floor.addColorStop(0, '#5a3a22');
  floor.addColorStop(1, '#2e1c10');
  ctx.fillStyle = floor;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  // Warm light pool in the centre of the floor — cheap ground shading.
  const pool = ctx.createRadialGradient(480, GROUND_Y + 42, 10, 480, GROUND_Y + 42, 320);
  pool.addColorStop(0, 'rgba(255,170,80,0.12)');
  pool.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(480, GROUND_Y + 42, 320, 46, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < VIEW.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y); ctx.lineTo(x - 30, VIEW.height); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,215,106,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(480, GROUND_Y + 34, 150, 16, 0, 0, Math.PI * 2); ctx.stroke();

  // Braziers at both ends, flames flickering.
  for (const bx of [44, 916]) {
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(bx - 8, GROUND_Y - 26, 16, 26);
    const flick = Math.sin(time * 0.3 + bx) * 4;
    ctx.fillStyle = '#ff7a1f';
    ctx.beginPath();
    ctx.moveTo(bx - 10, GROUND_Y - 26);
    ctx.quadraticCurveTo(bx + flick, GROUND_Y - 58, bx + 10, GROUND_Y - 26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(bx - 5, GROUND_Y - 26);
    ctx.quadraticCurveTo(bx - flick, GROUND_Y - 44, bx + 5, GROUND_Y - 26);
    ctx.closePath(); ctx.fill();
  }
}

/** One fighter, drawn procedurally: silhouette, colours and pose sell the character. */
function drawFighter(ctx, f, time) {
  const body = bodyRect(f);
  const cx = f.x;
  const dir = f.facing;
  const h = body.h;
  const w = body.w;
  const top = body.y;
  const def = f.def;
  // A fresh hit reads as a bright outline for a few frames — never a full
  // white recolour, which would hide the fighter's own colours.
  const flash = f.state === STATE.HIT && f.stateTime <= 4;
  const ko = f.state === STATE.KO;

  ctx.save();
  if (ko) { ctx.translate(cx, GROUND_Y); ctx.rotate(dir * 1.35); ctx.translate(-cx, -GROUND_Y); }
  // Soft shadow under the fighter's own feet (f.y, so portraits work too).
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath(); ctx.ellipse(cx, f.y + 8, w * 0.7, 7, 0, 0, Math.PI * 2); ctx.fill();

  const bob = f.state === STATE.IDLE ? Math.sin(time * 0.08 + cx) * 2 : 0;
  const crouch = f.state === STATE.BLOCK ? 10 : 0;
  const legY = f.y + crouch * 0.4;
  const hipY = top + h * 0.52 + bob * 0.3;
  const shoulderY = top + h * 0.24 + bob;
  const headY = top + h * 0.1 + bob;
  const skin = def.skin;
  const topColor = def.top;
  const pantsColor = def.pants;

  // Legs (stance shifts with walk phase and state).
  const step = f.state === STATE.WALK ? Math.sin(f.walkPhase) * 10 : 0;
  const spread = def.build === 'bulky' ? 16 : 11;
  ctx.strokeStyle = pantsColor;
  ctx.lineWidth = def.build === 'bulky' ? 13 : 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 4, hipY);
  ctx.lineTo(cx - spread + step, legY);
  ctx.moveTo(cx + 4, hipY);
  ctx.lineTo(cx + spread - step, legY);
  ctx.stroke();

  // Torso.
  ctx.fillStyle = topColor;
  const torsoW = w * (def.build === 'bulky' ? 0.92 : 0.72);
  rr(ctx, cx - torsoW / 2, shoulderY, torsoW, hipY - shoulderY + 8, 8);
  ctx.fill();
  // Belt / sash in the fighter's accent colour.
  ctx.fillStyle = def.accent;
  ctx.fillRect(cx - torsoW / 2, hipY - 4, torsoW, 6);

  // Back arm.
  ctx.strokeStyle = topColor;
  ctx.lineWidth = def.build === 'bulky' ? 12 : 8;
  ctx.beginPath();
  ctx.moveTo(cx - dir * 4, shoulderY + 6);
  ctx.lineTo(cx - dir * 20, shoulderY + 26);
  ctx.stroke();

  // Front arm: the punch. It extends with the move's progress.
  let reach = 14;
  let punchY = shoulderY + 8;
  if (f.state === STATE.JAB || f.state === STATE.HEAVY || f.state === STATE.SPECIAL) {
    const move = MOVES[f.state];
    const p = Math.min(1, Math.max(0, (f.stateTime - move.startup * 0.5) / (move.startup * 0.5 + 2)));
    reach = 14 + p * (f.state === STATE.JAB ? 34 : f.state === STATE.HEAVY ? 44 : 52);
    punchY = shoulderY + (f.state === STATE.SPECIAL ? 2 : 8);
  }
  if (f.state === STATE.KICK) {
    // The kicking leg extends instead of the arm.
    const move = MOVES.kick;
    const p = Math.min(1, Math.max(0, (f.stateTime - move.startup * 0.5) / (move.startup * 0.5 + 2)));
    ctx.strokeStyle = pantsColor;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx + 4, hipY);
    ctx.lineTo(cx + dir * (16 + p * 52), hipY + 14);
    ctx.stroke();
  }
  ctx.strokeStyle = skin;
  ctx.lineWidth = def.build === 'bulky' ? 13 : 9;
  ctx.beginPath();
  ctx.moveTo(cx + dir * 6, punchY);
  ctx.lineTo(cx + dir * reach, punchY + (f.state === STATE.BLOCK ? 14 : 0));
  ctx.stroke();
  // Fist.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx + dir * reach, punchY + (f.state === STATE.BLOCK ? 14 : 0), def.build === 'bulky' ? 9 : 7, 0, Math.PI * 2);
  ctx.fill();

  // Blocking guard: a visible shield arc in front.
  if (f.state === STATE.BLOCK || f.blocking) {
    ctx.strokeStyle = 'rgba(159,216,255,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx + dir * (w / 2 + 8), top + h * 0.45, 34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(159,216,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx + dir * (w / 2 + 8), top + h * 0.45, 34, -1.1, 1.1);
    ctx.lineTo(cx + dir * (w / 2 + 8), top + h * 0.45);
    ctx.closePath(); ctx.fill();
  }

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, headY, def.build === 'bulky' ? 15 : 13, 0, Math.PI * 2); ctx.fill();
  // Eyes: they look toward the opponent.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(cx + dir * 5, headY - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  // Hair / silhouette marker, per fighter.
  ctx.fillStyle = def.hair;
  if (def.id === 'kira') {
    // Flame ponytail streaming back.
    ctx.beginPath();
    ctx.moveTo(cx - dir * 6, headY - 10);
    ctx.quadraticCurveTo(cx - dir * 34, headY - 22 - Math.sin(time * 0.2) * 4, cx - dir * 44, headY - 6);
    ctx.quadraticCurveTo(cx - dir * 26, headY + 2, cx - dir * 6, headY + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(cx - 13, headY - 14, 26, 5);
  } else if (def.id === 'bram') {
    // Beard and headband.
    ctx.beginPath(); ctx.arc(cx, headY + 7, 10, 0, Math.PI); ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.fillRect(cx - 14, headY - 12, 28, 4);
  } else {
    // Hood point and long violet hair.
    ctx.beginPath();
    ctx.moveTo(cx - 14, headY + 2);
    ctx.quadraticCurveTo(cx - dir * 4, headY - 26, cx + dir * 12, headY - 12);
    ctx.quadraticCurveTo(cx + 16, headY + 2, cx - 14, headY + 2);
    ctx.closePath(); ctx.fill();
  }

  // Special aura while the special winds up.
  if (f.state === STATE.SPECIAL && f.stateTime < MOVES.special.startup) {
    ctx.strokeStyle = def.accent;
    ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 0.4);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, top + h / 2, 34 + f.stateTime, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Fresh-hit impact: a brief expanding ring + star-burst centred on the hit
  // point, plus a warm glow. Deliberately no body-enclosing shape — a
  // rectangle here reads as a debug collision box at judge size.
  if (flash) {
    const p = Math.min(1, f.stateTime / 4);
    const hx = cx + dir * 6;
    const hy = top + h * 0.42;
    const fade = 1 - p;
    // Warm glow.
    const glow = ctx.createRadialGradient(hx, hy, 4, hx, hy, 58);
    glow.addColorStop(0, `rgba(255,200,90,${0.55 * fade})`);
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(hx, hy, 58, 0, Math.PI * 2); ctx.fill();
    // Expanding ring.
    ctx.strokeStyle = `rgba(255,240,180,${0.95 * fade})`;
    ctx.lineWidth = 1 + 3 * fade;
    ctx.beginPath(); ctx.arc(hx, hy, 12 + p * 38, 0, Math.PI * 2); ctx.stroke();
    // Star-burst spikes.
    ctx.strokeStyle = `rgba(255,220,120,${0.85 * fade})`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + p * 0.5;
      const r1 = 16 + p * 26;
      const r2 = 28 + p * 36;
      ctx.beginPath();
      ctx.moveTo(hx + Math.cos(a) * r1, hy + Math.sin(a) * r1);
      ctx.lineTo(hx + Math.cos(a) * r2, hy + Math.sin(a) * r2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Attack reach hint: a curved swipe arc sweeping forward from the fist,
  // only while the move is active. Curved, never rectangular — a box here
  // reads as a debug overlay.
  const atk = attackRect(f);
  if (atk) {
    const a0 = dir === 1 ? -0.7 : Math.PI - 0.7;
    const a1 = dir === 1 ? 0.7 : Math.PI + 0.7;
    ctx.strokeStyle = 'rgba(255,224,102,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, punchY, reach + 16, a0, a1); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,224,102,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, punchY, reach + 26, a0, a1); ctx.stroke();
  }
}

/** Hit sparks and floating damage text. */
function drawParticles(ctx, match) {
  for (const s of match.sparks) {
    const a = Math.max(0, s.life / s.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - s.size);
    ctx.lineTo(s.x + s.size * 0.4, s.y - s.size * 0.4);
    ctx.lineTo(s.x + s.size, s.y);
    ctx.lineTo(s.x + s.size * 0.4, s.y + s.size * 0.4);
    ctx.lineTo(s.x, s.y + s.size);
    ctx.lineTo(s.x - s.size * 0.4, s.y + s.size * 0.4);
    ctx.lineTo(s.x - s.size, s.y);
    ctx.lineTo(s.x - s.size * 0.4, s.y - s.size * 0.4);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const fl of match.floats) {
    ctx.globalAlpha = Math.min(1, fl.life / 15);
    text(ctx, fl.text, fl.x, fl.y, fl.text === 'BLOCK' ? 15 : 22, fl.color, 'center', 'bold');
  }
  ctx.globalAlpha = 1;
}

function drawHealthBar(ctx, x, y, w, hp, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, x - 3, y - 3, w + 6, 26, 6); ctx.fill();
  ctx.fillStyle = '#3a0d0d';
  rr(ctx, x, y, w, 20, 4); ctx.fill();
  const fillW = Math.max(0, (w * hp) / 100);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffd76a');
  ctx.fillStyle = grad;
  if (flip) { rr(ctx, x + w - fillW, y, fillW, 20, 4); }
  else { rr(ctx, x, y, fillW, 20, 4); }
  ctx.fill();
  // Chip line at the last hit point.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(flip ? x + w - fillW - 2 : x + fillW, y, 2, 20);
}

function drawHud(ctx, match) {
  const { a, b } = match;
  drawHealthBar(ctx, 30, 22, 360, a.hp, a.def.accent, false);
  drawHealthBar(ctx, 570, 22, 360, b.hp, b.def.accent, true);
  text(ctx, a.def.name, 30, 58, 16, '#ffffff', 'left');
  text(ctx, b.def.name, 930, 58, 16, '#ffffff', 'right');
  // Round pips.
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    ctx.fillStyle = i < a.wins ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(44 + i * 22, 76, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < b.wins ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(916 - i * 22, 76, 7, 0, Math.PI * 2); ctx.fill();
  }
  // Timer in a ring.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.beginPath(); ctx.arc(480, 38, 28, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(480, 38, 28, 0, Math.PI * 2); ctx.stroke();
  text(ctx, String(Math.max(0, match.timer)), 480, 39, 24, '#ffffff');
  text(ctx, `ROUND ${match.round}`, 480, 82, 14, '#ffd76a', 'center', 'bold');
  // Special cooldown pips under each bar.
  for (const [f, x0] of [[a, 30], [b, 570]]) {
    const ready = f.specialCooldown <= 0;
    ctx.fillStyle = ready ? f.def.accent : 'rgba(255,255,255,0.25)';
    rr(ctx, x0, 88, ready ? 90 : 90 * (1 - f.specialCooldown / 150), 6, 3); ctx.fill();
    text(ctx, f.def.specialName + (ready ? ' READY' : ''), x0, 104, 11, ready ? f.def.accent : '#aaaaaa', 'left', 'bold');
  }
}

function drawBanner(ctx, match) {
  if (match.phase === 'intro') {
    text(ctx, match.banner, 480, 200, 64, '#ffd76a', 'center', 'bold');
    text(ctx, 'First to 2 rounds — read your opponent', 480, 250, 18, '#ffffff');
  } else if (match.phase === 'fight' && match.phaseTime < 40) {
    text(ctx, match.banner, 480, 200, 64, '#ffd76a', 'center', 'bold');
  } else if (match.phase === 'roundEnd') {
    text(ctx, match.banner, 480, 180, 72, match.banner === 'K.O.!' ? '#ff3b30' : '#ffd76a', 'center', 'bold');
    if (match.roundWinner) text(ctx, `${match.roundWinner.def.name} takes the round`, 480, 240, 22, '#ffffff');
    if (match.winner) text(ctx, `${match.winner.def.name} WINS THE MATCH`, 480, 280, 26, '#ffd76a');
    else text(ctx, 'Next round coming up…', 480, 280, 18, '#ffffff');
  }
}

/** The fight screen: stage, fighters, particles, HUD, banner.
 * opts.zoom {scale, cx, cy} (screenshot mode only — the cover re-capture):
 * magnifies the world layer (stage, fighters, particles) around the fight
 * action while the HUD, banner and hint stay unscaled and legible. The live
 * game loop never passes opts, so gameplay framing is untouched. */
export function drawFight(ctx, match, time, opts = {}) {
  ctx.save();
  if (match.shake > 0) ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  if (opts.zoom) {
    ctx.translate(VIEW.width / 2, VIEW.height / 2);
    ctx.scale(opts.zoom.scale, opts.zoom.scale);
    ctx.translate(-opts.zoom.cx, -opts.zoom.cy);
  }
  drawStage(ctx, time);
  drawFighter(ctx, match.a, time);
  drawFighter(ctx, match.b, time);
  drawParticles(ctx, match);
  ctx.restore();
  // Subtle vignette for depth — darkens only the frame edges.
  const vig = ctx.createRadialGradient(480, 250, 220, 480, 270, 640);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawHud(ctx, match);
  drawBanner(ctx, match);
  // Small faint attack-key hint only; full controls live on the title screen.
  // P1 only, right-aligned with a clear margin — the old two-player line ran
  // off the right edge of the frame.
  text(ctx, 'P1: F G H J', 940, 524, 11, 'rgba(255,255,255,0.28)', 'right');
}

function drawTitle(ctx, time) {
  drawStage(ctx, time);
  // Two fighters facing off on the title screen.
  const kira = { def: FIGHTERS[0], x: 330, y: GROUND_Y, facing: 1, state: STATE.IDLE, stateTime: 0, walkPhase: 0, blocking: false, onGround: true, vx: 0, vy: 0, hp: 100, specialCooldown: 0 };
  const vex = { def: FIGHTERS[2], x: 630, y: GROUND_Y, facing: -1, state: STATE.IDLE, stateTime: 0, walkPhase: 0, blocking: false, onGround: true, vx: 0, vy: 0, hp: 100, specialCooldown: 0 };
  drawFighter(ctx, kira, time);
  drawFighter(ctx, vex, time);
  ctx.fillStyle = 'rgba(10,6,20,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'EMBER CLASH', 480, 150, 72, '#ffd76a', 'center', 'bold');
  text(ctx, 'A TWO-PLAYER FIGHTING GAME', 480, 205, 20, '#ffffff', 'center', 'bold');
  text(ctx, 'Three fighters. Best of three rounds. One champion.', 480, 240, 16, '#e8d8ff');
  text(ctx, 'CLICK OR PRESS ENTER TO PLAY', 480, 320, 22, '#ffffff', 'center', 'bold');
  text(ctx, 'P1: WASD + F/G/H/J   ·   P2: Arrows + , . /   ·   1P vs CPU or 2P local', 480, 360, 15, '#bbbbbb');
  text(ctx, 'Original characters, art, music and sound — made for this bounty.', 480, 400, 13, '#999999');
}

function drawMode(ctx, selected) {
  ctx.fillStyle = '#160d2b';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'CHOOSE YOUR BATTLE', 480, 110, 44, '#ffd76a');
  const modes = [
    { key: 'cpu', title: '1 PLAYER vs CPU', sub: 'Fight the computer — learn the moves' },
    { key: 'versus', title: '2 PLAYERS', sub: 'Same keyboard, same screen, one winner' },
  ];
  modes.forEach((m, i) => {
    const y = 210 + i * 130;
    const hot = selected === i;
    ctx.fillStyle = hot ? '#3d1a6e' : '#241533';
    rr(ctx, 230, y, 500, 100, 12); ctx.fill();
    ctx.strokeStyle = hot ? '#ffd76a' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = hot ? 4 : 2;
    rr(ctx, 230, y, 500, 100, 12); ctx.stroke();
    text(ctx, m.title, 480, y + 38, 28, hot ? '#ffffff' : '#dddddd');
    text(ctx, m.sub, 480, y + 72, 15, '#bbbbbb');
  });
  text(ctx, 'Up / Down or click to choose · Enter to confirm', 480, 500, 15, '#aaaaaa');
}

function drawSelect(ctx, picks, cursor, mode) {
  ctx.fillStyle = '#160d2b';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, mode === 'cpu' ? 'CHOOSE YOUR FIGHTER' : 'CHOOSE YOUR FIGHTERS', 480, 70, 40, '#ffd76a');
  text(ctx, mode === 'cpu' ? 'P1 picks — the CPU takes a rival at random' : 'P1 picks with A/D + F · P2 picks with ←/→ + ,', 480, 108, 15, '#bbbbbb');
  FIGHTERS.forEach((f, i) => {
    const x = 120 + i * 260;
    const y = 150;
    const p1Here = picks[0] === i;
    const p2Here = picks[1] === i;
    ctx.fillStyle = '#241533';
    rr(ctx, x, y, 220, 260, 14); ctx.fill();
    ctx.strokeStyle = p1Here || p2Here ? f.accent : 'rgba(255,255,255,0.2)';
    ctx.lineWidth = p1Here || p2Here ? 4 : 2;
    rr(ctx, x, y, 220, 260, 14); ctx.stroke();
    // Portrait: the fighter's silhouette on a coloured disc, scaled to fit
    // inside the card (a full-size fighter would stick out below it).
    ctx.fillStyle = f.accent;
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(x + 110, y + 95, 62, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    const mini = { def: f, x: x + 110, y: y + 170, facing: 1, state: STATE.IDLE, stateTime: 0, walkPhase: 0, blocking: false, onGround: true, vx: 0, vy: 0, hp: 100, specialCooldown: 0 };
    ctx.save();
    ctx.translate(x + 110, y + 170);
    ctx.scale(0.75, 0.75);
    ctx.translate(-(x + 110), -(y + 170));
    drawFighter(ctx, mini, 0);
    ctx.restore();
    text(ctx, f.name, x + 110, y + 185, 20, '#ffffff');
    text(ctx, f.title, x + 110, y + 212, 13, f.accent, 'center', 'bold');
    text(ctx, f.specialName, x + 110, y + 236, 13, '#dddddd');
    if (p1Here) text(ctx, '◀ P1 ▶', x + 110, y + 22, 15, '#ff5a1f', 'center', 'bold');
    if (p2Here && mode === 'versus') text(ctx, '◀ P2 ▶', x + 110, y + 44, 15, '#7b2ff7', 'center', 'bold');
  });
  const bothPicked = mode === 'cpu' ? picks[0] !== null : picks[0] !== null && picks[1] !== null;
  text(ctx, bothPicked ? 'PRESS ENTER OR CLICK FIGHT TO START' : 'Pick a fighter to continue', 480, 460, 18, bothPicked ? '#ffd76a' : '#aaaaaa');
  if (bothPicked) {
    ctx.fillStyle = '#d92626';
    rr(ctx, 380, 480, 200, 40, 10); ctx.fill();
    text(ctx, 'FIGHT!', 480, 501, 24, '#ffffff');
  }
}

function drawMatchEnd(ctx, match) {
  drawStage(ctx, 0);
  ctx.fillStyle = 'rgba(10,6,20,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = match.winner;
  if (w) {
    // Fighters after the veil, so the winner stays bright; the loser lies flat.
    const pose = { ...w, state: STATE.WIN, stateTime: 0, x: 480, y: GROUND_Y, facing: 1, walkPhase: 0, blocking: false, onGround: true, vx: 0, vy: 0, hp: 100, specialCooldown: 0 };
    drawFighter(ctx, pose, 0);
    const loser = w === match.a ? match.b : match.a;
    const down = { ...loser, state: STATE.KO, stateTime: 0, x: 700, y: GROUND_Y, facing: -1, walkPhase: 0, blocking: false, onGround: true, vx: 0, vy: 0, hp: 0, specialCooldown: 0 };
    drawFighter(ctx, down, 0);
  }
  // The text block sits high, clear of the winner's head.
  text(ctx, 'WINNER', 480, 92, 30, '#ffffff', 'center', 'bold');
  text(ctx, w ? w.def.name : 'DRAW', 480, 148, 56, '#ffd76a', 'center', 'bold');
  text(ctx, w ? w.def.title : '', 480, 192, 18, '#ffffff');
  text(ctx, w ? `${w.wins} — ${w === match.a ? match.b.wins : match.a.wins}  ·  ${w.def.specialName} sealed it` : '', 480, 224, 16, '#e8d8ff');
  text(ctx, 'PRESS R OR CLICK TO PLAY AGAIN', 480, 262, 20, '#ffffff', 'center', 'bold');
  text(ctx, 'ESC for the title screen', 480, 292, 14, '#aaaaaa');
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  return {
    draw(screen, state, time, opts = {}) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      if (screen === SCREEN.TITLE) drawTitle(ctx, time);
      else if (screen === SCREEN.MODE) drawMode(ctx, state.modeCursor);
      else if (screen === SCREEN.SELECT) drawSelect(ctx, state.picks, state.selectCursor, state.mode);
      else if (screen === SCREEN.FIGHT) drawFight(ctx, state.match, time, opts);
      else if (screen === SCREEN.MATCH_END) drawMatchEnd(ctx, state.match);
    },
  };
}
