// Astra Drift — tuning numbers and colours in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below
// depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2
  maxSpeed: 260,
  drag: 0.55, // velocity retained per second when not thrusting
  brake: 3.0,
  fuelPerSecond: 1.6, // fuel burned while thrusting
  hull: 100,
  fuel: 100,
};

export const SITES = [
  { id: 'aurelia', name: 'Aurelia', kind: 'planet', x: 1010, y: 150, radius: 52, color: '#58c98a', ring: '#2f7d5a', surveySeconds: 2.0, bonus: 120, blurb: 'Garden world — biosignatures in the cloud bands.' },
  { id: 'halcyon', name: 'Halcyon', kind: 'gas', x: 240, y: 150, radius: 64, color: '#e8b45a', ring: '#a87c2e', surveySeconds: 2.0, bonus: 100, blurb: 'Gas giant — scoop hydrogen fuel from the upper clouds.' },
  { id: 'tethys', name: 'Tethys', kind: 'moon', x: 1080, y: 560, radius: 34, color: '#bcd8f0', ring: '#6d8fb0', surveySeconds: 1.6, bonus: 100, blurb: 'Ice moon — frozen ocean under a cracked shell.' },
  { id: 'cinder', name: 'Cinder Station', kind: 'station', x: 620, y: 120, radius: 30, color: '#e5534b', ring: '#8a2f2a', surveySeconds: 2.0, bonus: 140, blurb: 'Derelict station — salvageable reactor cores aboard.' },
  { id: 'vesper', name: 'Vesper Wreck', kind: 'wreck', x: 150, y: 470, radius: 28, color: '#c98ad6', ring: '#7d4d8a', surveySeconds: 1.6, bonus: 140, blurb: 'Ancient wreck — pre-collapse star charts in the vault.' },
  { id: 'kestrel', name: 'Kestrel Outpost', kind: 'outpost', x: 640, y: 600, radius: 36, color: '#4fc3f7', ring: '#2a6d8f', surveySeconds: 1.6, bonus: 100, blurb: 'Trading outpost — sell ore, refuel, repair hull.' },
];

export const WIN_CREDITS = 600;
export const ORE_PRICE = 12;
export const ASTEROIDS = 18;
export const ASTEROID = { minRadius: 10, maxRadius: 22, maxSpeed: 18, ore: 2, hitDamage: 6, hitCooldown: 2.0 };
export const STORM = { x: 640, y: 360, radius: 110, damagePerSecond: 8 };
export const STAR = { x: 640, y: 360, radius: 46 };

export const PALETTE = {
  backdrop: '#05070f',
  sky: '#0a0e22',
  panel: '#12182e',
  panelEdge: '#2a3554',
  text: '#eef1f5',
  muted: '#9aa5bd',
  gold: '#f2c94c',
  fuel: '#4fc3f7',
  hull: '#58c98a',
  danger: '#e5534b',
  log: '#c9d4e8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'astra-drift.best';
