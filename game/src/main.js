// Sonar & Fangs — game state, turn flow, input, combat resolution.
// Initiative order: every unit acts once per round, fastest first. On your
// unit's turn you move (blue tiles), then act: attack with a forecast you
// confirm, a class special, or wait. Enemies run the same rules via ai.js.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, W, H, MAPS } from './config.js';
import { makeUnit, reachableTiles, rangeTiles, inRange, forecastAttack, missReason,
  threatTiles, applyDamage, terrainAt, unitAt, classOf, dist, key } from './board.js';
import { chooseActivation } from './ai.js';
import { drawBattle, drawTitle, drawUpgrade, drawEnd, BUTTONS, MAP_CARDS, UPGRADE_CARDS, tileCx, tileCy } from './render.js';
import { makeRng } from './random.js';
import { sfx, toggleMute } from './audio.js';
import { setupShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const state = {
  phase: 'title', mapIndex: 0, rows: MAPS[0].rows, units: [], queue: [], queueIdx: 0,
  currentId: null, round: 1, flare: 0, mode: 'move', reach: null, rangeRing: null,
  forecast: null, hover: null, showDanger: false, threat: null, log: [], sonar: [],
  floaters: [], particles: [], bonus: { atk: 0, hp: 0, def: 0 }, healNext: 0,
  stats: { kills: 0, dmg: 0, hits: 0, shots: 0 }, grade: 'S',
  rng: makeRng(Number(params.get('seed') || 7)), busy: false, undo: null, shot: params.get('shot'),
};
let nextId = 1;

function log(msg) { state.log.push(msg); if (state.log.length > 40) state.log.shift(); }
function current() { return state.units.find(u => u.id === state.currentId) || null; }
function floater(x, y, text, color, size) {
  state.floaters.push({ x: tileCx(x), y: tileCy(y) - 34, text, color, size: size || 26, life: 1.6 });
}
function burst(x, y, color, n) {
  for (let i = 0; i < (n || 14); i++) {
    state.particles.push({ x: tileCx(x), y: tileCy(y), vx: (state.rng() - 0.5) * 190, vy: (state.rng() - 0.7) * 190,
      r: 2 + state.rng() * 4, color, life: 0.7 + state.rng() * 0.5 });
  }
}

export function startMap(mapIndex, keepBonus) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex; state.rows = map.rows; state.phase = 'battle';
  state.round = 1; state.flare = 0; state.forecast = null; state.mode = 'move';
  state.floaters = []; state.particles = []; state.busy = false; state.undo = null;
  if (!keepBonus) { state.bonus = { atk: 0, hp: 0, def: 0 }; state.stats = { kills: 0, dmg: 0, hits: 0, shots: 0 }; }
  state.units = [
    ...map.allies.map(([cls, x, y]) => makeUnit('ally', cls, x, y, nextId++, state.bonus)),
    ...map.enemies.map(([cls, x, y]) => makeUnit('enemy', cls, x, y, nextId++)),
  ];
  if (state.healNext) {
    for (const u of state.units) if (u.side === 'ally') u.hp = Math.min(u.maxHp, u.hp + state.healNext);
    state.healNext = 0;
  }
  state.log = [];
  log(map.name + ' — ' + map.intro);
  log(map.objective === 'boss' ? 'Objective: defeat The Chimera.' : 'Objective: rout all ' + map.enemies.length + ' enemies.');
  beginRound();
}

function beginRound() {
  state.queue = state.units.filter(u => u.hp > 0)
    .sort((a, b) => b.spd - a.spd || a.id - b.id).map(u => u.id);
  state.queueIdx = -1;
  if (state.flare > 0) state.flare--;
  advanceTurn();
}

function refreshOverlays() {
  const cur = current();
  state.reach = cur && cur.side === 'ally' && !cur.moved ? reachableTiles(state, cur) : null;
  state.rangeRing = cur ? rangeTiles(cur) : null;
  state.threat = state.showDanger ? threatTiles(state) : null;
  updateSonar();
}

function updateSonar() {
  const cur = current();
  if (!cur) { state.sonar = []; return; }
  const c = classOf(cur);
  if (cur.side === 'enemy') { state.sonar = [c.name + ' is moving…', c.blurb]; return; }
  state.sonar = [
    state.mode === 'special' ? c.name + ' — ' + c.special + ': click a target.'
      : state.mode === 'attack' ? c.name + ' — click an enemy for its forecast.'
      : c.name + (cur.moved ? ' — moved. Now act.' : ' — click a blue tile to move,'),
    cur.moved ? 'Attack [1], ' + c.special + ' [2], or Wait [3].' : 'or act from here. [D] shows danger.',
    c.blurb,
    'Forecast first: click an enemy in range to',
    'see hit%, damage, counter — then confirm.',
    'Kelp hides you. Ink blinds. Light helps you hit.',
  ];
}

function advanceTurn() {
  if (checkEnd()) return;
  state.forecast = null; state.mode = 'move'; state.undo = null;
  while (true) {
    state.queueIdx++;
    if (state.queueIdx >= state.queue.length) {
      state.round++;
      const map = MAPS[state.mapIndex];
      if (state.round > map.roundLimit) { endBattle(false, 'The round limit ran out.'); return; }
      log('— Round ' + state.round + ' —');
      beginRound(); return;
    }
    const u = state.units.find(x => x.id === state.queue[state.queueIdx]);
    if (!u || u.hp <= 0) continue;
    state.currentId = u.id;
    u.moved = false; u.acted = false;
    if (u.cd > 0) u.cd--;
    if (u.blind > 0) u.blind--;
    if (u.stun > 0) {
      u.stun--; log(classOf(u).name + ' is stunned and loses its turn.');
      floater(u.x, u.y, 'STUNNED', '#ffd166', 20);
      continue;
    }
    break;
  }
  refreshOverlays();
  const cur = current();
  if (cur && cur.side === 'enemy' && !state.shot) {
    state.busy = true;
    setTimeout(() => { if (state.phase === 'battle') runAiTurn(cur); }, 620);
  } else if (cur) sfx.turn();
}

function endActivation(unit) {
  // Currents shove you one tile at the end of your activation.
  const t = terrainAt(state, unit.x, unit.y);
  if (t.push && unit.hp > 0) {
    const nx = unit.x + t.push[0], ny = unit.y + t.push[1];
    if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !terrainAt(state, nx, ny).blocks && !unitAt(state, nx, ny)) {
      unit.x = nx; unit.y = ny;
      log('The current shoves ' + classOf(unit).name + ' sideways.');
      floater(nx, ny, 'CURRENT', '#8cdcff', 18);
    }
  }
  state.busy = false;
  advanceTurn();
}

function moveUnit(unit, x, y) {
  state.undo = { id: unit.id, x: unit.x, y: unit.y };
  unit.x = x; unit.y = y; unit.moved = true;
  sfx.move(); burst(x, y, 'rgba(140,230,255,0.8)', 6);
  refreshOverlays();
}

// One strike with full feedback: forecast numbers become a hit or a named miss.
function strike(att, def, dmgScale, label) {
  const f = forecastAttack(state, att, def);
  if (att.side === 'ally') state.stats.shots++;
  const roll = state.rng() * 100;
  if (roll > f.hit) {
    log(`${classOf(att).name} misses ${classOf(def).name} — ${missReason(state, att, def)}.`);
    floater(def.x, def.y, 'MISS', '#bfe9ff', 24); sfx.miss();
    return { hit: false, killed: false };
  }
  const crit = state.rng() * 100 < f.crit;
  const dmg = Math.round((crit ? f.critDmg : f.dmg) * (dmgScale || 1));
  const res = applyDamage(state, def, dmg);
  if (att.side === 'ally') { state.stats.hits++; state.stats.dmg += dmg; }
  log(`${label || classOf(att).name} hits ${classOf(def).name} for ${dmg}${crit ? ' — CRITICAL' : ''}.`);
  floater(def.x, def.y, '-' + dmg + (crit ? ' CRIT' : ''), crit ? '#ffd166' : '#ff8a9a', crit ? 32 : 27);
  burst(def.x, def.y, crit ? '#ffd166' : '#ff5d7a', crit ? 22 : 13);
  if (crit) sfx.crit(); else sfx.hit();
  if (att.cls === 'jelly' && crit && def.hp > 0) { def.stun = 1; log('Jelly sting stuns ' + classOf(def).name + '.'); }
  if (res.killed) {
    log(classOf(def).name + ' sinks into the dark.');
    floater(def.x, def.y, 'SUNK', '#ffd166', 28); burst(def.x, def.y, '#aef3ff', 26); sfx.death();
    if (def.side === 'enemy') state.stats.kills++;
  }
  return { hit: true, killed: res.killed, forecast: f };
}

function doAttack(att, def) {
  const res = strike(att, def);
  if (res.hit && !res.killed && def.hp > 0 && inRange(def, att) && def.stun === 0) {
    const counterDmg = Math.max(1, Math.round((def.atk - att.def) / 2));
    if (state.rng() * 100 < 80) {
      applyDamage(state, att, counterDmg);
      log(classOf(def).name + ' counterattacks for ' + counterDmg + '.');
      floater(att.x, att.y, '-' + counterDmg, '#ffb37a', 22);
      if (att.hp <= 0) { log(classOf(att).name + ' sinks to the counter.'); sfx.death(); }
    } else log(classOf(def).name + ' counterattack whiffs in the murk.');
  }
  att.acted = true;
  endActivation(att);
}

function doSpecial(unit, target) {
  unit.cd = classOf(unit).cd + 1; unit.acted = true; sfx.special();
  const foes = state.units.filter(u => u.hp > 0 && u.side !== unit.side);
  if (unit.cls === 'angler') {
    state.flare = 2;
    log('Lantern Flare! Allies +15% hit for 2 rounds.');
    floater(unit.x, unit.y, '🔦 FLARE', '#ffd166', 26); burst(unit.x, unit.y, '#ffd166', 30);
  } else if (unit.cls === 'eel' && target) {
    strike(unit, target, 1, 'Chain Spark');
    for (const o of foes.filter(o => o.id !== target.id && dist(o, target) === 1 && o.hp > 0)) {
      applyDamage(state, o, 4);
      log('Spark arcs into ' + classOf(o).name + ' for 4.');
      floater(o.x, o.y, '-4 ϟ', '#4be3c3', 24); burst(o.x, o.y, '#4be3c3', 12);
      if (o.hp <= 0 && o.side === 'enemy') state.stats.kills++;
    }
  } else if (unit.cls === 'squid' && target) {
    for (const o of foes.filter(o => dist(o, target) <= 1)) {
      o.blind = 2; applyDamage(state, o, 3);
      floater(o.x, o.y, 'BLINDED', '#9db8ff', 20); burst(o.x, o.y, '#5a6fd6', 16);
      if (o.hp <= 0 && o.side === 'enemy') state.stats.kills++;
    }
    log('Ink Bomb! The burst is blinded (-30% hit).');
  } else if (unit.cls === 'jelly' && target) {
    target.hp = Math.min(target.maxHp, target.hp + 9);
    target.blind = 0; target.stun = 0;
    log('Mend Pulse heals ' + classOf(target).name + ' for 9.');
    floater(target.x, target.y, '+9', '#2fe6a8', 28); sfx.heal();
  } else if (unit.cls === 'crab' && target) {
    target.shield = 8;
    log('Aegis Shell shields ' + classOf(target).name + ' (8).');
    floater(target.x, target.y, 'SHIELD 8', '#7cc7ff', 22);
  } else if (target) {
    // Enemy specials: a heavier strike.
    strike(unit, target, 1.4, classOf(unit).special);
  }
  endActivation(unit);
}

function runAiTurn(unit) {
  if (unit.hp <= 0 || state.phase !== 'battle') { state.busy = false; advanceTurn(); return; }
  const plan = chooseActivation(state, unit);
  if (plan.moveTo[0] !== unit.x || plan.moveTo[1] !== unit.y) {
    unit.x = plan.moveTo[0]; unit.y = plan.moveTo[1]; unit.moved = true; sfx.move();
  }
  refreshOverlays();
  setTimeout(() => {
    if (state.phase !== 'battle' || unit.hp <= 0) { state.busy = false; return; }
    const target = plan.action.targetId ? state.units.find(u => u.id === plan.action.targetId) : null;
    if (plan.action.type === 'attack' && target && target.hp > 0 && inRange(unit, target)) doAttack(unit, target);
    else if (plan.action.type === 'special' && unit.cd === 0) doSpecial(unit, target);
    else { log(classOf(unit).name + ' waits in the dark.'); endActivation(unit); }
  }, state.shot ? 0 : 480);
}

function checkEnd() {
  if (state.phase !== 'battle') return true;
  const allies = state.units.filter(u => u.side === 'ally' && u.hp > 0);
  const enemies = state.units.filter(u => u.side === 'enemy' && u.hp > 0);
  const map = MAPS[state.mapIndex];
  const bossDead = map.objective === 'boss' && !enemies.some(u => u.cls === 'chimera');
  if (allies.length === 0) { endBattle(false); return true; }
  if (enemies.length === 0 || bossDead) {
    if (state.mapIndex >= MAPS.length - 1) endBattle(true);
    else { state.phase = 'upgrade'; sfx.win(); }
    return true;
  }
  return false;
}

function endBattle(won, why) {
  state.phase = won ? 'victory' : 'defeat';
  state.reach = null; state.rangeRing = null; state.forecast = null; state.hover = null;
  const acc = state.stats.shots ? state.stats.hits / state.stats.shots : 1;
  const score = state.stats.kills * 10 + acc * 40 - state.round * 2;
  state.grade = score > 95 ? 'S' : score > 75 ? 'A' : score > 55 ? 'B' : 'C';
  if (why) log(why);
  log(won ? 'Victory — dive grade ' + state.grade + '.' : 'Defeat in the trench.');
  if (won) sfx.win(); else sfx.lose();
}

function chooseUpgrade(u) {
  if (u.id === 'mend') state.healNext = 10;
  if (u.id === 'fangs') state.bonus.atk += 1;
  if (u.id === 'plating') { state.bonus.hp += 4; state.bonus.def += 1; }
  log('Upgrade taken: ' + u.name + '.');
  startMap(state.mapIndex + 1, true);
}

// ---- input ----
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return [(ev.clientX - r.left) * W / r.width, (ev.clientY - r.top) * H / r.height];
}
function tileAt(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE), y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? [x, y] : null;
}
const inRect = (px, py, r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

function specialTargetValid(unit, target) {
  if (!target) return false;
  if (unit.cls === 'jelly') return target.side === 'ally' && dist(unit, target) <= 3;
  if (unit.cls === 'crab') return target.side === 'ally' && target.id !== unit.id && dist(unit, target) <= 2;
  return target.side === 'enemy' && inRange(unit, target);
}

function onClick(px, py) {
  if (state.phase === 'title') {
    const card = MAP_CARDS.find(c => inRect(px, py, c));
    if (card) { sfx.select(); startMap(card.map); }
    return;
  }
  if (state.phase === 'upgrade') {
    const card = UPGRADE_CARDS.find(c => inRect(px, py, c));
    if (card) chooseUpgrade(card.upgrade);
    return;
  }
  if (state.phase === 'victory' || state.phase === 'defeat') { state.phase = 'title'; return; }
  const cur = current();
  if (!cur || cur.side !== 'ally' || state.busy) return;
  const btn = BUTTONS.find(b => inRect(px, py, b));
  if (btn) { pressAction(btn.id); return; }
  const tile = tileAt(px, py);
  if (!tile) return;
  const [x, y] = tile;
  const target = unitAt(state, x, y);
  // Confirm a forecast by clicking the same enemy again.
  if (state.forecast && target && target.id === state.forecast.defId) {
    const def = target; state.forecast = null; doAttack(cur, def); return;
  }
  if (state.mode === 'special') {
    if (cur.cls === 'angler') { doSpecial(cur, null); return; }
    if (specialTargetValid(cur, target)) { doSpecial(cur, target); return; }
    log('Pick a valid target for ' + classOf(cur).special + '.'); return;
  }
  if (target && target.side === 'enemy') {
    if (inRange(cur, target)) {
      state.forecast = { attId: cur.id, defId: target.id, data: forecastAttack(state, cur, target) };
      state.mode = 'attack'; refreshOverlays(); sfx.select();
    } else log(classOf(target).name + ' is out of range (' + cur.range[0] + '-' + cur.range[1] + '). Move closer — blue tiles.');
    return;
  }
  if (!cur.moved && state.reach && state.reach.has(key(x, y)) && !target) {
    moveUnit(cur, x, y); state.forecast = null;
  }
}

function pressAction(id) {
  const cur = current();
  if (!cur || cur.side !== 'ally' || state.busy || state.phase !== 'battle') return;
  if (id === 'attack') { state.mode = 'attack'; state.forecast = null; log('Attack: click an enemy in the red ring for its forecast.'); }
  if (id === 'special') {
    if (cur.cd > 0) { log(classOf(cur).special + ' is ready in ' + cur.cd + ' rounds.'); return; }
    if (cur.cls === 'angler') { doSpecial(cur, null); return; }
    state.mode = 'special'; state.forecast = null;
    log(classOf(cur).special + ': click a target.');
  }
  if (id === 'wait') { log(classOf(cur).name + ' holds position.'); endActivation(cur); }
  refreshOverlays();
}

canvas.addEventListener('click', ev => { const [px, py] = canvasPos(ev); onClick(px, py); });
canvas.addEventListener('mousemove', ev => {
  const [px, py] = canvasPos(ev);
  state.hover = tileAt(px, py);
  // Live forecast while aiming at an enemy.
  const cur = current();
  if (state.phase === 'battle' && cur && cur.side === 'ally' && state.hover && !state.busy) {
    const target = unitAt(state, state.hover[0], state.hover[1]);
    if (target && target.side === 'enemy' && inRange(cur, target) && state.mode !== 'special') {
      state.forecast = { attId: cur.id, defId: target.id, data: forecastAttack(state, cur, target) };
    }
  }
});
window.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { startMap(0); return; }
  if ((state.phase === 'victory' || state.phase === 'defeat') && k === 'enter') { state.phase = 'title'; return; }
  if (state.phase === 'upgrade' && ['1', '2', '3'].includes(k)) {
    chooseUpgrade(UPGRADE_CARDS[Number(k) - 1].upgrade); return;
  }
  if (k === 'm') { log(toggleMute() ? 'Sound off.' : 'Sound on.'); return; }
  if (k === 'r' && state.phase === 'battle') { startMap(state.mapIndex, state.mapIndex > 0); return; }
  const cur = current();
  if (!cur || cur.side !== 'ally' || state.phase !== 'battle') return;
  if (k === '1') pressAction('attack');
  if (k === '2') pressAction('special');
  if (k === '3') pressAction('wait');
  if (k === 'd') { state.showDanger = !state.showDanger; refreshOverlays(); log(state.showDanger ? 'Danger zone on: red tiles are enemy threat.' : 'Danger zone off.'); }
  if (k === 'u' && state.undo && !cur.acted) {
    cur.x = state.undo.x; cur.y = state.undo.y; cur.moved = false; state.undo = null;
    state.mode = 'move'; state.forecast = null; refreshOverlays(); log('Move undone.');
  }
  if (k === 'enter' && state.forecast) {
    const def = state.units.find(u => u.id === state.forecast.defId);
    state.forecast = null; if (def && def.hp > 0) doAttack(cur, def);
  }
  if (k === 'escape') { state.forecast = null; state.mode = 'move'; refreshOverlays(); }
});

// Auto-player for simulation: the same AI drives the allies, instantly.
function autoStep() {
  const cur = current();
  if (!cur || state.phase !== 'battle') return false;
  const plan = chooseActivation(state, cur);
  if (plan.moveTo[0] !== cur.x || plan.moveTo[1] !== cur.y) { cur.x = plan.moveTo[0]; cur.y = plan.moveTo[1]; cur.moved = true; }
  const target = plan.action.targetId ? state.units.find(u => u.id === plan.action.targetId) : null;
  if (plan.action.type === 'attack' && target && target.hp > 0 && inRange(cur, target)) doAttack(cur, target);
  else if (plan.action.type === 'special' && cur.cd === 0) doSpecial(cur, target);
  else endActivation(cur);
  return true;
}
function simulateBattle(mapIndex, seed) {
  state.rng = makeRng(seed); state.shot = 'sim';
  startMap(mapIndex);
  let steps = 0;
  while (state.phase === 'battle' && steps < 400) { if (!autoStep()) break; steps++; }
  const result = { map: mapIndex, seed, phase: state.phase, round: state.round, steps,
    alliesAlive: state.units.filter(u => u.side === 'ally' && u.hp > 0).length,
    enemiesAlive: state.units.filter(u => u.side === 'enemy' && u.hp > 0).length,
    kills: state.stats.kills, hits: state.stats.hits, shots: state.stats.shots };
  state.shot = params.get('shot');
  return result;
}

// ---- boot + render loop ----
if (state.shot) setupShot(state, { startMap, current, refreshOverlays, log, floater, burst, forecastAttack, endBattle });
window.__trench = { state, startMap, autoStep, simulateBattle, current, pressAction, onClick };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = state.shot ? 2.4 : now / 1000;
  if (!state.shot) {
    for (const u of state.units) {
      u.dx += (u.x - u.dx) * Math.min(1, dt * 7);
      u.dy += (u.y - u.dy) * Math.min(1, dt * 7);
      if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 2.4);
    }
    for (const f of state.floaters) { f.y -= dt * 34; f.life -= dt; }
    state.floaters = state.floaters.filter(f => f.life > 0);
    for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 60 * dt; p.life -= dt; }
    state.particles = state.particles.filter(p => p.life > 0);
  }
  if (state.phase === 'title') drawTitle(ctx, state, t);
  else if (state.phase === 'upgrade') drawUpgrade(ctx, state, t);
  else if (state.phase === 'victory' || state.phase === 'defeat') drawEnd(ctx, state, t);
  else drawBattle(ctx, state, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
