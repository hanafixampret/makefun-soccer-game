// Staged scenes for screenshots: ?shot=start|play|goal|end (with &seed=N)
// arranges a fixed, readable moment, then main.js paints it twice and sets
// window.__shotReady. These are renders of the real game state, never edits.
import { PHASE_GOAL, PHASE_OVER, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { GOAL, PITCH } from './config.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

export function stageShot(name, world) {
  const s = world.state;
  if (name === 'start') {
    world.toTitle();
    return { screen: SCREEN_TITLE, best: 2 };
  }
  if (name === 'play') {
    world.reset();
    // A mid-attack freeze: Senja's number 4 dribbles up the right wing with
    // the ball, Biru's presser closing in, the keeper set.
    const p4 = s.players.find((p) => p.team === 0 && p.index === 3);
    const p5 = s.players.find((p) => p.team === 0 && p.index === 4);
    const foe = s.players.find((p) => p.team === 1 && p.index === 2);
    p4.x = CX + 190;
    p4.y = CY - 120;
    p4.face = 0;
    p5.x = CX + 60;
    p5.y = CY + 140;
    foe.x = CX + 130;
    foe.y = CY - 90;
    s.ball.owner = p4;
    s.ball.x = p4.x + 22;
    s.ball.y = p4.y;
    s.clock = 74;
    s.score = [1, 0];
    s.phase = PHASE_PLAY;
    return { screen: SCREEN_PLAY, best: 2 };
  }
  if (name === 'goal') {
    world.reset();
    // The moment after Senja score: ball in the net, GOAL! banner up, crowd jumping.
    s.score = [2, 1];
    s.lastGoal = 0;
    s.phase = PHASE_GOAL;
    s.goalTimer = 2.2;
    s.goalFlash = 1;
    s.crowdJump = 1;
    s.ball.x = PITCH.x + PITCH.w + GOAL.depth - 6;
    s.ball.y = CY + 18;
    s.ball.owner = null;
    const scorer = s.players.find((p) => p.team === 0 && p.index === 3);
    scorer.x = CX + 300;
    scorer.y = CY - 60;
    s.clock = 41;
    return { screen: SCREEN_PLAY, best: 2 };
  }
  if (name === 'end') {
    world.reset();
    s.score = [3, 1];
    s.shots = [9, 5];
    s.passes = 14;
    s.clock = 0;
    s.phase = PHASE_OVER;
    return { screen: SCREEN_OVER, best: 2 };
  }
  world.toTitle();
  return { screen: SCREEN_TITLE, best: 0 };
}
