// Everything the eye sees: the stands and crowd, the striped pitch with its
// markings, two goals with nets, the players in readable kits, the ball with
// its shadow, and the scoreboard, clock and banners drawn over the top. The
// canvas is scaled to fit the window; the game always draws at 1280x720.
import { BALL_R, GOAL, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W } from './config.js';
import { PHASE_GOAL, PHASE_OVER, PHASE_TITLE } from './world.js';
import { clamp } from './random.js';

const CX = PITCH.x + PITCH.w / 2;
const CY = PITCH.y + PITCH.h / 2;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas, crowd) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  function drawCrowd(state) {
    // Stands: a dark ring around the pitch, dotted with a seeded crowd that
    // jumps when a goal goes in.
    ctx.fillStyle = '#123524';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#0e2c1e';
    ctx.fillRect(8, 8, VIEW_W - 16, VIEW_H - 16);
    const jump = state.crowdJump;
    for (const fan of crowd) {
      const jy = jump > 0 ? -Math.abs(Math.sin(state.time * 14 + fan.phase)) * 9 * jump : 0;
      ctx.fillStyle = fan.color;
      ctx.fillRect(fan.x, fan.y + jy, 5, 5);
    }
    // Advertising boards between the stands and the pitch.
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(PITCH.x - 14, PITCH.y - 26, PITCH.w + 28, 14);
    ctx.fillRect(PITCH.x - 14, PITCH.y + PITCH.h + 12, PITCH.w + 28, 14);
    ctx.fillStyle = '#14532d';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SENJA CUP  •  MAKE.FUN  •  SENJA CUP  •  MAKE.FUN', CX, PITCH.y - 19);
    ctx.fillText('SENJA FC  vs  BIRU FC  •  5-A-SIDE  •  2:00 MATCH', CX, PITCH.y + PITCH.h + 19);
  }

  function drawPitch() {
    // Mown stripes.
    const stripes = 11;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? PITCH.stripeA : PITCH.stripeB;
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = PITCH.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(CX, PITCH.y);
    ctx.lineTo(CX, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CX, CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PITCH.line;
    ctx.beginPath();
    ctx.arc(CX, CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? gx : gx - 150, CY - 130, 150, 260);
      ctx.strokeRect(side === 0 ? gx : gx - 64, CY - 70, 64, 140);
      ctx.beginPath();
      ctx.arc(gx + dir * 150, CY, 70, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
      // Penalty spot and corner arcs.
      ctx.beginPath();
      ctx.arc(gx + dir * 108, CY, 4, 0, Math.PI * 2);
      ctx.fill();
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(gx, cy, 12, side === 0 ? (cy === PITCH.y ? 0 : -Math.PI / 2) : (cy === PITCH.y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === PITCH.y ? Math.PI / 2 : 0) : (cy === PITCH.y ? Math.PI : Math.PI / 2));
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const depth = side === 0 ? -GOAL.depth : GOAL.depth;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + depth), CY - GOAL.h / 2, GOAL.depth, GOAL.h);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(gx + (depth * i) / 4, CY - GOAL.h / 2);
        ctx.lineTo(gx + (depth * i) / 4, CY + GOAL.h / 2);
        ctx.stroke();
      }
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(Math.min(gx, gx + depth), CY - GOAL.h / 2 + (GOAL.h * i) / 6);
        ctx.lineTo(Math.max(gx, gx + depth), CY - GOAL.h / 2 + (GOAL.h * i) / 6);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, CY - GOAL.h / 2);
      ctx.lineTo(gx, CY + GOAL.h / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx, CY - GOAL.h / 2);
      ctx.lineTo(gx + depth, CY - GOAL.h / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(gx, CY + GOAL.h / 2);
      ctx.lineTo(gx + depth, CY + GOAL.h / 2);
      ctx.stroke();
    }
  }

  function drawPlayers(state, controlled) {
    // Shadows first, then bodies sorted by y so nearer players overlap.
    const ordered = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of ordered) {
      const team = TEAMS[p.team];
      const isControlled = controlled === p;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, PLAYER_R * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      // Body: shirt circle, shorts arc, number.
      ctx.fillStyle = team.shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.stroke();
      ctx.fillStyle = team.shorts;
      ctx.beginPath();
      ctx.arc(p.x, p.y + 5, PLAYER_R - 5, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = p.team === 0 ? '#1c2733' : '#0f172a';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.index === 0 ? 1 : p.index + 1), p.x, p.y - 1);
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(p.face) * (PLAYER_R + 5), p.y + Math.sin(p.face) * (PLAYER_R + 5));
      ctx.stroke();
      if (isControlled) {
        // Control ring + stamina bar.
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 7, 0, Math.PI * 2);
        ctx.stroke();
        const w = 44;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(p.x - w / 2, p.y + PLAYER_R + 12, w, 6);
        ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#f97316';
        ctx.fillRect(p.x - w / 2 + 1, p.y + PLAYER_R + 13, (w - 2) * clamp(p.stamina / 100, 0, 1), 4);
      }
      // Ball carrier gets a small marker.
      if (state.ball.owner === p) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y - PLAYER_R - 10, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawBall(state) {
    const b = state.ball;
    const scale = 1 + b.z / 220;
    // Shadow stays on the ground, shrinking as the ball rises.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + BALL_R - 2, BALL_R * (1.1 - Math.min(0.5, b.z / 400)), BALL_R * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - b.z;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_R * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(b.x - 2, by - 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 2, by - 4, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Motion streak when the ball is flying.
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 380) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(b.x - (b.vx / sp) * 26, by - (b.vy / sp) * 26);
      ctx.lineTo(b.x, by);
      ctx.stroke();
    }
  }

  function drawScoreboard(state) {
    const mins = Math.floor(state.clock / 60);
    const secs = Math.floor(state.clock % 60);
    const clock = `${mins}:${String(secs).padStart(2, '0')}`;
    const w = 430;
    const x = (VIEW_W - w) / 2;
    const y = 14;
    ctx.fillStyle = 'rgba(10,20,14,0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 56, 10);
    ctx.fill();
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5a623';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('SENJA', x + 66, y + 28);
    ctx.fillStyle = '#3b82f6';
    ctx.fillText('BIRU', x + w - 66, y + 28);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + w / 2, y + 27);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(clock, x + w / 2, y + 48);
  }

  function drawBanner(state) {
    if (state.phase === PHASE_GOAL && state.lastGoal !== null) {
      const team = TEAMS[state.lastGoal];
      const a = clamp(state.goalFlash, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, VIEW_H / 2 - 74, VIEW_W, 148);
      ctx.fillStyle = team.shirt;
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOAL!', VIEW_W / 2, VIEW_H / 2 - 18);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(`${team.full}  ${state.score[0]} – ${state.score[1]}`, VIEW_W / 2, VIEW_H / 2 + 34);
      ctx.restore();
    }
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,18,11,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5a623';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('SENJA CUP', VIEW_W / 2, 218);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Senja FC  vs  Biru FC  •  5-a-side  •  2:00 a match', VIEW_W / 2, 292);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('WASD / arrows — move   •   Space — pass   •   X or click — shoot', VIEW_W / 2, 348);
    ctx.fillText('Right-click — pass to the cursor   •   Shift — sprint (stamina)', VIEW_W / 2, 378);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press Space or click to kick off', VIEW_W / 2, 448);
    if (best > 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best Senja FC win margin: ${best} goal${best === 1 ? '' : 's'}`, VIEW_W / 2, 500);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,18,11,0.66)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Press P or Space to resume', VIEW_W / 2, VIEW_H / 2 + 28);
  }

  function drawOver(state, best) {
    ctx.fillStyle = 'rgba(6,18,11,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const diff = state.score[0] - state.score[1];
    const headline = diff > 0 ? 'SENJA FC WIN!' : diff < 0 ? 'BIRU FC WIN' : 'DRAW';
    ctx.fillStyle = diff >= 0 ? '#f5a623' : '#3b82f6';
    ctx.font = 'bold 72px system-ui, sans-serif';
    ctx.fillText('FULL TIME', VIEW_W / 2, 210);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(headline, VIEW_W / 2, 292);
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText(`Senja ${state.score[0]}  –  ${state.score[1]} Biru`, VIEW_W / 2, 356);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(`Shots  ${state.shots[0]} – ${state.shots[1]}      Passes ${state.passes}`, VIEW_W / 2, 414);
    if (best > 0) {
      ctx.fillText(`Best Senja FC win margin: ${best} goal${best === 1 ? '' : 's'}`, VIEW_W / 2, 446);
    }
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press R or Space for a rematch', VIEW_W / 2, 512);
  }

  function drawHint(screen) {
    if (screen !== SCREEN_PLAY) return;
    ctx.fillStyle = 'rgba(248,250,252,0.75)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move  •  Space pass  •  X / click shoot  •  Shift sprint  •  P pause', 20, VIEW_H - 16);
  }

  return {
    draw(state, screen, best, controlled) {
      const scale = Math.min(canvas.width / VIEW_W, canvas.height / VIEW_H);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawCrowd(state);
      drawPitch();
      drawGoals();
      drawPlayers(state, controlled);
      drawBall(state);
      drawScoreboard(state);
      drawBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawOver(state, best);
      drawHint(screen);
    },
  };
}
