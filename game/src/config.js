// Senja Cup constants: pitch, teams, timing and tuning. One place for every
// number the world and the renderer share, so a tweak lands in both.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PITCH = {
  x: 90,
  y: 110,
  w: 1100,
  h: 540,
  line: '#e8f3e4',
  stripeA: '#2f9e44',
  stripeB: '#2b8f3d',
};

export const GOAL = { w: 26, h: 150, depth: 26 };

export const MATCH_SECONDS = 120;
export const GOAL_PAUSE = 2.6;

export const PLAYER_R = 13;
export const BALL_R = 8;

export const TEAMS = [
  {
    id: 0,
    name: 'SENJA',
    full: 'Senja FC',
    shirt: '#f5a623',
    shorts: '#1c2733',
    socks: '#f5a623',
    attacksRight: true,
    home: true,
  },
  {
    id: 1,
    name: 'BIRU',
    full: 'Biru FC',
    shirt: '#3b82f6',
    shorts: '#f1f5f9',
    socks: '#3b82f6',
    attacksRight: false,
    home: false,
  },
];

// Formation spots as fractions of the pitch, from the team's own goal outward.
// Index 0 is the goalkeeper, 1..4 are outfield players.
export const FORMATION = [
  { x: 0.04, y: 0.5 },
  { x: 0.28, y: 0.22 },
  { x: 0.28, y: 0.78 },
  { x: 0.55, y: 0.35 },
  { x: 0.55, y: 0.65 },
];

export const TUNING = {
  playerSpeed: 235,
  sprintSpeed: 320,
  sprintDrain: 34,
  staminaRegen: 16,
  staminaKickCost: 6,
  accel: 1900,
  friction: 2.6,
  ballFriction: 1.15,
  ballMaxSpeed: 900,
  passSpeed: 520,
  shootSpeed: 780,
  trapRadius: 26,
  stealRadius: 20,
  stealCooldown: 0.55,
  gkReach: 44,
  aiReact: 0.12,
};

export const STEP = 1 / 60;
export const BEST_KEY = 'senja-cup-best';
