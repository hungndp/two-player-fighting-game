// input.js — keyboard and mouse, turned into per-player intents.
// One job: read devices. No rules, no drawing.
export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  jab: 'KeyF', heavy: 'KeyG', kick: 'KeyH', special: 'KeyJ',
  dash: 'KeyK',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  jab: 'Numpad1', heavy: 'Numpad2', kick: 'Numpad3', special: 'Numpad0',
  jabAlt: 'Comma', heavyAlt: 'Period', kickAlt: 'Slash', specialAlt: 'ShiftRight',
  dash: 'NumpadEnter',
};

/** A live per-player input: held directions plus edge-triggered attacks. */
export function createPlayerInput() {
  return { move: 0, jump: false, dash: false, block: false, attack: null, _attackQueued: null };
}

export function createInput() {
  const keys = new Set();
  const p1 = createPlayerInput();
  const p2 = createPlayerInput();
  const mouse = { x: 0, y: 0, clicked: false };
  const listeners = [];

  function refreshPlayer(player, map) {
    const left = keys.has(map.left);
    const right = keys.has(map.right);
    player.move = (right ? 1 : 0) - (left ? 1 : 0);
    player.jump = keys.has(map.up);
    player.block = keys.has(map.down);
    player.dash = keys.has(map.dash);
    if (player._attackQueued) {
      player.attack = player._attackQueued;
      player._attackQueued = null;
    }
  }

  function refresh() {
    refreshPlayer(p1, P1_KEYS);
    refreshPlayer(p2, P2_KEYS);
  }

  function onKeyDown(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    // Attacks are edge-triggered and buffered: one press, one move, when it can come out.
    const attackOf = (map) => {
      if (e.code === map.jab || e.code === map.jabAlt) return 'jab';
      if (e.code === map.heavy || e.code === map.heavyAlt) return 'heavy';
      if (e.code === map.kick || e.code === map.kickAlt) return 'kick';
      if (e.code === map.special || e.code === map.specialAlt) return 'special';
      return null;
    };
    const a1 = attackOf(P1_KEYS);
    const a2 = attackOf(P2_KEYS);
    if (a1) p1._attackQueued = a1;
    if (a2) p2._attackQueued = a2;
    refresh();
  }

  function onKeyUp(e) { keys.delete(e.code); refresh(); }

  function onMouseMove(e) {
    const rect = e.target.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }

  function onMouseDown(e) {
    const rect = e.target.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
    mouse.clicked = true;
  }

  function attach(canvas) {
    const add = (target, type, fn, opts) => { target.addEventListener(type, fn, opts); listeners.push([target, type, fn]); };
    add(window, 'keydown', onKeyDown);
    add(window, 'keyup', onKeyUp);
    add(canvas, 'mousemove', onMouseMove);
    add(canvas, 'mousedown', onMouseDown);
  }

  function consumeClick() {
    const c = mouse.clicked;
    mouse.clicked = false;
    return c;
  }

  return { p1, p2, mouse, keys, attach, consumeClick, refresh };
}
