// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  radius: 13,
  accel: 460,
  maxSpeed: 330,
  drag: 0.55,
  fuelMax: 100,
  fuelDrain: 2.6,
  hullMax: 100,
  invulnerable: 1.5,
};

export const STAR = { x: 640, y: 360, radius: 44, burnRadius: 96, burnDps: 10 };

export const STATION = { x: 128, y: 612, radius: 30, dockRadius: 78, dockSpeed: 70, refuelRate: 30, repairRate: 18 };

/** Five worlds to chart, in orbit around Ember. scanRadius is measured from the planet centre. */
export const PLANETS = [
  { name: 'Thale',   orbit: 150, angle: 0.6,  speed: 0.055, radius: 30, color: '#7ec850', ring: false, blurb: 'a green world of shallow seas and storm belts' },
  { name: 'Brine',   orbit: 215, angle: 2.4,  speed: -0.042, radius: 24, color: '#4fb3d9', ring: false, blurb: 'an ocean moon wrapped in salt-white cloud' },
  { name: 'Kestrel', orbit: 275, angle: 4.4,  speed: 0.034, radius: 36, color: '#d97b4f', ring: true,  blurb: 'a rust-red giant wearing a thin ice ring' },
  { name: 'Voss',    orbit: 330, angle: 1.2,  speed: -0.027, radius: 20, color: '#b48ce0', ring: false, blurb: 'a violet rock veined with glowing crystal' },
  { name: 'Pell',    orbit: 385, angle: 5.5,  speed: 0.021, radius: 26, color: '#e0c06a', ring: false, blurb: 'a cold desert world, last light of the Reach' },
];

export const SCAN = { range: 52, needSpeed: 95, seconds: 1.2, credits: 40 };

export const ASTEROID = {
  minRadius: 9,
  maxRadius: 26,
  baseCount: 14,
  perCharted: 3,
  maxCount: 30,
  damage: 10,
  minSpeed: 12,
  maxSpeed: 42,
};

export const CRYSTAL = { radius: 9, collectRadius: 26, credits: 8, target: 7, respawnSeconds: 6 };

export const PICKUP = { radius: 11, collectRadius: 28, fuelAmount: 40, repairAmount: 30 };

export const ANOMALY = { radius: 12, scanRange: 60, credits: 25 };

export const WIN_CREDITS_BONUS = 50;
export const BEST_KEY = 'stellar-drift-best';
