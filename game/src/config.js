// Sonar & Fangs — all tuning data: classes, terrain, maps, campaign.
// One job: numbers and names. No logic lives here.

export const COLS = 10;
export const ROWS = 8;
export const TILE = 80;
export const BOARD_X = 24;
export const BOARD_Y = 84;
export const PANEL_X = 844;
export const W = 1280;
export const H = 800;

// Terrain kinds keyed by the map characters below.
// move = movement cost to enter, cover = hit% penalty for a defender standing
// there, blocks = nobody may enter or path through.
export const TERRAIN = {
  '.': { name: 'Trench floor', move: 1, cover: 0 },
  'k': { name: 'Kelp murk', move: 2, cover: 20 },
  'v': { name: 'Vent updraft', move: 1, cover: 0, vent: true },
  'g': { name: 'Glowshrooms', move: 1, cover: 0, light: true },
  '>': { name: 'East current', move: 1, cover: 0, push: [1, 0] },
  '<': { name: 'West current', move: 1, cover: 0, push: [-1, 0] },
  '^': { name: 'North current', move: 1, cover: 0, push: [0, -1] },
  '#': { name: 'Basalt wall', move: 99, cover: 0, blocks: true },
};

// Ally classes: distinct silhouettes, one special each, combos between them
// (lantern light raises hit%, ink blind lowers it, eel chains through packs,
// crab shields the squid, jelly mends and stuns).
export const ALLIES = {
  angler: { name: 'Angler Lancer', short: 'ANGLER', hp: 27, atk: 9, def: 2, mov: 4, range: [1, 1], spd: 7,
    color: '#ffd166', dark: '#8a5a12', special: 'Lantern Flare', cd: 3,
    blurb: 'Flare lights the trench: allies +15% hit for 2 rounds.' },
  eel: { name: 'Eel Striker', short: 'EEL', hp: 21, atk: 8, def: 1, mov: 6, range: [1, 1], spd: 10,
    color: '#4be3c3', dark: '#0f6b57', special: 'Chain Spark', cd: 2,
    blurb: 'Spark arcs to every enemy beside the target.' },
  crab: { name: 'Crab Bulwark', short: 'CRAB', hp: 38, atk: 7, def: 4, mov: 3, range: [1, 1], spd: 4,
    color: '#ff8a5c', dark: '#8c3a17', special: 'Aegis Shell', cd: 2,
    blurb: 'Give an ally an 8-point shield that eats damage first.' },
  jelly: { name: 'Jelly Medic', short: 'JELLY', hp: 20, atk: 6, def: 1, mov: 4, range: [1, 2], spd: 8,
    color: '#f2a7e8', dark: '#7c3a74', special: 'Mend Pulse', cd: 2,
    blurb: 'Heal an ally 9 and cleanse blind/stun. Sting stuns on crit.' },
  squid: { name: 'Squid Artillery', short: 'SQUID', hp: 19, atk: 10, def: 0, mov: 3, range: [2, 4], spd: 6,
    color: '#9db8ff', dark: '#3a4f9e', special: 'Ink Bomb', cd: 3,
    blurb: 'Splash ink: enemies in the burst are blinded (-30% hit).' },
};

export const ENEMIES = {
  viper: { name: 'Viperfish', short: 'VIPER', hp: 14, atk: 6, def: 1, mov: 5, range: [1, 1], spd: 9,
    color: '#ff5d7a', dark: '#7c1d30', special: 'Lunge', cd: 3, blurb: 'Fast fangs. Hunts the weakest light.' },
  gulper: { name: 'Gulper Eel', short: 'GULPER', hp: 20, atk: 7, def: 1, mov: 4, range: [1, 2], spd: 5,
    color: '#c86bff', dark: '#55207e', special: 'Swallow', cd: 3, blurb: 'A mouth with a tail. Bites at reach.' },
  isopod: { name: 'Giant Isopod', short: 'ISOPOD', hp: 26, atk: 6, def: 3, mov: 3, range: [1, 1], spd: 3,
    color: '#b8c4ce', dark: '#4c5a63', special: 'Curl', cd: 3, blurb: 'Armoured scavenger. Slow, hard to crack.' },
  chimera: { name: 'The Chimera', short: 'CHIMERA', hp: 44, atk: 10, def: 3, mov: 4, range: [1, 2], spd: 7,
    color: '#ff3d5e', dark: '#6e0f24', special: 'Abyss Maw', cd: 3, boss: true,
    blurb: 'Boss of the trench. Kill it and the map ends.' },
};

// Three campaign maps. Rows are ROWS strings of COLS terrain characters.
// spawns: [classKey, x, y]. objective: 'rout' (defeat all) or 'boss'.
export const MAPS = [
  {
    name: '1 · Trench Mouth', objective: 'rout', roundLimit: 12,
    intro: 'Rout the hunting pack. Kelp murk hides you (-20% to be hit).',
    rows: [
      '....kk....',
      '.g..kk..#.',
      '....>>....',
      '..#....k..',
      '..#..vv.k.',
      '....>>....',
      '.k....#...',
      '.k..g..#..',
    ],
    allies: [['angler', 1, 3], ['eel', 1, 5], ['crab', 2, 4], ['jelly', 0, 4], ['squid', 0, 2]],
    enemies: [['viper', 8, 2], ['viper', 8, 5], ['gulper', 9, 3], ['isopod', 7, 4], ['viper', 9, 6]],
  },
  {
    name: '2 · Vent Gardens', objective: 'rout', roundLimit: 12,
    intro: 'Vents lift your strike (+2 dmg). Currents push you at turn end — plan for it.',
    rows: [
      '..v....v..',
      '.kk..##.k.',
      '.k...>>...',
      '...v....g.',
      '.g....v...',
      '...<<...k.',
      '.k..##..k.',
      '..v....v..',
    ],
    allies: [['angler', 1, 3], ['eel', 1, 5], ['crab', 2, 4], ['jelly', 0, 4], ['squid', 0, 6]],
    enemies: [['viper', 8, 1], ['gulper', 9, 3], ['isopod', 7, 4], ['viper', 8, 6], ['gulper', 9, 5], ['viper', 6, 2], ['isopod', 8, 4]],
  },
  {
    name: '3 · Chimera Throne', objective: 'boss', roundLimit: 14,
    intro: 'Defeat The Chimera. Blind it with ink, light it with the lantern, chain the pack.',
    rows: [
      '....##....',
      '.g..##..g.',
      '..k....k..',
      '...vvvv...',
      '..k....k..',
      '.>>....<<.',
      '....kk....',
      '.g......g.',
    ],
    allies: [['angler', 1, 3], ['eel', 1, 5], ['crab', 2, 4], ['jelly', 0, 4], ['squid', 0, 2]],
    enemies: [['chimera', 8, 3], ['viper', 7, 1], ['viper', 7, 6], ['gulper', 9, 5], ['isopod', 6, 4], ['gulper', 9, 2], ['viper', 5, 7]],
  },
];

export const UPGRADES = [
  { id: 'mend', name: 'Thermal Mend', text: 'Whole crew heals 10 before the next map.' },
  { id: 'fangs', name: 'Sharpened Fangs', text: 'Every ally +1 ATK for the rest of the dive.' },
  { id: 'plating', name: 'Pressure Plating', text: 'Every ally +4 max HP and +1 DEF.' },
];
