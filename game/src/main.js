// Lantern of the Bamboo Maze — game state and rules.
// Walk the night grove with WASD/arrows or click a path to stroll there;
// collect 3 moon shards to unchain the Moon Gate, ink the parchment map as
// you explore, beat par time and par steps, and flare your lantern to stun
// the mist wraiths. Three groves, each grown fresh from its seed.
import { W, H, LEVELS, BUTTONS, TITLE_BUTTONS, NEXT_BUTTON } from './config.js';
import { layoutGrove, bfs, pathTo, isFloor, key, DIRS } from './maze.js';
import { hashSeed, makeRng } from './random.js';
import { draw, mazeGeometry } from './render.js';
import { ensureAudio, setMuted, isMuted, ambientTick, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261213;

const state = {
  screen: 'title',
  levelIndex: 0,
  level: LEVELS[0],
  maze: null, start: { x: 1, y: 1 }, gate: { x: 1, y: 1 },
  shards: [], fireflies: [], oilJars: [], wraiths: [],
  player: { x: 1, y: 1, gx: 1, gy: 1, dirX: 1, dirY: 0, moving: false },
  explored: new Set(), visited: new Set(),
  pathQueue: [], heldDir: null,
  time: 0, steps: 0, shardsGot: 0, firefliesGot: 0, oil: 3, penalty: 0,
  score: 0, parSteps: 0, started: false,
  message: '', messageT: 0, hoverPath: null, hoverButton: null,
  flareT: 0, hitFlash: 0, invulnT: 0, muted: false,
  totals: { time: 0, steps: 0, fireflies: 0, score: 0 },
  nextLevelName: '',
  rng: makeRng(baseSeed),
};
window.__game = state; // play-test hook; harmless in normal play

function announce(msg) {
  state.message = msg;
  state.messageT = 3.2;
  if (statusEl) statusEl.textContent = msg;
}

function revealAround(gx, gy) {
  const radius = 2.6;
  for (let y = Math.floor(gy - radius); y <= gy + radius; y++) {
    for (let x = Math.floor(gx - radius); x <= gx + radius; x++) {
      if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
      if (Math.hypot(x - gx, y - gy) <= radius) state.explored.add(key(x, y));
    }
  }
}

function computeScore() {
  const exploredPct = state.explored.size / (state.maze.cols * state.maze.rows);
  state.score = Math.max(0, Math.round(
    1000 + state.shardsGot * 250 + state.firefliesGot * 40
    + exploredPct * 300 - state.time * 2 - state.steps * 1.5,
  ));
}

function startLevel(index, seedOffset = 0) {
  state.levelIndex = index;
  state.level = LEVELS[index];
  const seed = hashSeed(`bamboo-${baseSeed}-${index}-${seedOffset}`);
  const grove = layoutGrove(state.level, seed);
  state.maze = grove.maze;
  state.start = grove.start;
  state.gate = grove.gate;
  state.shards = grove.shards;
  state.fireflies = grove.fireflies;
  state.oilJars = grove.oil;
  state.parSteps = grove.parSteps;
  state.wraiths = grove.dens.map((d, i) => ({
    x: d.x, y: d.y, gx: d.x, gy: d.y, tx: d.x, ty: d.y,
    stun: 0, phase: i * 2.4, repath: 0,
  }));
  state.player = { x: grove.start.x, y: grove.start.y, gx: grove.start.x, gy: grove.start.y, dirX: 1, dirY: 0, moving: false };
  state.explored = new Set();
  state.visited = new Set([key(grove.start.x, grove.start.y)]);
  state.pathQueue = [];
  state.heldDir = null;
  state.time = 0; state.steps = 0; state.shardsGot = 0;
  state.firefliesGot = 0; state.oil = 3; state.penalty = 0;
  state.started = false;
  state.hoverPath = null;
  state.flareT = 0; state.hitFlash = 0; state.invulnT = 0;
  state.nextLevelName = LEVELS[index + 1] ? LEVELS[index + 1].name : '';
  revealAround(grove.start.x, grove.start.y);
  computeScore();
}

function beginRun(index) {
  if (index === 0) state.totals = { time: 0, steps: 0, fireflies: 0, score: 0 };
  startLevel(index);
  state.screen = 'play';
  announce(state.level.blurb.replace('\n', ' '));
}

// ------------------------------------------------------------- movement
// The keeper glides cell to cell; a step is counted when she arrives.
// Keyboard holding queues one cell at a time; clicking queues a whole
// shortest path. Any key press cancels a click-stroll.
function queueStep(dir) {
  const p = state.player;
  const from = state.pathQueue.length ? state.pathQueue[state.pathQueue.length - 1] : { x: p.gx, y: p.gy };
  const nx = from.x + dir.x, ny = from.y + dir.y;
  if (!isFloor(state.maze, nx, ny)) {
    if (!state.pathQueue.length) sfx.bump();
    return false;
  }
  if (state.pathQueue.length > 2) return false;
  state.pathQueue.push({ x: nx, y: ny });
  return true;
}

function queuePathTo(cell) {
  const p = state.player;
  const result = bfs(state.maze, { x: p.gx, y: p.gy });
  const path = pathTo(result, cell);
  if (!path || path.length < 2) return;
  state.pathQueue = path.slice(1);
  state.started = true;
}

function arriveAt(gx, gy) {
  state.steps++;
  state.visited.add(key(gx, gy));
  revealAround(gx, gy);
  sfx.step();
  for (const sh of state.shards) {
    if (!sh.taken && sh.x === gx && sh.y === gy) {
      sh.taken = true;
      state.shardsGot++;
      sfx.shard(state.shardsGot - 1);
      if (state.shardsGot >= state.level.shards) {
        sfx.gateOpen();
        announce('✦ The Moon Gate is open — run for the EXIT!');
      } else {
        announce(`◆ Moon shard ${state.shardsGot}/${state.level.shards} — ${state.level.shards - state.shardsGot} to go`);
      }
    }
  }
  for (const f of state.fireflies) {
    if (!f.taken && f.x === gx && f.y === gy) {
      f.taken = true;
      state.firefliesGot++;
      sfx.firefly();
      announce(`✨ Firefly gathered (${state.firefliesGot}/${state.fireflies.length})`);
    }
  }
  for (const o of state.oilJars) {
    if (!o.taken && o.x === gx && o.y === gy) {
      o.taken = true;
      state.oil += 2;
      sfx.oil();
      announce('🏺 Lantern oil +2 — flare ready (Space)');
    }
  }
  if (gx === state.gate.x && gy === state.gate.y) {
    if (state.shardsGot >= state.level.shards) {
      finishLevel();
    } else {
      sfx.locked();
      announce(`🔒 The gate is chained — it needs ${state.level.shards - state.shardsGot} more moon shard(s)`);
      state.pathQueue = [];
    }
  }
  computeScore();
}

function finishLevel() {
  computeScore();
  state.totals.time += state.time;
  state.totals.steps += state.steps;
  state.totals.fireflies += state.firefliesGot;
  state.totals.score += state.score;
  sfx.win();
  state.screen = state.levelIndex >= LEVELS.length - 1 ? 'victory' : 'complete';
  announce(state.screen === 'victory' ? 'The moon is whole again!' : 'Escaped the grove!');
}

function flare() {
  if (state.screen !== 'play') return;
  if (state.oil <= 0) {
    sfx.noOil();
    announce('🏺 No oil left — find an oil jar to flare again');
    return;
  }
  state.oil--;
  state.flareT = 0.55;
  sfx.flare();
  let stunned = 0;
  for (const w of state.wraiths) {
    if (Math.hypot(w.x - state.player.x, w.y - state.player.y) <= 3.2) {
      w.stun = 4;
      stunned++;
    }
  }
  // A flare also inks a wider ring of the map.
  for (let y = state.player.gy - 4; y <= state.player.gy + 4; y++) {
    for (let x = state.player.gx - 4; x <= state.player.gx + 4; x++) {
      if (x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows
        && Math.hypot(x - state.player.gx, y - state.player.gy) <= 4) {
        state.explored.add(key(x, y));
      }
    }
  }
  announce(stunned ? `✦ Flare! ${stunned} wraith${stunned > 1 ? 's' : ''} stunned` : '✦ Flare! The grove blinks awake');
}

// ---------------------------------------------------------------- update
function updateWraith(w, dt) {
  if (w.stun > 0) { w.stun -= dt; return; }
  const speed = 1.55 + state.levelIndex * 0.25; // cells per second
  const dx = w.tx - w.x, dy = w.ty - w.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.02) {
    w.x = w.tx; w.y = w.ty; w.gx = w.tx; w.gy = w.ty;
    // Drift: prefer wandering toward the keeper's half of the grove,
    // sometimes purely at random, always along real paths.
    w.repath -= 1;
    const chase = state.rng() < 0.45;
    const target = chase
      ? { x: state.player.gx, y: state.player.gy }
      : randomFloor();
    const path = pathTo(bfs(state.maze, { x: w.gx, y: w.gy }), target);
    if (path && path.length > 1) { w.tx = path[1].x; w.ty = path[1].y; }
    return;
  }
  const step = Math.min(dist, speed * dt);
  w.x += (dx / dist) * step;
  w.y += (dy / dist) * step;
}

function randomFloor() {
  for (let tries = 0; tries < 40; tries++) {
    const x = 1 + Math.floor(state.rng() * (state.maze.cols - 2));
    const y = 1 + Math.floor(state.rng() * (state.maze.rows - 2));
    if (isFloor(state.maze, x, y)) return { x, y };
  }
  return { x: state.start.x, y: state.start.y };
}

function update(dt) {
  ambientTick(dt);
  if (state.messageT > 0) state.messageT -= dt;
  if (state.flareT > 0) state.flareT -= dt;
  if (state.hitFlash > 0) state.hitFlash = Math.max(0, state.hitFlash - dt * 1.6);
  if (state.invulnT > 0) state.invulnT -= dt;
  if (state.screen !== 'play') return;

  const p = state.player;
  if (state.heldDir && state.pathQueue.length < 2) queueStep(state.heldDir);

  const target = state.pathQueue[0];
  p.moving = Boolean(target);
  if (target) {
    state.started = true;
    const speed = 5.2; // cells per second
    const dx = target.x - p.x, dy = target.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (Math.abs(dx) > 0.01) p.dirX = Math.sign(dx);
    if (Math.abs(dy) > 0.01) p.dirY = Math.sign(dy);
    const step = speed * dt;
    if (dist <= step) {
      p.x = target.x; p.y = target.y;
      p.gx = target.x; p.gy = target.y;
      state.pathQueue.shift();
      arriveAt(p.gx, p.gy);
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
      revealAround(Math.round(p.x), Math.round(p.y));
    }
  }
  if (state.started) {
    state.time += dt;
    if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) computeScore();
  }
  for (const w of state.wraiths) {
    updateWraith(w, dt);
    if (state.invulnT <= 0 && w.stun <= 0
      && Math.hypot(w.x - p.x, w.y - p.y) < 0.55) {
      state.time += 5;
      state.penalty += 5;
      state.invulnT = 3;
      state.hitFlash = 1;
      sfx.wraithHit();
      announce('👻 A mist wraith touched you — +5s! Flare (Space) to stun it');
      // The wraith dissolves back to its den.
      const den = state.wraiths.indexOf(w);
      void den;
      const home = randomFloorFar();
      w.x = home.x; w.y = home.y; w.gx = home.x; w.gy = home.y; w.tx = home.x; w.ty = home.y;
      computeScore();
    }
  }
}

function randomFloorFar() {
  let best = { x: state.gate.x, y: state.gate.y };
  for (let tries = 0; tries < 30; tries++) {
    const c = randomFloor();
    if (Math.abs(c.x - state.player.gx) + Math.abs(c.y - state.player.gy) > 8) return c;
    best = c;
  }
  return best;
}

// ----------------------------------------------------------------- input
const KEY_DIRS = {
  ArrowUp: DIRS[3], KeyW: DIRS[3],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[1], KeyA: DIRS[1],
  ArrowRight: DIRS[0], KeyD: DIRS[0],
};
const heldKeys = new Set();

window.addEventListener('keydown', (event) => {
  ensureAudio();
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    heldKeys.add(event.code);
    if (state.screen === 'play') {
      state.pathQueue = state.pathQueue.slice(0, 1); // keyboard takes over
      state.heldDir = KEY_DIRS[event.code];
      queueStep(state.heldDir);
    }
    return;
  }
  if (event.code === 'Space' || event.code === 'KeyF') {
    event.preventDefault();
    if (state.screen === 'title') beginRun(0);
    else flare();
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.screen === 'play') state.screen = 'pause';
    else if (state.screen === 'pause') state.screen = 'play';
  } else if (event.code === 'KeyR') {
    if (state.screen === 'play' || state.screen === 'pause') beginRun(state.levelIndex);
  } else if (event.code === 'KeyM') {
    toggleSound();
  } else if (event.code === 'Enter') {
    if (state.screen === 'title') beginRun(0);
    else if (state.screen === 'complete') beginRun(state.levelIndex + 1);
    else if (state.screen === 'victory') beginRun(0);
  }
});
window.addEventListener('keyup', (event) => {
  heldKeys.delete(event.code);
  if (KEY_DIRS[event.code] && state.heldDir === KEY_DIRS[event.code]) {
    const still = [...heldKeys].find((code) => KEY_DIRS[code]);
    state.heldDir = still ? KEY_DIRS[still] : null;
  }
});

function toggleSound() {
  ensureAudio();
  state.muted = setMuted(!isMuted());
  announce(state.muted ? '♪ Sound off' : '♪ Sound on');
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * W,
    y: ((event.clientY - rect.top) / rect.height) * H,
  };
}
const inside = (pos, b) => pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h;

function cellAt(pos) {
  const geo = mazeGeometry(state);
  const gx = Math.floor((pos.x - geo.x) / geo.tile);
  const gy = Math.floor((pos.y - geo.y) / geo.tile);
  if (gx < 0 || gy < 0 || gx >= state.maze.cols || gy >= state.maze.rows) return null;
  return { x: gx, y: gy };
}

canvas.addEventListener('mousemove', (event) => {
  const pos = canvasPos(event);
  const buttons = state.screen === 'title' ? TITLE_BUTTONS
    : (state.screen === 'complete' || state.screen === 'victory') ? [NEXT_BUTTON]
      : BUTTONS;
  const hit = buttons.find((b) => inside(pos, b));
  state.hoverButton = hit ? hit.id : null;
  canvas.style.cursor = hit ? 'pointer' : 'default';
  if (state.screen === 'play') {
    const cell = cellAt(pos);
    if (cell && isFloor(state.maze, cell.x, cell.y)) {
      state.hoverPath = pathTo(bfs(state.maze, { x: state.player.gx, y: state.player.gy }), cell);
      canvas.style.cursor = 'pointer';
    } else {
      state.hoverPath = null;
    }
  }
});

canvas.addEventListener('click', (event) => {
  ensureAudio();
  const pos = canvasPos(event);
  if (state.screen === 'title') {
    const hit = TITLE_BUTTONS.find((b) => inside(pos, b));
    if (hit) {
      sfx.click();
      beginRun(hit.id === 'start' ? 0 : Number(hit.id.slice(-1)) - 1);
    }
    return;
  }
  if (state.screen === 'complete' || state.screen === 'victory') {
    if (inside(pos, NEXT_BUTTON)) {
      sfx.click();
      beginRun(state.screen === 'victory' ? 0 : state.levelIndex + 1);
    }
    return;
  }
  const hit = BUTTONS.find((b) => inside(pos, b));
  if (hit) {
    sfx.click();
    if (hit.id === 'flare') flare();
    else if (hit.id === 'restart') beginRun(state.levelIndex);
    else if (hit.id === 'pause') state.screen = state.screen === 'pause' ? 'play' : 'pause';
    else if (hit.id === 'sound') toggleSound();
    return;
  }
  if (state.screen === 'play') {
    const cell = cellAt(pos);
    if (cell && isFloor(state.maze, cell.x, cell.y)) queuePathTo(cell);
  }
});

// ------------------------------------------------- screenshot staging
// ?shot=cover|title|mist|win renders a real, deterministic moment of the
// game (same code paths, staged state) for screenshots/ and play-tests.
function walkAlong(path, collect) {
  for (const cell of path) {
    state.player.x = cell.x; state.player.y = cell.y;
    state.player.gx = cell.x; state.player.gy = cell.y;
    state.visited.add(key(cell.x, cell.y));
    revealAround(cell.x, cell.y);
    state.steps++;
    if (collect) {
      for (const sh of state.shards) {
        if (!sh.taken && sh.x === cell.x && sh.y === cell.y) { sh.taken = true; state.shardsGot++; }
      }
      for (const f of state.fireflies) {
        if (!f.taken && f.x === cell.x && f.y === cell.y) { f.taken = true; state.firefliesGot++; }
      }
    }
  }
}
function routeThrough(stops) {
  let route = [];
  let from = { x: state.player.gx, y: state.player.gy };
  for (const stop of stops) {
    const leg = pathTo(bfs(state.maze, from), stop);
    if (leg) route = route.concat(route.length ? leg.slice(1) : leg);
    from = stop;
  }
  return route;
}

function stageShot(name) {
  if (name === 'title') {
    startLevel(1);
    // Ink a generous part of the grove behind the title.
    const route = routeThrough([...state.shards, state.gate]);
    walkAlong(route.slice(0, Math.floor(route.length * 0.55)), false);
    state.screen = 'title';
    return;
  }
  if (name === 'cover') {
    startLevel(1);
    state.screen = 'play';
    const route = routeThrough([state.shards[0], state.shards[1], state.shards[2]]);
    walkAlong(route.slice(0, Math.floor(route.length * 0.62)), true);
    // Guarantee exactly two shards in hand for the cover story.
    while (state.shardsGot < 2) {
      const sh = state.shards.find((s) => !s.taken);
      if (!sh) break;
      sh.taken = true; state.shardsGot++;
      revealAround(sh.x, sh.y);
    }
    revealAround(state.gate.x, state.gate.y);
    state.time = 83.4;
    state.started = true;
    state.hoverPath = pathTo(
      bfs(state.maze, { x: state.player.gx, y: state.player.gy }),
      state.shards.find((s) => !s.taken) || state.gate,
    );
    announce('◆ Moon shard 2/3 — one to go, then the EXIT');
    computeScore();
    return;
  }
  if (name === 'mist') {
    startLevel(2);
    state.screen = 'play';
    const route = routeThrough([state.shards[0], state.shards[1]]);
    walkAlong(route.slice(0, Math.floor(route.length * 0.8)), true);
    while (state.shardsGot < 3) {
      const sh = state.shards.find((s) => !s.taken);
      if (!sh) break;
      sh.taken = true; state.shardsGot++;
      revealAround(sh.x, sh.y);
    }
    revealAround(state.gate.x, state.gate.y);
    // Both wraiths close in; one just got flared.
    state.wraiths.forEach((w, i) => {
      const spot = route[Math.max(0, route.length - 6 - i * 7)] || state.start;
      w.x = spot.x; w.y = spot.y; w.gx = spot.x; w.gy = spot.y; w.tx = spot.x; w.ty = spot.y;
      if (i === 0) w.stun = 3.2;
    });
    state.flareT = 0.34;
    state.oil = 2;
    state.time = 121.7;
    state.started = true;
    announce('✦ Flare! 1 wraith stunned — the Moon Gate is open!');
    computeScore();
    return;
  }
  if (name === 'win') {
    startLevel(2);
    state.screen = 'play';
    const route = routeThrough([...state.shards, state.gate]);
    walkAlong(route, true);
    state.shardsGot = 3;
    state.time = 132.6;
    state.started = true;
    state.totals = { time: 83.4 + 104.2 + 132.6, steps: state.steps + 231, fireflies: state.firefliesGot + 14, score: 0 };
    computeScore();
    state.totals.score = state.score + 2410;
    state.screen = 'victory';
    return;
  }
  startLevel(0);
  state.screen = 'title';
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
} else {
  startLevel(0);
  state.screen = 'title';
}

// ------------------------------------------------------------------ loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else if (state.messageT > 0) state.messageT = Math.max(state.messageT, 2);
  draw(ctx, state, now / 1000);
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
