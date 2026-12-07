// The match itself: players, ball, clock, goals and the simple AI that drives
// both teams. The human owns the outfield player nearest the ball on Senja FC;
// everyone else plays a role: hold a formation spot, chase the ball when
// nearest, press the carrier, or guard the goal. A goal pauses the match for a
// celebration, then a kickoff resets the players to their spots.
import { BALL_R, FORMATION, GOAL, MATCH_SECONDS, GOAL_PAUSE, PITCH, PLAYER_R, TEAMS, TUNING } from './config.js';
import { ACTION_PASS, ACTION_SHOOT } from './input.js';
import { angleTo, clamp, dist, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_STEAL = 4;

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

function makePlayer(team, index, rng) {
  const spot = FORMATION[index];
  const x = team.attacksRight
    ? PITCH.x + spot.x * PITCH.w
    : PITCH.x + (1 - spot.x) * PITCH.w;
  const y = PITCH.y + spot.y * PITCH.h;
  return {
    team: team.id,
    index,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    stamina: 100,
    stealAt: -9,
    wobble: range(rng, 0, Math.PI * 2),
    face: team.attacksRight ? 0 : Math.PI,
  };
}

export function createWorld(rng) {
  const state = {
    phase: PHASE_TITLE,
    players: [],
    ball: { x: CX, y: CY, vx: 0, vy: 0, z: 0, vz: 0, owner: null },
    score: [0, 0],
    clock: MATCH_SECONDS,
    goalTimer: 0,
    lastGoal: null,
    goalFlash: 0,
    crowdJump: 0,
    controlled: 3,
    time: 0,
    shots: [0, 0],
    passes: 0,
    seed: 0,
  };

  for (const team of TEAMS) {
    for (let i = 0; i < 5; i++) state.players.push(makePlayer(team, i, rng));
  }

  function teamPlayers(teamId) {
    return state.players.filter((p) => p.team === teamId);
  }

  function resetPositions(kickoffTeam) {
    for (const p of state.players) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.stamina = 100;
    }
    state.ball.x = CX;
    state.ball.y = CY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.ball.owner = null;
    // The kickoff team starts a foot behind the ball, facing the attack.
    const kick = teamPlayers(kickoffTeam)[3];
    kick.x = CX + (TEAMS[kickoffTeam].attacksRight ? -26 : 26);
    kick.y = CY;
    kick.face = TEAMS[kickoffTeam].attacksRight ? 0 : Math.PI;
    state.controlled = 3;
  }

  function goalMouth(teamId) {
    // The goal a team defends: team 0 defends the left goal, team 1 the right.
    return teamId === 0 ? PITCH.x : PITCH.x + PITCH.w;
  }

  function attackGoal(teamId) {
    return teamId === 0 ? PITCH.x + PITCH.w : PITCH.x;
  }

  function nearestOutfield(teamId, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of teamPlayers(teamId)) {
      if (p.index === 0) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function kickBall(from, angle, speed, lift) {
    const b = state.ball;
    b.vx = Math.cos(angle) * speed;
    b.vy = Math.sin(angle) * speed;
    b.z = 0;
    b.vz = lift;
    b.owner = null;
  }

  function passBall(player) {
    const mates = teamPlayers(player.team).filter((p) => p !== player && p.index !== 0);
    // Best mate: ahead of the carrier, in the direction the carrier faces.
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const d = dist(player.x, player.y, m.x, m.y);
      const a = angleTo(player.x, player.y, m.x, m.y);
      const ahead = Math.cos(a - player.face);
      const score = ahead * 2 - d / 400;
      if (score > bestScore) {
        bestScore = score;
        best = m;
      }
    }
    if (!best) return false;
    const lead = 0.25;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const a = angleTo(state.ball.x, state.ball.y, tx, ty);
    const d = dist(state.ball.x, state.ball.y, tx, ty);
    kickBall(player, a, Math.min(TUNING.passSpeed, 300 + d * 0.9), 0);
    state.passes += 1;
    return true;
  }

  function shootBall(player, targetX, targetY) {
    const a = angleTo(state.ball.x, state.ball.y, targetX, targetY);
    const d = dist(state.ball.x, state.ball.y, targetX, targetY);
    const speed = Math.min(TUNING.shootSpeed, 520 + d * 0.55);
    kickBall(player, a, speed, range(rng, 140, 260));
    state.shots[player.team] += 1;
  }

  function goalTarget(player) {
    const gx = attackGoal(player.team);
    const spread = (GOAL.h / 2 - 14) * (rng() - 0.5) * 2;
    return { x: gx, y: CY + spread };
  }

  function movePlayer(p, tx, ty, dt, speedScale) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) {
      p.vx *= 0.8;
      p.vy *= 0.8;
      return;
    }
    const speed = TUNING.playerSpeed * (speedScale ?? 1);
    const want = Math.min(speed, (d / dt) * 0.5 + 60);
    const ax = (dx / d) * TUNING.accel;
    const ay = (dy / d) * TUNING.accel;
    p.vx += ax * dt;
    p.vy += ay * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > want) {
      p.vx = (p.vx / sp) * want;
      p.vy = (p.vy / sp) * want;
    }
    p.face = Math.atan2(p.vy, p.vx);
  }

  function stepPlayer(p, dt) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
    p.y = clamp(p.y, PITCH.y - 6, PITCH.y + PITCH.h + 6);
    // Keep players out of the goal mouths they do not own, and out of the net.
    if (p.x < PITCH.x && Math.abs(p.y - CY) < GOAL.h / 2) p.x = PITCH.x;
    if (p.x > PITCH.x + PITCH.w && Math.abs(p.y - CY) < GOAL.h / 2) p.x = PITCH.x + PITCH.w;
  }

  function separatePlayers(dt) {
    const ps = state.players;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i];
        const b = ps[j];
        const d = dist(a.x, a.y, b.x, b.y);
        const min = PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = ((min - d) / 2) * (dt * 60);
          const nx = (b.x - a.x) / d;
          const ny = (b.y - a.y) / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function aiPlayer(p, dt) {
    const b = state.ball;
    const team = TEAMS[p.team];
    const mates = teamPlayers(p.team);
    const carrier = b.owner;
    const myTeamHasBall = carrier !== null && carrier.team === p.team;
    const oppHasBall = carrier !== null && carrier.team !== p.team;

    if (p.index === 0) {
      // Goalkeeper: shuffle along the goal line, track the ball, rush loose balls.
      const gx = goalMouth(p.team) + (p.team === 0 ? 14 : -14);
      const loose = carrier === null && dist(b.x, b.y, gx, CY) < 190;
      if (loose) {
        movePlayer(p, b.x, b.y, dt, 1.15);
      } else {
        const ty = clamp(b.y, CY - GOAL.h / 2 + 10, CY + GOAL.h / 2 - 10);
        movePlayer(p, gx, CY + (ty - CY) * 0.55, dt, 0.9);
      }
      return;
    }

    if (carrier === p) {
      // Carrier dribbles toward the goal, away from the nearest opponent.
      const gx = attackGoal(p.team);
      let tx = gx;
      let ty = CY;
      const foes = teamPlayers(1 - p.team);
      let nearestFoe = null;
      let nd = Infinity;
      for (const f of foes) {
        const d = dist(p.x, p.y, f.x, f.y);
        if (d < nd) {
          nd = d;
          nearestFoe = f;
        }
      }
      if (nearestFoe && nd < 90) {
        const away = angleTo(nearestFoe.x, nearestFoe.y, p.x, p.y);
        tx = p.x + Math.cos(away) * 120 + (team.attacksRight ? 80 : -80);
        ty = clamp(p.y + Math.sin(away) * 120, PITCH.y + 30, PITCH.y + PITCH.h - 30);
      }
      // Shoot when close and roughly central; pass when a presser is on top.
      const goalD = Math.abs(gx - p.x);
      if (goalD < 260 && Math.abs(p.y - CY) < 150) {
        const t = goalTarget(p);
        shootBall(p, t.x, t.y);
        return;
      }
      if (nearestFoe && nd < 46 && rng() < 0.35) {
        passBall(p);
        return;
      }
      movePlayer(p, tx, ty, dt, 1);
      return;
    }

    if (myTeamHasBall) {
      // Support: drift to an open spot ahead of the carrier.
      const dir = team.attacksRight ? 1 : -1;
      const tx = clamp(p.homeX + dir * 70 + Math.sin(state.time * 0.7 + p.wobble) * 26, PITCH.x + 20, PITCH.x + PITCH.w - 20);
      const ty = clamp(p.homeY + Math.cos(state.time * 0.5 + p.wobble) * 30, PITCH.y + 20, PITCH.y + PITCH.h - 20);
      movePlayer(p, tx, ty, dt, 0.85);
      return;
    }

    if (oppHasBall) {
      // Press: the nearest outfield player hunts the carrier, the rest mark.
      const nearest = nearestOutfield(p.team, b.x, b.y);
      if (nearest === p) {
        movePlayer(p, b.x, b.y, dt, 1.08);
      } else {
        const mark = teamPlayers(1 - p.team).find((m) => m.index === p.index) ?? carrier;
        const mx = mark.x + (mark.x - b.x) * 0.12;
        const my = mark.y + (mark.y - b.y) * 0.12;
        movePlayer(p, clamp(mx, PITCH.x + 16, PITCH.x + PITCH.w - 16), clamp(my, PITCH.y + 16, PITCH.y + PITCH.h - 16), dt, 0.9);
      }
      return;
    }

    // Loose ball: the nearest chases it, the rest hold shape.
    const nearest = nearestOutfield(p.team, b.x, b.y);
    if (nearest === p) movePlayer(p, b.x, b.y, dt, 1.12);
    else movePlayer(p, p.homeX, p.homeY, dt, 0.8);
  }

  function stealCheck(dt) {
    const b = state.ball;
    if (b.owner === null) return 0;
    const carrier = b.owner;
    let events = 0;
    for (const p of state.players) {
      if (p.team === carrier.team || p === carrier) continue;
      if (state.time - p.stealAt < TUNING.stealCooldown) continue;
      if (dist(p.x, p.y, b.x, b.y) < TUNING.stealRadius + PLAYER_R * 0.6) {
        p.stealAt = state.time;
        b.owner = p;
        b.vx = p.vx * 0.4;
        b.vy = p.vy * 0.4;
        events |= EVENT_STEAL;
      }
    }
    return events;
  }

  function stepBall(dt) {
    const b = state.ball;
    if (b.owner) {
      const o = b.owner;
      b.x = o.x + Math.cos(o.face) * (PLAYER_R + BALL_R + 2);
      b.y = o.y + Math.sin(o.face) * (PLAYER_R + BALL_R + 2);
      b.vx = 0;
      b.vy = 0;
      b.z = 0;
      return 0;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.z > 0 || b.vz > 0) {
      b.z += b.vz * dt;
      b.vz -= 520 * dt;
      if (b.z <= 0) {
        b.z = 0;
        b.vz = 0;
      }
    }
    const f = Math.exp(-TUNING.ballFriction * dt);
    b.vx *= f;
    b.vy *= f;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > TUNING.ballMaxSpeed) {
      b.vx = (b.vx / sp) * TUNING.ballMaxSpeed;
      b.vy = (b.vy / sp) * TUNING.ballMaxSpeed;
    }

    // Goal: the ball crosses a goal line inside the mouth while under the bar.
    const inMouth = Math.abs(b.y - CY) < GOAL.h / 2 - 4;
    const underBar = b.z < 70;
    if (underBar) {
      if (b.x < PITCH.x - GOAL.depth && inMouth) return scoreGoal(1);
      if (b.x > PITCH.x + PITCH.w + GOAL.depth && inMouth) return scoreGoal(0);
    }
    // Walls and posts: bounce, except through the mouth.
    if (b.x < PITCH.x + BALL_R) {
      if (inMouth && underBar) {
        // Inside the net's side channel: let it travel to the back.
        if (b.x < PITCH.x - GOAL.depth + 4) b.vx = Math.abs(b.vx) * 0.4;
      } else {
        b.x = PITCH.x + BALL_R;
        b.vx = Math.abs(b.vx) * 0.62;
      }
    }
    if (b.x > PITCH.x + PITCH.w - BALL_R) {
      if (inMouth && underBar) {
        if (b.x > PITCH.x + PITCH.w + GOAL.depth - 4) b.vx = -Math.abs(b.vx) * 0.4;
      } else {
        b.x = PITCH.x + PITCH.w - BALL_R;
        b.vx = -Math.abs(b.vx) * 0.62;
      }
    }
    if (b.y < PITCH.y + BALL_R) {
      b.y = PITCH.y + BALL_R;
      b.vy = Math.abs(b.vy) * 0.62;
    }
    if (b.y > PITCH.y + PITCH.h - BALL_R) {
      b.y = PITCH.y + PITCH.h - BALL_R;
      b.vy = -Math.abs(b.vy) * 0.62;
    }
    // A slow ball near a player is trapped.
    if (sp < 260) {
      for (const p of state.players) {
        if (dist(p.x, p.y, b.x, b.y) < TUNING.trapRadius) {
          b.owner = p;
          b.vx = 0;
          b.vy = 0;
          break;
        }
      }
    }
    return 0;
  }

  function scoreGoal(teamId) {
    state.score[teamId] += 1;
    state.lastGoal = teamId;
    state.phase = PHASE_GOAL;
    state.goalTimer = GOAL_PAUSE;
    state.goalFlash = 1;
    state.crowdJump = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return EVENT_GOAL;
  }

  function humanControl(p, input, dt, actions) {
    const dir = input.direction();
    const sprinting = input.sprinting() && p.stamina > 1 && (dir.x !== 0 || dir.y !== 0);
    const speed = sprinting ? TUNING.sprintSpeed : TUNING.playerSpeed;
    if (sprinting) p.stamina = Math.max(0, p.stamina - TUNING.sprintDrain * dt);
    else p.stamina = Math.min(100, p.stamina + TUNING.staminaRegen * dt);
    p.vx += dir.x * TUNING.accel * dt;
    p.vy += dir.y * TUNING.accel * dt;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > speed) {
      p.vx = (p.vx / sp) * speed;
      p.vy = (p.vy / sp) * speed;
    }
    if (dir.x !== 0 || dir.y !== 0) p.face = Math.atan2(dir.y, dir.x);
    if (sp < 8) {
      p.vx *= 0.86;
      p.vy *= 0.86;
    }

    const click = input.takeClick();
    const rightClick = input.takeRightClick();
    const hasBall = state.ball.owner === p;
    if (hasBall) {
      if (actions & ACTION_PASS || rightClick) {
        if (rightClick) {
          const a = angleTo(state.ball.x, state.ball.y, rightClick.x, rightClick.y);
          kickBall(p, a, TUNING.passSpeed, 0);
          state.passes += 1;
        } else {
          passBall(p);
        }
        p.stamina = Math.max(0, p.stamina - TUNING.staminaKickCost);
      } else if (actions & ACTION_SHOOT || click) {
        if (click) shootBall(p, click.x, click.y);
        else {
          const t = goalTarget(p);
          shootBall(p, t.x, t.y);
        }
        p.stamina = Math.max(0, p.stamina - TUNING.staminaKickCost);
      }
    }
    return actions;
  }

  function switchControl() {
    const b = state.ball;
    if (b.owner && b.owner.team === 0 && b.owner.index !== 0) {
      state.controlled = b.owner.index;
      return;
    }
    const nearest = nearestOutfield(0, b.x, b.y);
    if (nearest) state.controlled = nearest.index;
  }

  return {
    state,
    reset() {
      state.score = [0, 0];
      state.clock = MATCH_SECONDS;
      state.goalTimer = 0;
      state.lastGoal = null;
      state.goalFlash = 0;
      state.crowdJump = 0;
      state.passes = 0;
      state.shots = [0, 0];
      state.time = 0;
      resetPositions(0);
      state.phase = PHASE_PLAY;
    },
    toTitle() {
      resetPositions(0);
      state.phase = PHASE_TITLE;
      state.clock = MATCH_SECONDS;
      state.score = [0, 0];
    },
    step(dt, input, autoplay, actions) {
      state.time += dt;
      if (state.phase === PHASE_GOAL) {
        state.goalTimer -= dt;
        state.goalFlash = Math.max(0, state.goalFlash - dt * 0.45);
        state.crowdJump = Math.max(0, state.crowdJump - dt * 0.5);
        for (const p of state.players) {
          // Celebration: the scorers bounce toward the corner, the rest walk back.
          if (state.lastGoal !== null && p.team === state.lastGoal && p.index !== 0) {
            const dir = TEAMS[state.lastGoal].attacksRight ? 1 : -1;
            movePlayer(p, PITCH.x + PITCH.w / 2 + dir * 320, CY + Math.sin(p.wobble) * 90, dt, 0.7);
          }
          stepPlayer(p, dt);
        }
        if (state.goalTimer <= 0) {
          resetPositions(state.lastGoal === 0 ? 1 : 0);
          state.phase = PHASE_PLAY;
        }
        return 0;
      }
      if (state.phase !== PHASE_PLAY) return 0;

      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = PHASE_OVER;
        return EVENT_OVER;
      }

      let events = 0;
      switchControl();
      const controlled = state.players.find((p) => p.team === 0 && p.index === state.controlled);
      for (const p of state.players) {
        const isHuman = !autoplay && p === controlled;
        if (isHuman) humanControl(p, input, dt, actions);
        else aiPlayer(p, dt);
        stepPlayer(p, dt);
      }
      separatePlayers(dt);
      events |= stepBall(dt);
      events |= stealCheck(dt);
      if (state.phase === PHASE_GOAL) events |= EVENT_GOAL;
      return events;
    },
    controlledPlayer() {
      return state.players.find((p) => p.team === 0 && p.index === state.controlled);
    },
  };
}
