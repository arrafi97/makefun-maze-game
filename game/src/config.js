// Lantern of the Bamboo Maze — shared constants: canvas, levels, palette, UI rects.
export const W = 1280;
export const H = 720;

// The maze panel (left) and the parchment sidebar (right).
export const PANEL = { x: 24, y: 86, w: 872, h: 610 };
export const SIDE = { x: 916, y: 86, w: 340, h: 610 };

// Three groves, each bigger, darker and more haunted than the last.
// parFactor scales the shortest honest route (start -> every shard -> gate)
// into the par step count; parSeconds is the matching par time.
export const LEVELS = [
  {
    name: 'Grove 1 · Bamboo Hollow',
    cols: 17, rows: 13, shards: 3, fireflies: 8, oil: 2, wraiths: 0,
    braid: 0.10, parFactor: 1.35, parSeconds: 75,
    sky: ['#0b1e33', '#123a3a'], floorLit: '#3f6b4a', floorDim: '#1d3247',
    wallLit: '#2e7d4f', wallDim: '#17384a', accent: '#ffd97a',
    blurb: 'Learn the lantern: 3 moon shards,\nthen reach the Moon Gate.',
  },
  {
    name: 'Grove 2 · Misty Riverbend',
    cols: 21, rows: 15, shards: 3, fireflies: 10, oil: 3, wraiths: 1,
    braid: 0.08, parFactor: 1.30, parSeconds: 110,
    sky: ['#0a1830', '#173a4d'], floorLit: '#3a6b57', floorDim: '#1b2f47',
    wallLit: '#2b7a5c', wallDim: '#16344a', accent: '#9fe8ff',
    blurb: 'A mist wraith drifts the paths.\nFlare your lantern (Space) to stun it.',
  },
  {
    name: 'Grove 3 · Moon Gate Summit',
    cols: 25, rows: 17, shards: 3, fireflies: 12, oil: 3, wraiths: 2,
    braid: 0.07, parFactor: 1.25, parSeconds: 150,
    sky: ['#120f33', '#2a2350'], floorLit: '#46684e', floorDim: '#232448',
    wallLit: '#357a52', wallDim: '#1d2a52', accent: '#ffb3e2',
    blurb: 'Two wraiths guard the summit.\nThe last gate waits for its moon.',
  },
];

export const COLORS = {
  ink: '#f4ecd8',
  inkDim: '#b9c4c9',
  gold: '#ffd97a',
  goldDeep: '#c9973f',
  parchment: '#f0e2c0',
  parchmentEdge: '#cbb37e',
  panel: 'rgba(10, 26, 38, 0.88)',
  panelEdge: 'rgba(255, 217, 122, 0.45)',
  shard: '#a5f3ff',
  danger: '#ff9d9d',
  good: '#a7e8a0',
};

// Clickable sidebar buttons, in canvas coordinates. Render draws them,
// input hit-tests them; one definition so the two never drift apart.
export const BUTTONS = [
  { id: 'flare', label: '✦ Flare  [Space]', x: 940, y: 612, w: 140, h: 34 },
  { id: 'restart', label: '↻ Restart  [R]', x: 1092, y: 612, w: 140, h: 34 },
  { id: 'pause', label: '❚❚ Pause  [P]', x: 940, y: 654, w: 140, h: 34 },
  { id: 'sound', label: '♪ Sound  [M]', x: 1092, y: 654, w: 140, h: 34 },
];

// Title-screen buttons.
export const TITLE_BUTTONS = [
  { id: 'start', label: '▶  Light the lantern — Grove 1', x: 440, y: 470, w: 400, h: 54 },
  { id: 'level1', label: 'Grove 1', x: 440, y: 540, w: 124, h: 40 },
  { id: 'level2', label: 'Grove 2', x: 578, y: 540, w: 124, h: 40 },
  { id: 'level3', label: 'Grove 3', x: 716, y: 540, w: 124, h: 40 },
];

// Overlay (level-complete / victory) primary button.
export const NEXT_BUTTON = { id: 'next', x: 490, y: 520, w: 300, h: 52 };

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rest.toFixed(1).padStart(4, '0')}`;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
