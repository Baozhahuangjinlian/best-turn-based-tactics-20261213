// Enemy AI (and the auto-player used to simulate whole battles): pick the
// move + action with the best expected value — damage dealt, kills, healing
// and shielding valued, standing in kelp cover or on a vent rewarded, ending
// inside many enemies' threat punished.
import { reachableTiles, forecastAttack, inRange, terrainAt, dist, key } from './board.js';

function scoreAttack(state, att, def, dmgScale) {
  const f = forecastAttack(state, att, def);
  let v = (f.hit / 100) * f.dmg * (dmgScale || 1);
  if (f.dmg >= def.hp + def.shield) v += 14;            // a kill is worth a lot
  if (def.hp <= 6) v += 3;                              // finish the wounded
  if (f.counter) v -= (f.hit / 100) * f.counterDmg * 0.7;
  return v;
}

// Returns {moveTo:[x,y], action:{type:'attack'|'special'|'wait', targetId}}
export function chooseActivation(state, unit) {
  const foes = state.units.filter(u => u.hp > 0 && u.side !== unit.side);
  const friends = state.units.filter(u => u.hp > 0 && u.side === unit.side);
  const reach = reachableTiles(state, unit);
  let best = { moveTo: [unit.x, unit.y], action: { type: 'wait' }, value: -1e9 };
  const ghost = { ...unit };

  for (const node of reach.values()) {
    ghost.x = node.x; ghost.y = node.y;
    let tileValue = 0;
    const t = terrainAt(state, node.x, node.y);
    if (t.cover) tileValue += 1.6;                       // kelp hides you
    if (t.vent) tileValue += 1.2;                        // vent lifts strikes
    if (t.push) tileValue -= 1.0;                        // currents shove you
    // Exposure: how many foes could hit this tile from where they stand.
    let exposure = 0;
    for (const foe of foes) if (inRange(foe, ghost)) exposure += Math.max(0, foe.atk - unit.def);
    tileValue -= exposure * 0.22;
    // Drift toward the nearest foe so battles actually meet.
    const nearest = Math.min(...foes.map(f => dist(ghost, f)));
    tileValue -= nearest * 0.55;

    const consider = (action, value) => {
      const total = tileValue + value;
      if (total > best.value) best = { moveTo: [node.x, node.y], action, value: total };
    };
    consider({ type: 'wait' }, 0);
    for (const foe of foes) {
      if (inRange(ghost, foe)) consider({ type: 'attack', targetId: foe.id }, scoreAttack(state, ghost, foe));
    }
    if (unit.cd === 0) {
      if (unit.cls === 'eel') {
        for (const foe of foes) if (inRange(ghost, foe)) {
          const neighbours = foes.filter(o => o.id !== foe.id && dist(o, foe) === 1).length;
          consider({ type: 'special', targetId: foe.id }, scoreAttack(state, ghost, foe) + neighbours * 4);
        }
      } else if (unit.cls === 'squid') {
        for (const foe of foes) if (inRange(ghost, foe)) {
          const burst = foes.filter(o => dist(o, foe) <= 1).length;
          consider({ type: 'special', targetId: foe.id }, burst * 5);
        }
      } else if (unit.cls === 'jelly') {
        for (const f of friends) {
          if (dist(ghost, f) <= 3 && f.hp < f.maxHp - 3) {
            consider({ type: 'special', targetId: f.id }, Math.min(9, f.maxHp - f.hp) * 0.9);
          }
        }
      } else if (unit.cls === 'crab') {
        for (const f of friends) {
          if (dist(ghost, f) <= 2 && f.shield === 0 && f.id !== unit.id) {
            consider({ type: 'special', targetId: f.id }, 5);
          }
        }
      } else if (unit.cls === 'angler') {
        if (state.flare === 0 && foes.some(f => dist(ghost, f) <= 5)) {
          consider({ type: 'special' }, 6);
        }
      } else {
        // Enemy specials: a heavier strike when off cooldown.
        for (const foe of foes) if (inRange(ghost, foe)) {
          consider({ type: 'special', targetId: foe.id }, scoreAttack(state, ghost, foe, 1.4) + 1);
        }
      }
    }
  }
  return best;
}

export { key };
