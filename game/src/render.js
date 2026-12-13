// Every pixel is drawn in code on one canvas: the night bamboo grove, the
// keeper and her lantern, the Moon Gate, mist wraiths, the parchment map
// that fills in as you walk, and all screens (title, play, pause, results).
// Explored ground is warm and lit; unexplored ground stays visible but cold
// and dim, so the maze can always be seen while the map still fills.
import { W, H, PANEL, SIDE, BUTTONS, TITLE_BUTTONS, NEXT_BUTTON, COLORS, formatTime, formatClock } from './config.js';
import { cellHash } from './random.js';
import { key } from './maze.js';

export function mazeGeometry(state) {
  const { cols, rows } = state.maze;
  const tile = Math.floor(Math.min(PANEL.w / cols, PANEL.h / rows));
  const w = tile * cols, h = tile * rows;
  return { tile, x: PANEL.x + (PANEL.w - w) / 2, y: PANEL.y + (PANEL.h - h) / 2, w, h };
}

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, { size = 16, color = COLORS.ink, align = 'left', weight = 600, font = FONT, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}
function panel(ctx, x, y, w, h, r = 14) {
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}
function button(ctx, b, label, { primary = false, hover = false } = {}) {
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (primary) { grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(1, '#e8b64c'); }
  else { grad.addColorStop(0, hover ? '#274b5e' : '#1b3a4a'); grad.addColorStop(1, '#122a38'); }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = primary ? '#fff3c4' : COLORS.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, {
    size: primary ? 19 : 15, color: primary ? '#4a3205' : COLORS.ink, align: 'center', weight: 700,
  });
}

// ---------------------------------------------------------------- backdrop
function drawBackdrop(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, state.level.sky[0]);
  grad.addColorStop(1, state.level.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Stars.
  for (let i = 0; i < 90; i++) {
    const x = cellHash(i, 7, 1) * W, y = cellHash(i, 13, 2) * 300;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i * 1.7));
    ctx.fillStyle = `rgba(255,250,220,${0.5 * tw})`;
    ctx.fillRect(x, y, cellHash(i, 3, 3) > 0.85 ? 2.4 : 1.4, 1.4);
  }
  // The moon, top right, with a halo.
  const mx = 1196, my = 44;
  const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
  halo.addColorStop(0, 'rgba(255,244,200,0.5)');
  halo.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 90, my - 90, 180, 180);
  ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#fdf3cf'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220,200,150,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(mx + 9, my + 8, 3.6, 0, Math.PI * 2); ctx.fill();
  // Distant bamboo silhouettes along the bottom edge.
  ctx.fillStyle = 'rgba(6,24,26,0.55)';
  for (let i = 0; i < 46; i++) {
    const x = i * 29 + cellHash(i, 5, 9) * 12;
    const hgt = 46 + cellHash(i, 9, 4) * 70;
    ctx.fillRect(x, H - hgt, 5, hgt);
    for (let s = 1; s < 4; s++) ctx.fillRect(x - 1, H - hgt + (hgt / 4) * s, 7, 2);
  }
}

function drawHeader(ctx, state) {
  text(ctx, '🏮  Lantern of the Bamboo Maze', 24, 34, { size: 27, weight: 800, font: SERIF, color: '#fdf3cf' });
  text(ctx, state.level.name, 24, 64, { size: 15, color: COLORS.inkDim, weight: 600 });
  text(ctx, '3 shards ◆  ·  open the Moon Gate  ·  mind the mist', 1136, 64, { size: 14, color: COLORS.inkDim, align: 'right' });
}

// ------------------------------------------------------------------- maze
function drawFloorCell(ctx, state, gx, gy, px, py, tile) {
  const lit = state.explored.has(key(gx, gy));
  const v = cellHash(gx, gy, 11);
  ctx.fillStyle = lit ? state.level.floorLit : state.level.floorDim;
  ctx.fillRect(px, py, tile, tile);
  // Moss / stone variation.
  ctx.fillStyle = lit ? `rgba(255,240,190,${0.05 + v * 0.07})` : `rgba(160,200,255,${0.03 + v * 0.04})`;
  ctx.beginPath();
  ctx.ellipse(px + tile * (0.25 + v * 0.5), py + tile * (0.3 + cellHash(gx, gy, 12) * 0.4), tile * 0.3, tile * 0.18, v * 3, 0, Math.PI * 2);
  ctx.fill();
  if (lit && cellHash(gx, gy, 13) > 0.72) { // tiny pale flowers on lit ground
    ctx.fillStyle = 'rgba(255,220,235,0.85)';
    const fx = px + tile * (0.2 + v * 0.6), fy = py + tile * 0.75;
    for (let p = 0; p < 5; p++) {
      ctx.beginPath();
      ctx.arc(fx + Math.cos(p * 1.257) * 2.2, fy + Math.sin(p * 1.257) * 2.2, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Footprints: ground you have actually walked glows a little warmer.
  if (state.visited.has(key(gx, gy))) {
    ctx.fillStyle = 'rgba(255,217,122,0.20)';
    ctx.beginPath();
    ctx.arc(px + tile / 2, py + tile / 2, tile * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWallCell(ctx, state, gx, gy, px, py, tile, t) {
  const lit = state.explored.has(key(gx, gy));
  const base = lit ? state.level.wallLit : state.level.wallDim;
  ctx.fillStyle = base;
  rr(ctx, px + 1, py + 1, tile - 2, tile - 2, Math.min(8, tile * 0.22));
  ctx.fill();
  // Bamboo stalks.
  const stalks = 3;
  for (let s = 0; s < stalks; s++) {
    const sx = px + tile * (0.24 + s * 0.26) + (cellHash(gx * 3 + s, gy, 21) - 0.5) * tile * 0.08;
    const sway = Math.sin(t * 0.9 + gx * 0.7 + gy + s) * tile * 0.012;
    ctx.strokeStyle = lit ? 'rgba(190,240,170,0.75)' : 'rgba(120,170,190,0.5)';
    ctx.lineWidth = Math.max(2, tile * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, py + tile - 2);
    ctx.quadraticCurveTo(sx + sway, py + tile * 0.5, sx + sway * 2, py + 3);
    ctx.stroke();
    // Stalk joints.
    ctx.strokeStyle = lit ? 'rgba(30,80,45,0.8)' : 'rgba(16,44,60,0.8)';
    ctx.lineWidth = 1.4;
    for (let j = 1; j < 3; j++) {
      const jy = py + (tile / 3) * j;
      ctx.beginPath(); ctx.moveTo(sx - tile * 0.05, jy); ctx.lineTo(sx + tile * 0.05, jy); ctx.stroke();
    }
    // One leaf per stalk.
    const lx = sx + sway * 2, ly = py + tile * (0.18 + cellHash(gx, gy + s, 22) * 0.2);
    ctx.fillStyle = lit ? 'rgba(140,230,150,0.9)' : 'rgba(90,150,160,0.65)';
    ctx.beginPath();
    ctx.ellipse(lx + tile * 0.13, ly, tile * 0.15, tile * 0.045, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGate(ctx, state, geo, t) {
  const { gate } = state;
  const cx = geo.x + (gate.x + 0.5) * geo.tile;
  const cy = geo.y + (gate.y + 0.5) * geo.tile;
  const s = geo.tile;
  const open = state.shardsGot >= state.level.shards;
  const discovered = state.explored.has(key(gate.x, gate.y));
  // Portal glow.
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.5);
  glow.addColorStop(0, open ? 'rgba(255,240,180,0.85)' : 'rgba(165,243,255,0.35)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s * 1.5, cy - s * 1.5, s * 3, s * 3);
  if (open) { // swirling light inside the arch
    ctx.save();
    ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.08, s * 0.30, s * 0.42, 0, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(255,255,235,${0.5 - i * 0.08})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy + s * 0.08, s * (0.08 + i * 0.07) + Math.sin(t * 2.4 + i) * 1.5, t * 1.5 + i, t * 1.5 + i + 4.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Bamboo arch: two posts, a curved lintel, a moon disc.
  ctx.strokeStyle = '#8a5a2b';
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(3, s * 0.13);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * s * 0.36, cy + s * 0.48);
    ctx.lineTo(cx + side * s * 0.36, cy - s * 0.34);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a06a33';
  ctx.lineWidth = Math.max(3.5, s * 0.15);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.52, cy - s * 0.30);
  ctx.quadraticCurveTo(cx, cy - s * 0.52, cx + s * 0.52, cy - s * 0.30);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.44, cy - s * 0.10);
  ctx.lineTo(cx + s * 0.44, cy - s * 0.10);
  ctx.stroke();
  // Moon disc in the arch.
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.24, s * 0.15, 0, Math.PI * 2);
  ctx.fillStyle = open ? '#fff6cf' : '#cfe8f2'; ctx.fill();
  ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 1.6; ctx.stroke();
  if (!open) { // chains across the doorway
    ctx.strokeStyle = 'rgba(200,210,220,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(cx - s * 0.36, cy - s * 0.02); ctx.lineTo(cx + s * 0.36, cy + s * 0.30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + s * 0.36, cy - s * 0.02); ctx.lineTo(cx - s * 0.36, cy + s * 0.30); ctx.stroke();
    ctx.setLineDash([]);
    // Padlock with the shard count still needed.
    rr(ctx, cx - s * 0.13, cy + s * 0.08, s * 0.26, s * 0.24, 3);
    ctx.fillStyle = '#3a4756'; ctx.fill();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, String(state.level.shards - state.shardsGot), cx, cy + s * 0.20, { size: Math.max(10, s * 0.2), color: COLORS.gold, align: 'center', weight: 800 });
  }
  // EXIT flag, always readable once the gate has been seen.
  if (discovered || open) {
    const fy = cy - s * 0.62 + Math.sin(t * 2) * 1.5;
    rr(ctx, cx - 26, fy - 10, 52, 19, 9);
    ctx.fillStyle = open ? '#ffd97a' : 'rgba(16,42,56,0.92)';
    ctx.fill();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, open ? '✦ EXIT' : '🔒 EXIT', cx, fy, { size: 11.5, color: open ? '#4a3205' : COLORS.gold, align: 'center', weight: 800 });
  }
}

function drawShard(ctx, x, y, s, t, phase) {
  const bob = Math.sin(t * 2.2 + phase) * s * 0.06;
  const glow = ctx.createRadialGradient(x, y + bob, 1, x, y + bob, s * 0.85);
  glow.addColorStop(0, 'rgba(165,243,255,0.75)');
  glow.addColorStop(1, 'rgba(165,243,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - s, y + bob - s, s * 2, s * 2);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(t * 1.4 + phase) * 0.18);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.34); ctx.lineTo(s * 0.20, 0); ctx.lineTo(0, s * 0.38); ctx.lineTo(-s * 0.20, 0);
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -s * 0.34, 0, s * 0.38);
  grad.addColorStop(0, '#eaffff'); grad.addColorStop(0.5, '#7fe3ff'); grad.addColorStop(1, '#2b9fd8');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -s * 0.34); ctx.lineTo(0, s * 0.38);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, state, geo, t) {
  const p = state.player;
  const cx = geo.x + (p.x + 0.5) * geo.tile;
  const cy = geo.y + (p.y + 0.5) * geo.tile;
  const s = geo.tile;
  const walking = p.moving;
  const bob = walking ? Math.abs(Math.sin(t * 11)) * s * 0.05 : Math.sin(t * 2) * s * 0.015;
  // Lantern light pool.
  const flicker = 1 + Math.sin(t * 13) * 0.02 + Math.sin(t * 7.3) * 0.02;
  const pool = ctx.createRadialGradient(cx, cy, s * 0.2, cx, cy, s * 2.6 * flicker);
  pool.addColorStop(0, 'rgba(255,214,120,0.34)');
  pool.addColorStop(0.55, 'rgba(255,190,90,0.14)');
  pool.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = pool;
  ctx.fillRect(cx - s * 2.8, cy - s * 2.8, s * 5.6, s * 5.6);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + s * 0.38, s * 0.30, s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  const invulnBlink = state.invulnT > 0 && Math.floor(t * 10) % 2 === 0;
  ctx.save();
  if (invulnBlink) ctx.globalAlpha = 0.45;
  // Cloak.
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.42 - bob);
  ctx.quadraticCurveTo(cx + s * 0.34, cy - s * 0.05 - bob, cx + s * 0.30, cy + s * 0.38);
  ctx.quadraticCurveTo(cx, cy + s * 0.48, cx - s * 0.30, cy + s * 0.38);
  ctx.quadraticCurveTo(cx - s * 0.34, cy - s * 0.05 - bob, cx, cy - s * 0.42 - bob);
  const cloak = ctx.createLinearGradient(cx, cy - s * 0.45, cx, cy + s * 0.45);
  cloak.addColorStop(0, '#2e8f86'); cloak.addColorStop(1, '#175e5c');
  ctx.fillStyle = cloak; ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  // Sash.
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath(); ctx.moveTo(cx - s * 0.20, cy + s * 0.10 - bob); ctx.lineTo(cx + s * 0.20, cy + s * 0.02 - bob); ctx.stroke();
  // Hood + face.
  ctx.beginPath(); ctx.arc(cx, cy - s * 0.28 - bob, s * 0.21, 0, Math.PI * 2);
  ctx.fillStyle = '#1f6f6a'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx + p.dirX * s * 0.03, cy - s * 0.26 - bob, s * 0.145, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd9b3'; ctx.fill();
  ctx.fillStyle = '#2a2a33';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + p.dirX * s * 0.03 + side * s * 0.055, cy - s * 0.27 - bob, Math.max(1.3, s * 0.028), 0, Math.PI * 2);
    ctx.fill();
  }
  // Leaf hairpin.
  ctx.fillStyle = '#a7e8a0';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.15, cy - s * 0.44 - bob, s * 0.09, s * 0.035, -0.6, 0, Math.PI * 2);
  ctx.fill();
  // Arm + swinging lantern, on the facing side.
  const side = p.dirX < 0 ? -1 : 1;
  const swing = Math.sin(t * (walking ? 7 : 2.2)) * s * 0.05;
  const lx = cx + side * s * 0.40 + swing;
  const ly = cy + s * 0.10 - bob + Math.abs(swing) * 0.4;
  ctx.strokeStyle = '#175e5c'; ctx.lineWidth = Math.max(2.5, s * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + side * s * 0.16, cy - s * 0.02 - bob); ctx.lineTo(lx, ly - s * 0.16); ctx.stroke();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(lx, ly - s * 0.16); ctx.lineTo(lx, ly - s * 0.08); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, s * 0.55);
  lampGlow.addColorStop(0, 'rgba(255,230,160,0.95)');
  lampGlow.addColorStop(1, 'rgba(255,200,90,0)');
  ctx.fillStyle = lampGlow;
  ctx.fillRect(lx - s * 0.55, ly - s * 0.55, s * 1.1, s * 1.1);
  rr(ctx, lx - s * 0.11, ly - s * 0.10, s * 0.22, s * 0.26, s * 0.06);
  ctx.fillStyle = '#ffdf8e'; ctx.fill();
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lx - s * 0.11, ly - s * 0.01); ctx.lineTo(lx + s * 0.11, ly - s * 0.01); ctx.stroke();
  ctx.restore();
  // Flare ring.
  if (state.flareT > 0) {
    const k = 1 - state.flareT / 0.55;
    ctx.beginPath();
    ctx.arc(cx, cy, s * (0.4 + k * 3.1), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,230,160,${0.85 * (1 - k)})`;
    ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.stroke();
  }
}

function drawWraith(ctx, w, geo, t) {
  const cx = geo.x + (w.x + 0.5) * geo.tile;
  const cy = geo.y + (w.y + 0.5) * geo.tile + Math.sin(t * 2.6 + w.phase) * geo.tile * 0.05;
  const s = geo.tile;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, s * 1.1);
  glow.addColorStop(0, 'rgba(150,130,255,0.4)');
  glow.addColorStop(1, 'rgba(150,130,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s * 1.1, cy - s * 1.1, s * 2.2, s * 2.2);
  ctx.save();
  ctx.globalAlpha = w.stun > 0 ? 0.55 : 0.92;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.30, cy + s * 0.34);
  ctx.quadraticCurveTo(cx - s * 0.36, cy - s * 0.30, cx, cy - s * 0.38);
  ctx.quadraticCurveTo(cx + s * 0.36, cy - s * 0.30, cx + s * 0.30, cy + s * 0.34);
  for (let i = 0; i < 4; i++) {
    const wx = cx + s * 0.30 - (i + 0.5) * s * 0.15;
    ctx.quadraticCurveTo(wx, cy + s * (0.46 + Math.sin(t * 6 + i + w.phase) * 0.05), wx - s * 0.075, cy + s * 0.34);
  }
  ctx.closePath();
  const body = ctx.createLinearGradient(cx, cy - s * 0.4, cx, cy + s * 0.45);
  body.addColorStop(0, 'rgba(214,205,255,0.95)');
  body.addColorStop(1, 'rgba(110,90,200,0.75)');
  ctx.fillStyle = body; ctx.fill();
  // Eyes: angry slits, or spirals of stars when stunned.
  if (w.stun > 0) {
    text(ctx, '✦ ✦', cx, cy - s * 0.08, { size: s * 0.22, color: '#4a3205', align: 'center', weight: 800 });
    text(ctx, `stunned ${Math.ceil(w.stun)}s`, cx, cy - s * 0.52, { size: 11, color: '#d6cdff', align: 'center', weight: 700 });
  } else {
    ctx.fillStyle = '#241a4d';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(cx + side * s * 0.13, cy - s * 0.10, s * 0.055, s * 0.10, side * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(cx, cy + s * 0.10, s * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(36,26,77,0.85)'; ctx.fill();
  }
  ctx.restore();
}

function drawMaze(ctx, state, t) {
  const geo = mazeGeometry(state);
  panel(ctx, PANEL.x - 6, PANEL.y - 6, PANEL.w + 12, PANEL.h + 12, 16);
  ctx.save();
  rr(ctx, geo.x, geo.y, geo.w, geo.h, 10);
  ctx.clip();
  for (let gy = 0; gy < state.maze.rows; gy++) {
    for (let gx = 0; gx < state.maze.cols; gx++) {
      const px = geo.x + gx * geo.tile, py = geo.y + gy * geo.tile;
      if (state.maze.wall[gy][gx]) drawWallCell(ctx, state, gx, gy, px, py, geo.tile, t);
      else drawFloorCell(ctx, state, gx, gy, px, py, geo.tile);
    }
  }
  // Hover path preview: dotted route to the clicked/hovered cell.
  if (state.hoverPath && state.hoverPath.length > 1 && state.screen === 'play') {
    ctx.fillStyle = 'rgba(255,240,190,0.85)';
    for (const c of state.hoverPath.slice(1)) {
      ctx.beginPath();
      ctx.arc(geo.x + (c.x + 0.5) * geo.tile, geo.y + (c.y + 0.5) * geo.tile, Math.max(2.2, geo.tile * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
    const last = state.hoverPath[state.hoverPath.length - 1];
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(geo.x + (last.x + 0.5) * geo.tile, geo.y + (last.y + 0.5) * geo.tile, geo.tile * 0.32, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Start marker.
  const sx = geo.x + (state.start.x + 0.5) * geo.tile;
  const sy = geo.y + (state.start.y + 0.5) * geo.tile;
  ctx.strokeStyle = 'rgba(255,217,122,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(sx, sy, geo.tile * 0.34, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'START', sx, sy + geo.tile * 0.52, { size: 10, color: COLORS.gold, align: 'center', weight: 800 });
  // Pickups.
  for (const f of state.fireflies) {
    if (f.taken) continue;
    const fx = geo.x + (f.x + 0.5) * geo.tile + Math.sin(t * 1.8 + f.x * 2.1) * geo.tile * 0.14;
    const fy = geo.y + (f.y + 0.5) * geo.tile + Math.cos(t * 2.3 + f.y * 1.7) * geo.tile * 0.14;
    const pulse = 0.6 + 0.4 * Math.sin(t * 3 + f.x + f.y);
    const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, geo.tile * 0.4);
    g.addColorStop(0, `rgba(255,240,150,${0.85 * pulse})`);
    g.addColorStop(1, 'rgba(255,240,150,0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - geo.tile * 0.4, fy - geo.tile * 0.4, geo.tile * 0.8, geo.tile * 0.8);
    ctx.fillStyle = '#fff6bf';
    ctx.beginPath(); ctx.arc(fx, fy, Math.max(2, geo.tile * 0.06), 0, Math.PI * 2); ctx.fill();
  }
  for (const o of state.oilJars) {
    if (o.taken) continue;
    const ox = geo.x + (o.x + 0.5) * geo.tile, oy = geo.y + (o.y + 0.5) * geo.tile;
    rr(ctx, ox - geo.tile * 0.14, oy - geo.tile * 0.16, geo.tile * 0.28, geo.tile * 0.36, 4);
    ctx.fillStyle = '#e8a33d'; ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, '✦', ox, oy + 1, { size: geo.tile * 0.22, color: '#fff3c4', align: 'center', weight: 800 });
  }
  state.shards.forEach((sh, i) => {
    if (sh.taken) return;
    drawShard(ctx, geo.x + (sh.x + 0.5) * geo.tile, geo.y + (sh.y + 0.5) * geo.tile, geo.tile, t, i * 2.1);
  });
  drawGate(ctx, state, geo, t);
  for (const w of state.wraiths) drawWraith(ctx, w, geo, t);
  drawKeeper(ctx, state, geo, t);
  // Drifting mist banks.
  for (let i = 0; i < 7; i++) {
    const mx = geo.x + ((cellHash(i, 31, 5) * geo.w + t * (6 + i * 2)) % (geo.w + 240)) - 120;
    const my = geo.y + cellHash(i, 37, 6) * geo.h;
    const mist = ctx.createRadialGradient(mx, my, 4, mx, my, 130);
    mist.addColorStop(0, 'rgba(200,225,245,0.10)');
    mist.addColorStop(1, 'rgba(200,225,245,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(mx - 130, my - 70, 260, 140);
  }
  // Compass hint: a small arrow at the keeper pointing to the current goal.
  if (state.screen === 'play') {
    const goal = state.shardsGot >= state.level.shards
      ? state.gate
      : state.shards.filter((s) => !s.taken)
        .sort((a, b) => (Math.abs(a.x - state.player.gx) + Math.abs(a.y - state.player.gy))
          - (Math.abs(b.x - state.player.gx) + Math.abs(b.y - state.player.gy)))[0];
    if (goal) {
      const px = geo.x + (state.player.x + 0.5) * geo.tile;
      const py = geo.y + (state.player.y + 0.5) * geo.tile;
      const angle = Math.atan2(goal.y - state.player.y, goal.x - state.player.x);
      const ax = px + Math.cos(angle) * geo.tile * 0.95;
      const ay = py + Math.sin(angle) * geo.tile * 0.95 + Math.sin(t * 3) * 2;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(9, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fillStyle = state.shardsGot >= state.level.shards ? COLORS.gold : COLORS.shard;
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
  // Wraith-hit flash.
  if (state.hitFlash > 0) {
    ctx.fillStyle = `rgba(140,110,255,${state.hitFlash * 0.35})`;
    rr(ctx, PANEL.x - 6, PANEL.y - 6, PANEL.w + 12, PANEL.h + 12, 16);
    ctx.fill();
  }
  return geo;
}

// --------------------------------------------------------------- sidebar
function drawMinimap(ctx, state) {
  const box = { x: SIDE.x + 24, y: 384, w: SIDE.w - 48, h: 164 };
  text(ctx, '🗺  Map fills as you walk', box.x, box.y - 16, { size: 13.5, color: COLORS.gold, weight: 700 });
  rr(ctx, box.x, box.y, box.w, box.h, 10);
  const grad = ctx.createLinearGradient(box.x, box.y, box.x, box.y + box.h);
  grad.addColorStop(0, COLORS.parchment);
  grad.addColorStop(1, '#e3cd9c');
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = COLORS.parchmentEdge; ctx.lineWidth = 2; ctx.stroke();
  const { cols, rows } = state.maze;
  const cell = Math.min((box.w - 16) / cols, (box.h - 16) / rows);
  const ox = box.x + (box.w - cell * cols) / 2;
  const oy = box.y + (box.h - cell * rows) / 2;
  // Faint blank grid: the part of the grove not yet inked in.
  ctx.fillStyle = 'rgba(160,130,80,0.16)';
  ctx.fillRect(ox, oy, cell * cols, cell * rows);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (!state.explored.has(key(gx, gy))) continue;
      ctx.fillStyle = state.maze.wall[gy][gx] ? '#5d7a4a' : '#f7ecc9';
      ctx.fillRect(ox + gx * cell, oy + gy * cell, cell + 0.5, cell + 0.5);
      if (state.visited.has(key(gx, gy)) && !state.maze.wall[gy][gx]) {
        ctx.fillStyle = 'rgba(201,151,63,0.55)';
        ctx.beginPath();
        ctx.arc(ox + (gx + 0.5) * cell, oy + (gy + 0.5) * cell, Math.max(1.2, cell * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const mark = (c, draw) => draw(ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell);
  for (const sh of state.shards) {
    if (sh.taken || !state.explored.has(key(sh.x, sh.y))) continue;
    mark(sh, (x, y) => {
      ctx.fillStyle = '#1b9fd8';
      ctx.beginPath();
      ctx.moveTo(x, y - cell * 0.42); ctx.lineTo(x + cell * 0.3, y); ctx.lineTo(x, y + cell * 0.42); ctx.lineTo(x - cell * 0.3, y);
      ctx.closePath(); ctx.fill();
    });
  }
  if (state.explored.has(key(state.gate.x, state.gate.y))) {
    mark(state.gate, (x, y) => {
      ctx.fillStyle = state.shardsGot >= state.level.shards ? '#e8a33d' : '#8a5a2b';
      ctx.beginPath(); ctx.arc(x, y, Math.max(3.4, cell * 0.42), 0, Math.PI * 2); ctx.fill();
      text(ctx, 'EXIT', x, y - cell * 0.85, { size: 10, color: '#7a4d12', align: 'center', weight: 800 });
    });
  }
  mark(state.start, (x, y) => {
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, Math.max(2.6, cell * 0.32), 0, Math.PI * 2); ctx.stroke();
  });
  // The keeper, pulsing.
  const px = ox + (state.player.x + 0.5) * cell;
  const py = oy + (state.player.y + 0.5) * cell;
  ctx.fillStyle = '#d84f4f';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.2, cell * 0.36), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  const pct = Math.round((state.explored.size / (cols * rows)) * 100);
  text(ctx, `Explored ${pct}%`, box.x + box.w, box.y - 16, { size: 14.5, color: COLORS.ink, align: 'right', weight: 700 });
}

function drawSidebar(ctx, state, t) {
  panel(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, 16);
  const x = SIDE.x + 24;
  // Objective.
  const need = state.level.shards - state.shardsGot;
  const objective = need > 0
    ? `◆ Find ${need} more moon shard${need > 1 ? 's' : ''}`
    : '✦ Moon Gate open — run for the EXIT!';
  text(ctx, objective, x, SIDE.y + 28, { size: 16, color: need > 0 ? COLORS.shard : COLORS.gold, weight: 800 });
  state.level.blurb.split('\n').forEach((line, i) => {
    text(ctx, line, x, SIDE.y + 52 + i * 17, { size: 12.5, color: COLORS.inkDim, weight: 500 });
  });
  // Timer + steps, big and counted, with par underneath.
  const stat = (sx, label, value, sub, color) => {
    rr(ctx, sx, SIDE.y + 92, 140, 80, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, label, sx + 70, SIDE.y + 110, { size: 12, color: COLORS.inkDim, align: 'center', weight: 700 });
    text(ctx, value, sx + 70, SIDE.y + 138, { size: 29, color, align: 'center', weight: 800 });
    text(ctx, sub, sx + 70, SIDE.y + 159, { size: 11.5, color: COLORS.inkDim, align: 'center', weight: 600 });
  };
  const overTime = state.time > state.level.parSeconds;
  stat(x, '⏱  TIME', formatTime(state.time), `par ${formatClock(state.level.parSeconds)}`, overTime ? COLORS.danger : COLORS.ink);
  stat(x + 152, '👣  STEPS', String(state.steps), `par ${state.parSteps} steps`, state.steps > state.parSteps ? COLORS.danger : COLORS.ink);
  // Shards, fireflies, oil.
  text(ctx, 'Moon shards', x, SIDE.y + 196, { size: 13, color: COLORS.inkDim, weight: 700 });
  for (let i = 0; i < state.level.shards; i++) {
    const cx = x + 118 + i * 34, cy = SIDE.y + 196;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(7, 0); ctx.lineTo(0, 13); ctx.lineTo(-7, 0);
    ctx.closePath();
    if (i < state.shardsGot) { ctx.fillStyle = '#7fe3ff'; ctx.fill(); }
    ctx.strokeStyle = i < state.shardsGot ? '#eaffff' : 'rgba(165,243,255,0.45)';
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }
  text(ctx, `✨ Fireflies  ${state.firefliesGot}/${state.fireflies.length}`, x, SIDE.y + 228, { size: 14.5, weight: 700 });
  text(ctx, `🏺 Lantern oil  ${'✦'.repeat(Math.min(state.oil, 6))}${state.oil > 6 ? ` ×${state.oil}` : ''}`, x + 168, SIDE.y + 228, { size: 14.5, weight: 700, color: COLORS.gold });
  text(ctx, `Score  ${state.score}`, x, SIDE.y + 256, { size: 15, weight: 800, color: COLORS.gold });
  if (state.penalty > 0) {
    text(ctx, `mist penalty +${state.penalty}s`, x + 292, SIDE.y + 256, { size: 12, color: COLORS.danger, align: 'right', weight: 700 });
  }
  drawMinimap(ctx, state);
  // Message line (pickups, locked gate, wraith warnings).
  if (state.message && state.messageT > 0) {
    const alpha = Math.min(1, state.messageT / 0.6);
    rr(ctx, x, 562, SIDE.w - 48, 36, 10);
    ctx.fillStyle = `rgba(255,217,122,${0.16 * alpha})`; ctx.fill();
    ctx.strokeStyle = `rgba(255,217,122,${0.55 * alpha})`; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, state.message, x + (SIDE.w - 48) / 2, 581, { size: state.message.length > 42 ? 11.5 : 13, color: '#ffe9a8', align: 'center', weight: 700, alpha });
  } else {
    text(ctx, 'WASD / arrows walk · click a path to stroll there', x + (SIDE.w - 48) / 2, 574, { size: 12.5, color: COLORS.inkDim, align: 'center', weight: 600 });
    text(ctx, 'Space flare · P pause · R restart · M sound', x + (SIDE.w - 48) / 2, 592, { size: 12.5, color: COLORS.inkDim, align: 'center', weight: 600 });
  }
  for (const b of BUTTONS) {
    const label = b.id === 'sound' && state.muted ? '♪ Sound off [M]' : b.label;
    button(ctx, b, label, { hover: state.hoverButton === b.id });
  }
  void t;
}

// ---------------------------------------------------------------- screens
function drawTitle(ctx, state, t) {
  drawMaze(ctx, state, t);
  ctx.fillStyle = 'rgba(6,18,30,0.62)';
  ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, state);
  text(ctx, '🏮', W / 2, 150 + Math.sin(t * 1.6) * 5, { size: 54, align: 'center' });
  text(ctx, 'Lantern of the Bamboo Maze', W / 2, 212, { size: 52, weight: 800, font: SERIF, color: '#fdf3cf', align: 'center' });
  text(ctx, 'The moon broke over the bamboo grove. Gather its 3 shards in each grove,', W / 2, 254, { size: 18, color: COLORS.ink, align: 'center', weight: 500 });
  text(ctx, 'ink your parchment map as you walk, and slip out of the Moon Gate —', W / 2, 280, { size: 18, color: COLORS.ink, align: 'center', weight: 500 });
  text(ctx, 'timed, step-counted, and one step ahead of the mist wraiths.', W / 2, 306, { size: 18, color: COLORS.ink, align: 'center', weight: 500 });
  const cards = [
    ['◆  3 moon shards', 'unlock the EXIT gate'],
    ['🗺  Map fills in', 'parchment inks as you explore'],
    ['⏱  Timed + counted', 'beat par time & par steps'],
    ['✦  Lantern flare', 'stun wraiths, spend oil wisely'],
  ];
  cards.forEach(([head, sub], i) => {
    const cx = 190 + i * 228;
    panel(ctx, cx, 338, 212, 84, 14);
    text(ctx, head, cx + 106, 366, { size: 17, color: COLORS.gold, align: 'center', weight: 800 });
    text(ctx, sub, cx + 106, 394, { size: 13, color: COLORS.inkDim, align: 'center', weight: 600 });
  });
  for (const b of TITLE_BUTTONS) {
    button(ctx, b, b.label, { primary: b.id === 'start', hover: state.hoverButton === b.id });
  }
  text(ctx, 'Keyboard: WASD / arrows · Space flare · P pause · R restart · M sound     Mouse: click a path and she strolls there', W / 2, 616, { size: 14.5, color: COLORS.inkDim, align: 'center', weight: 600 });
  text(ctx, '3 groves · every maze grown fresh from its seed · no two nights alike', W / 2, 644, { size: 13.5, color: COLORS.inkDim, align: 'center', weight: 500 });
}

function starsFor(state) {
  let stars = 1;
  if (state.time <= state.level.parSeconds) stars++;
  if (state.steps <= state.parSteps) stars++;
  return stars;
}

function drawResults(ctx, state, t, victory) {
  drawMaze(ctx, state, t);
  drawSidebar(ctx, state, t);
  ctx.fillStyle = 'rgba(6,18,30,0.66)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 340, 110, 600, 470, 20);
  text(ctx, victory ? '🌕' : '✦', W / 2, 168, { size: 46, align: 'center' });
  text(ctx, victory ? 'The moon is whole again!' : `${state.level.name.split('·')[1].trim()} — escaped!`, W / 2, 222, { size: 34, weight: 800, font: SERIF, color: '#fdf3cf', align: 'center' });
  const stars = starsFor(state);
  text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), W / 2, 266, { size: 38, color: COLORS.gold, align: 'center', weight: 800 });
  const rows = victory
    ? [
      ['Total time', formatTime(state.totals.time)],
      ['Total steps', String(state.totals.steps)],
      ['Fireflies gathered', `${state.totals.fireflies} ✨`],
      ['Final score', String(state.totals.score)],
    ]
    : [
      ['Time', `${formatTime(state.time)}   (par ${formatClock(state.level.parSeconds)})`],
      ['Steps', `${state.steps}   (par ${state.parSteps})`],
      ['Map explored', `${Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100)}%`],
      ['Fireflies', `${state.firefliesGot}/${state.fireflies.length} ✨`],
      ['Grove score', String(state.score)],
    ];
  rows.forEach(([label, value], i) => {
    const y = 318 + i * 38;
    text(ctx, label, 470, y, { size: 17, color: COLORS.inkDim, weight: 600 });
    text(ctx, value, 810, y, { size: 17, color: COLORS.ink, align: 'right', weight: 800 });
  });
  text(ctx, victory
    ? 'Three groves, three gates, one lantern. The bamboo bows as you pass.'
    : 'The gate sighs shut behind you. Deeper groves are waiting…',
  W / 2, 492, { size: 14.5, color: COLORS.inkDim, align: 'center', weight: 500 });
  button(ctx, NEXT_BUTTON, victory ? '↻  Play again from Grove 1' : `▶  Next: ${state.nextLevelName}`, { primary: true, hover: state.hoverButton === 'next' });
}

function drawPause(ctx, state, t) {
  drawMaze(ctx, state, t);
  drawSidebar(ctx, state, t);
  ctx.fillStyle = 'rgba(6,18,30,0.66)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 170, 500, 380, 20);
  text(ctx, '❚❚  Paused', W / 2, 222, { size: 36, weight: 800, font: SERIF, color: '#fdf3cf', align: 'center' });
  const lines = [
    '◆  Collect 3 moon shards to unchain the Moon Gate (EXIT).',
    '🗺  Your parchment map inks in every path you explore.',
    '⏱  The run is timed and every step is counted — beat par!',
    '✨  Fireflies add score. 🏺 Oil refills your lantern flare.',
    '👻  A mist wraith that touches you adds +5s. Flare (Space)',
    '      stuns wraiths near you for 4 seconds.',
    '🖱  Click any lit path and the keeper strolls there;',
    '      WASD / arrow keys walk step by step.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, 440, 272 + i * 30, { size: 15.5, color: COLORS.ink, weight: 500 });
  });
  text(ctx, 'Press P or click Pause to keep walking', W / 2, 522, { size: 14.5, color: COLORS.gold, align: 'center', weight: 700 });
}

export function draw(ctx, state, t) {
  drawBackdrop(ctx, state, t);
  if (state.screen === 'title') { drawTitle(ctx, state, t); return; }
  drawHeader(ctx, state);
  if (state.screen === 'pause') { drawPause(ctx, state, t); return; }
  if (state.screen === 'complete') { drawResults(ctx, state, t, false); return; }
  if (state.screen === 'victory') { drawResults(ctx, state, t, true); return; }
  drawMaze(ctx, state, t);
  drawSidebar(ctx, state, t);
}
