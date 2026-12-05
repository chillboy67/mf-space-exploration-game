// The Vela-9 system: every number the game balances on lives here, so the
// world, the renderer and the screenshots all agree about the same fiction.
export const STEP = 1 / 60;
export const WORLD_SIZE = 4200;
export const STAR = { x: 2100, y: 2100, radius: 150 };
export const SHIP_THRUST = 300;
export const SHIP_MAX_SPEED = 330;
export const SHIP_DRAG = 0.45;
export const FUEL_MAX = 100;
export const FUEL_BURN = 1.5;
export const HULL_MAX = 100;
export const SCAN_RANGE = 950;
export const SCAN_COST = 4;
export const SCAN_COOLDOWN = 2.5;
export const SCAN_REVEAL_TIME = 14;
export const FLARE_PERIOD = 80;
export const FLARE_WARN = 6;
export const XENO_TO_WIN = 10;
export const REFUEL_PRICE = 25;
export const REFUEL_AMOUNT = 50;
export const PRICES = { titanium: 12, ice: 8, helium: 20, xeno: 45 };

// Six places worth reaching. `resource` is what the rover drills there;
// `surface` picks the rover terrain palette; `needsDeepScan` gates Aurora
// Prime behind the scanner upgrade (survey any 3 sites first).
export const SITES = [
  { id: 'haven', name: 'Haven Station', kind: 'station', x: 2100, y: 1480, radius: 46,
    color: '#9db4e8', blurb: 'Home base. Refuel (R) and sell cargo (B) here.',
    resource: null, surface: null },
  { id: 'emberis', name: 'Emberis', kind: 'lava', x: 880, y: 880, radius: 74,
    color: '#ff7a3c', blurb: 'A lava world. Titanium veins cool in the basalt.',
    resource: 'titanium', surface: 'lava' },
  { id: 'glaciem', name: 'Glaciem', kind: 'ice', x: 3320, y: 780, radius: 68,
    color: '#a8e6ff', blurb: 'An ice world. Water ice ridges glitter blue-white.',
    resource: 'ice', surface: 'ice' },
  { id: 'thalassa', name: 'Thalassa', kind: 'ocean', x: 3420, y: 3320, radius: 80,
    color: '#3ecf8e', blurb: 'An ocean world. Xenocrystals grow in the shallows.',
    resource: 'xeno', surface: 'ocean' },
  { id: 'belt', name: 'The Shattered Belt', kind: 'belt', x: 760, y: 3220, radius: 230,
    color: '#c9a86a', blurb: 'A shattered planet. Mine Helium-3 from the rocks.',
    resource: 'helium', surface: null },
  { id: 'aurora', name: 'Aurora Prime', kind: 'ruin', x: 2100, y: 3720, radius: 88,
    color: '#c78bff', blurb: 'A silent alien ring. Deep scan required. Something waits.',
    resource: 'xeno', surface: 'ruin', needsDeepScan: true },
];

export const RESOURCE_LABELS = {
  titanium: 'Titanium',
  ice: 'Water Ice',
  helium: 'Helium-3',
  xeno: 'Xenocrystal',
};

export const RESOURCE_COLORS = {
  titanium: '#ffb347',
  ice: '#a8e6ff',
  helium: '#ffe066',
  xeno: '#c78bff',
};

// Rover terrain palettes, one per landable surface type.
export const SURFACES = {
  lava: { sky: ['#2a0e08', '#571f10'], ground: '#3d1a10', hill: '#572412', accent: '#ff7a3c', node: '#ffb347' },
  ice: { sky: ['#06121f', '#0e2f4d'], ground: '#bfe6f5', hill: '#8fc6e0', accent: '#eafaff', node: '#4db8e8' },
  ocean: { sky: ['#04160f', '#0a3a2a'], ground: '#123f31', hill: '#1d5c46', accent: '#7df0b2', node: '#c78bff' },
  ruin: { sky: ['#120a24', '#2c1650'], ground: '#241a3a', hill: '#332550', accent: '#c78bff', node: '#ffd479' },
};
