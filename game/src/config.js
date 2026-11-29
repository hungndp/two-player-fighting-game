// config.js — every tunable number and every fighter / move definition.
// One job: data. No drawing, no input, no sound lives here.
export const VIEW = { width: 960, height: 540 };
export const GROUND_Y = 452;
export const ARENA = { left: 60, right: 900 };
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const STEP = 1 / 60;

// A move: how long before it can hit (startup), how long it stays out (active),
// how long you are stuck after it (recovery), its reach, damage and knockback.
export const MOVES = {
  jab:     { startup: 4,  active: 3,  recovery: 8,  range: 62,  damage: 5,  knock: 2,  hitstop: 3,  name: 'Jab' },
  heavy:   { startup: 12, active: 4,  recovery: 18, range: 78,  damage: 12, knock: 9,  hitstop: 6,  name: 'Heavy' },
  kick:    { startup: 8,  active: 4,  recovery: 13, range: 96,  damage: 9,  knock: 6,  hitstop: 5,  name: 'Kick' },
  special: { startup: 16, active: 6,  recovery: 22, range: 120, damage: 15, knock: 12, hitstop: 8,  name: 'Special' },
};

// Fighters: distinct silhouette (height/width/build), colours, speed and power.
// Names, looks and moves are original — no commercial characters.
export const FIGHTERS = [
  {
    id: 'kira',
    name: 'KIRA EMBER',
    title: 'The Spark Fist',
    height: 118, width: 46, build: 'slim',
    speed: 3.4, jump: 13.5, power: 1.0,
    skin: '#f2c19b', hair: '#ff5a1f', top: '#d92626', pants: '#2b2b3a',
    accent: '#ffb347', specialName: 'Ember Rush',
    bio: 'Fast fists, fastest feet. Her jab chains into anything.',
  },
  {
    id: 'bram',
    name: 'BRAM STONEHOLD',
    title: 'The Mountain',
    height: 132, width: 66, build: 'bulky',
    speed: 2.2, jump: 11.5, power: 1.35,
    skin: '#c98d5f', hair: '#4a2f1d', top: '#1f7a6d', pants: '#3a2e22',
    accent: '#7fe0c3', specialName: 'Boulder Slam',
    bio: 'Slow, huge, and every hit hurts twice. Block or run.',
  },
  {
    id: 'vex',
    name: 'VEX NIGHTSHADE',
    title: 'The Long Shadow',
    height: 128, width: 42, build: 'tall',
    speed: 3.0, jump: 14.5, power: 0.9,
    skin: '#e8c8d8', hair: '#7b2ff7', top: '#3d1a6e', pants: '#1c1030',
    accent: '#c77dff', specialName: 'Shadow Lunge',
    bio: 'Longest reach in the arena. Her kick out-ranges everyone.',
  },
];

export function fighterById(id) {
  return FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0];
}

// Reach multiplier per fighter: Vex's kick is longer, Bram's heavy is bigger.
export function moveRange(fighter, moveKey) {
  const base = MOVES[moveKey].range;
  if (moveKey === 'kick' && fighter.id === 'vex') return base + 26;
  if (moveKey === 'heavy' && fighter.id === 'bram') return base + 18;
  if (moveKey === 'jab' && fighter.id === 'kira') return base + 8;
  return base;
}

export function moveDamage(fighter, moveKey) {
  return Math.round(MOVES[moveKey].damage * fighter.power);
}
