// Board rules: terrain lookup, movement reach, attack ranges, the damage
// forecast (hit%, damage, crit, counter — with the reasons spelled out),
// danger-zone threat tiles, and applying damage through shields.
import { COLS, ROWS, TERRAIN, ALLIES, ENEMIES } from './config.js';

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  return TERRAIN[state.rows[y][x]] || TERRAIN['.'];
}
export function unitAt(state, x, y) {
  return state.units.find(u => u.hp > 0 && u.x === x && u.y === y) || null;
}
export function classOf(unit) {
  return unit.side === 'ally' ? ALLIES[unit.cls] : ENEMIES[unit.cls];
}

export function makeUnit(side, cls, x, y, id, bonus) {
  const c = side === 'ally' ? ALLIES[cls] : ENEMIES[cls];
  const b = bonus || { atk: 0, hp: 0, def: 0 };
  return {
    id, side, cls, name: c.name, x, y, dx: x, dy: y,
    hp: c.hp + (side === 'ally' ? b.hp : 0), maxHp: c.hp + (side === 'ally' ? b.hp : 0),
    atk: c.atk + (side === 'ally' ? b.atk : 0), def: c.def + (side === 'ally' ? b.def : 0),
    mov: c.mov, range: c.range, spd: c.spd, cd: 0, shield: 0,
    blind: 0, stun: 0, flash: 0, moved: false, acted: false,
  };
}

// Dijkstra reach: every tile the unit can end its move on, with cost and the
// path back. Walls and other units block; kelp costs 2.
export function reachableTiles(state, unit) {
  const best = new Map();
  const start = key(unit.x, unit.y);
  best.set(start, { x: unit.x, y: unit.y, cost: 0, prev: null });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBoard(x, y)) continue;
      const t = terrainAt(state, x, y);
      if (t.blocks) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.id !== unit.id) continue;
      const cost = cur.cost + t.move;
      if (cost > unit.mov) continue;
      const k = key(x, y);
      if (!best.has(k) || cost < best.get(k).cost) {
        best.set(k, { x, y, cost, prev: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  return best;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) { const n = reach.get(k); if (!n) break; path.unshift([n.x, n.y]); k = n.prev; }
  return path;
}

// Tiles a unit could strike from where it stands (its range ring).
export function rangeTiles(unit) {
  const out = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (d >= unit.range[0] && d <= unit.range[1]) out.push([x, y]);
  }
  return out;
}
export function inRange(att, def) {
  const d = dist(att, def);
  return d >= att.range[0] && d <= att.range[1];
}

// Flanking: an ally of the attacker stands on the far side of the defender.
export function isFlanked(state, att, def) {
  const fx = def.x + (def.x - att.x), fy = def.y + (def.y - att.y);
  if (Math.abs(def.x - att.x) + Math.abs(def.y - att.y) !== 1) return false;
  const u = inBoard(fx, fy) ? unitAt(state, fx, fy) : null;
  return !!(u && u.side === att.side && u.id !== att.id);
}

// The forecast the player confirms before any attack resolves. Every modifier
// is listed so a miss afterwards can name its cause.
export function forecastAttack(state, att, def) {
  const reasons = [];
  let hit = 85; reasons.push(['base', 85]);
  const cover = terrainAt(state, def.x, def.y).cover;
  if (cover) { hit -= cover; reasons.push(['kelp murk cover', -cover]); }
  if (state.flare > 0 && att.side === 'ally') { hit += 15; reasons.push(['lantern flare', 15]); }
  if (terrainAt(state, att.x, att.y).light) { hit += 10; reasons.push(['glowshroom light', 10]); }
  if (att.blind > 0) { hit -= 30; reasons.push(['ink blind', -30]); }
  if (isFlanked(state, att, def)) { hit += 10; reasons.push(['flanked', 10]); }
  hit = Math.max(5, Math.min(100, hit));
  let dmg = Math.max(1, att.atk - def.def);
  const dmgNotes = [];
  if (terrainAt(state, att.x, att.y).vent) { dmg += 2; dmgNotes.push('vent updraft +2'); }
  if (def.shield > 0) dmgNotes.push('shield eats ' + Math.min(def.shield, dmg));
  const crit = 10;
  const counter = def.hp - dmg > 0 && inRange(def, att) && def.stun === 0;
  const counterDmg = counter ? Math.max(1, Math.round((def.atk - att.def) / 2)) : 0;
  return { hit, dmg, crit, critDmg: Math.round(dmg * 1.5), counter, counterDmg, reasons, dmgNotes };
}

// Why a shot missed, in words, from the same modifiers the forecast showed.
export function missReason(state, att, def) {
  if (att.blind > 0) return 'ink in its eyes (-30%)';
  if (terrainAt(state, def.x, def.y).cover) return 'kelp murk swallowed the strike (-20%)';
  return 'the current dragged it wide';
}

// Danger zone: every tile any living enemy could strike next activation
// (move reach unioned with its range ring). Approximation ignores that the
// enemy must pick one destination — that is the point of a warning overlay.
export function threatTiles(state) {
  const out = new Set();
  for (const e of state.units) {
    if (e.side !== 'enemy' || e.hp <= 0) continue;
    const reach = reachableTiles(state, e);
    for (const node of reach.values()) {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const d = Math.abs(x - node.x) + Math.abs(y - node.y);
        if (d >= e.range[0] && d <= e.range[1]) out.add(key(x, y));
      }
    }
  }
  return out;
}

// Damage through shield first. Returns {dealt, killed}.
export function applyDamage(state, target, amount) {
  let left = amount;
  if (target.shield > 0) { const eaten = Math.min(target.shield, left); target.shield -= eaten; left -= eaten; }
  target.hp = Math.max(0, target.hp - left);
  target.flash = 1;
  return { dealt: amount, killed: target.hp <= 0 };
}
