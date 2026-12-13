// Maze growing and solving. A grove is a grid of wall/floor cells carved by
// a recursive backtracker, then "braided" (a few dead ends opened into
// loops) so a wrong turn is a detour, not a punishment. Shards, fireflies,
// oil and the Moon Gate are placed by true walking distance from the start,
// so the goal is always worth the walk and never next door.
import { makeRng, shuffled } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const DIRS = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

export function growMaze(level, seed) {
  const { cols, rows } = level;
  const rng = makeRng(seed);
  const wall = Array.from({ length: rows }, () => Array(cols).fill(true));
  const stack = [{ x: 1, y: 1 }];
  wall[1][1] = false;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ x: cur.x + d.x * 2, y: cur.y + d.y * 2, mx: cur.x + d.x, my: cur.y + d.y }))
      .filter((c) => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && wall[c.y][c.x]);
    if (!options.length) { stack.pop(); continue; }
    const next = options[Math.floor(rng() * options.length)];
    wall[next.my][next.mx] = false;
    wall[next.y][next.x] = false;
    stack.push({ x: next.x, y: next.y });
  }
  // Braid: open some dead ends into loops.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (wall[y][x]) continue;
      const open = DIRS.filter((d) => !wall[y + d.y][x + d.x]);
      if (open.length !== 1 || rng() > level.braid) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.x, ny = y + d.y;
        return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && wall[ny][nx]
          && !wall[ny + d.y]?.[nx + d.x];
      });
      if (closed.length) {
        const d = closed[Math.floor(rng() * closed.length)];
        wall[y + d.y][x + d.x] = false;
      }
    }
  }
  return { wall, cols, rows, rng };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && !maze.wall[y][x];
}

// Breadth-first distances + parents from one cell. The one solver behind
// click-to-walk, the hover path preview, wraith patrols and par.
export function bfs(maze, from) {
  const dist = new Map([[key(from.x, from.y), 0]]);
  const parent = new Map();
  const queue = [{ x: from.x, y: from.y }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      if (!isFloor(maze, nx, ny) || dist.has(key(nx, ny))) continue;
      dist.set(key(nx, ny), dist.get(key(cur.x, cur.y)) + 1);
      parent.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return { dist, parent };
}

export function pathTo(bfsResult, target) {
  if (!bfsResult.dist.has(key(target.x, target.y))) return null;
  const path = [];
  let cur = { x: target.x, y: target.y };
  while (cur) {
    path.push(cur);
    cur = bfsResult.parent.get(key(cur.x, cur.y));
  }
  return path.reverse();
}

// Lay out a full grove: start, gate, shards, pickups, wraith dens, par.
export function layoutGrove(level, seed) {
  const maze = growMaze(level, seed);
  const rng = maze.rng;
  const start = { x: 1, y: 1 };
  const fromStart = bfs(maze, start);
  const floors = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!maze.wall[y][x]) floors.push({ x, y, d: fromStart.dist.get(key(x, y)) ?? 0 });
    }
  }
  const far = floors.filter((c) => c.d >= 6);
  const byFar = far.slice().sort((a, b) => b.d - a.d);

  // The Moon Gate sits at (one of) the farthest reachable cells.
  const gatePool = byFar.slice(0, Math.max(3, Math.floor(byFar.length * 0.05)));
  const gate = gatePool[Math.floor(rng() * gatePool.length)];

  // Shards: far from the start and spread away from each other and the gate,
  // chosen greedily by walking distance so collecting them tours the grove.
  const taken = new Set([key(start.x, start.y), key(gate.x, gate.y)]);
  const shards = [];
  const candidates = shuffled(far.filter((c) => !taken.has(key(c.x, c.y))), rng);
  while (shards.length < level.shards && candidates.length) {
    let best = null, bestScore = -1;
    for (const c of candidates) {
      if (taken.has(key(c.x, c.y))) continue;
      let nearest = c.d; // distance from start counts too
      for (const s of [...shards, gate]) {
        const d = bfs(maze, s).dist.get(key(c.x, c.y)) ?? 0;
        nearest = Math.min(nearest, d);
      }
      const score = nearest + rng() * 2;
      if (score > bestScore) { bestScore = score; best = c; }
    }
    if (!best) break;
    shards.push({ x: best.x, y: best.y, taken: false });
    taken.add(key(best.x, best.y));
  }

  const scatter = (count, minDist) => {
    const pool = shuffled(floors.filter((c) => c.d >= minDist && !taken.has(key(c.x, c.y))), rng);
    const out = [];
    for (const c of pool) {
      if (out.length >= count) break;
      if (out.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 3)) continue;
      out.push({ x: c.x, y: c.y, taken: false });
      taken.add(key(c.x, c.y));
    }
    return out;
  };
  const fireflies = scatter(level.fireflies, 3);
  const oil = scatter(level.oil, 5);
  const dens = scatter(level.wraiths, 10);

  // Par: shortest honest tour start -> shards (best order) -> gate.
  const stops = [start, ...shards, gate];
  const leg = (a, b) => bfs(maze, a).dist.get(key(b.x, b.y)) ?? 0;
  let tour = Infinity;
  const orders = permutations(shards);
  for (const order of orders) {
    let total = 0, prev = start;
    for (const s of [...order, gate]) { total += leg(prev, s); prev = s; }
    tour = Math.min(tour, total);
  }
  void stops;
  const parSteps = Math.round(tour * level.parFactor);

  return { maze, start, gate, shards, fireflies, oil, dens, parSteps, solution: tour };
}

function permutations(list) {
  if (list.length <= 1) return [list.slice()];
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const rest = list.slice(0, i).concat(list.slice(i + 1));
    for (const tail of permutations(rest)) out.push([list[i], ...tail]);
  }
  return out;
}
