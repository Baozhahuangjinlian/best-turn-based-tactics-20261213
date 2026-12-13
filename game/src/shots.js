// Deterministic screenshot scenes (?shot=cover|title|danger|victory).
// Each is a real game state rendered by the game's own code: the cover shows
// grid + move tiles + range ring + turn order + forecast + miss log in one
// frame; the others show the title roster, danger zone, and dive grade.
export function setupShot(state, api) {
  const kind = state.shot;
  if (kind === 'title') { state.phase = 'title'; return; }

  const place = (cls, side, x, y, hp) => {
    const u = state.units.find(v => v.cls === cls && v.side === side && v.hp > 0 && !v._placed);
    if (!u) return null;
    u._placed = true; u.x = x; u.y = y; u.dx = x; u.dy = y;
    if (hp !== undefined) u.hp = hp;
    return u;
  };
  const setCurrent = (unit) => {
    state.queue = [...state.units].sort((a, b) => b.spd - a.spd || a.id - b.id).map(u => u.id);
    state.queueIdx = state.queue.indexOf(unit.id);
    state.currentId = unit.id;
    unit.moved = false; unit.acted = false;
  };

  if (kind === 'cover') {
    api.startMap(2); // Chimera Throne, mid-battle
    state.round = 3; state.flare = 0;
    place('angler', 'ally', 3, 3, 19);
    place('eel', 'ally', 5, 5, 14);
    const crab = place('crab', 'ally', 5, 4, 27); if (crab) crab.shield = 8;
    place('jelly', 'ally', 3, 4, 17);
    const squid = place('squid', 'ally', 4, 3, 16); // standing on a vent: +2 dmg
    const chimera = place('chimera', 'enemy', 7, 2, 38); // in kelp murk: -20% to be hit
    const viper = place('viper', 'enemy', 6, 1, 9); if (viper) viper.blind = 1;
    place('viper', 'enemy', 7, 6, 16);
    place('gulper', 'enemy', 8, 5, 15);
    place('isopod', 'enemy', 6, 4, 22);
    place('gulper', 'enemy', 9, 2, 22);
    place('viper', 'enemy', 5, 7, 11);
    setCurrent(squid);
    state.mode = 'attack';
    state.forecast = { attId: squid.id, defId: chimera.id, data: api.forecastAttack(state, squid, chimera) };
    state.hover = [7, 2];
    state.log = [
      'Lantern Flare faded. The trench darkens.',
      'Eel Striker misses Viperfish — kelp murk swallowed the strike (-20%).',
      'Ink Bomb! Viperfish is blinded (-30% hit).',
      'Crab Bulwark shields itself (8).',
      'Squid Artillery rides the vent updraft (+2 dmg).',
      'Forecast: confirm the strike on The Chimera.',
    ];
    api.floater(6, 1, 'BLINDED', '#9db8ff', 20);
    api.floater(5, 5, '-6', '#ff8a9a', 26);
    api.burst(7, 2, '#ffd166', 10);
    api.refreshOverlays();
    // refreshOverlays recomputes sonar; keep the forecast after it.
    state.forecast = { attId: squid.id, defId: chimera.id, data: api.forecastAttack(state, squid, chimera) };
    return;
  }

  if (kind === 'danger') {
    api.startMap(1); // Vent Gardens
    state.round = 2; state.flare = 2; state.showDanger = true;
    place('angler', 'ally', 3, 3, 24);
    const eel = place('eel', 'ally', 4, 4, 18);
    place('crab', 'ally', 3, 5, 30);
    place('jelly', 'ally', 2, 4, 17);
    place('squid', 'ally', 2, 6, 13);
    place('viper', 'enemy', 5, 4, 12);
    place('viper', 'enemy', 6, 3, 16);
    place('gulper', 'enemy', 6, 5, 18);
    place('isopod', 'enemy', 7, 4, 30);
    place('gulper', 'enemy', 9, 5, 22);
    place('viper', 'enemy', 8, 6, 16);
    place('isopod', 'enemy', 8, 4, 24);
    setCurrent(eel);
    state.mode = 'special';
    state.log = [
      'Lantern Flare! Allies +15% hit for 2 rounds.',
      'Danger zone on: red tiles are enemy threat.',
      'Chain Spark will arc through the whole pack.',
      'Currents (arrows) push you at turn end.',
    ];
    api.floater(4, 4, 'ϟ CHAIN', '#4be3c3', 24);
    api.refreshOverlays();
    return;
  }

  if (kind === 'victory') {
    api.startMap(2);
    state.round = 6;
    place('angler', 'ally', 6, 3, 15);
    place('eel', 'ally', 7, 4, 11);
    place('crab', 'ally', 6, 4, 22);
    place('jelly', 'ally', 5, 4, 17);
    place('squid', 'ally', 5, 2, 9);
    for (const u of state.units) if (u.side === 'enemy') { u.hp = 0; }
    state.stats = { kills: 19, dmg: 214, hits: 31, shots: 36 };
    api.endBattle(true);
    return;
  }
}
