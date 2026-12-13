// Rendering: the trench board, unit silhouettes, overlays that never hide
// the board (range = outline only), turn-order timeline, forecast panel,
// battle log, title / upgrade / victory screens. Canvas only, no assets.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, PANEL_X, W, H, MAPS, UPGRADES } from './config.js';
import { classOf, terrainAt, key } from './board.js';

export const BUTTONS = [
  { id: 'attack', x: PANEL_X + 16, y: 412, w: 122, h: 46, label: 'Attack [1]' },
  { id: 'special', x: PANEL_X + 146, y: 412, w: 140, h: 46, label: 'Special [2]' },
  { id: 'wait', x: PANEL_X + 294, y: 412, w: 102, h: 46, label: 'Wait [3]' },
];
export const MAP_CARDS = MAPS.map((m, i) => ({ x: 90 + i * 380, y: 400, w: 340, h: 190, map: i }));
export const UPGRADE_CARDS = UPGRADES.map((u, i) => ({ x: 110 + i * 370, y: 330, w: 330, h: 180, upgrade: u }));

const tileCx = x => BOARD_X + x * TILE + TILE / 2;
const tileCy = y => BOARD_Y + y * TILE + TILE / 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || 600) + ' ' + size + 'px system-ui, sans-serif';
  ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ---- unit silhouettes: one unmistakable shape per class ----
export function drawCreature(ctx, cls, cx, cy, s, color, dark, face, t) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(face * s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const bob = Math.sin(t * 2 + cx * 0.05) * 0.02;
  ctx.translate(0, bob);
  if (cls === 'angler') {
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-0.32, 0); ctx.lineTo(-0.52, -0.2); ctx.lineTo(-0.5, 0.2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, 0.36, 0.27, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const tx = 0.14 + i * 0.06; ctx.beginPath(); ctx.moveTo(tx, 0.1); ctx.lineTo(tx + 0.03, 0.22); ctx.lineTo(tx + 0.06, 0.1); ctx.fill(); }
    ctx.strokeStyle = dark; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(0.05, -0.24); ctx.quadraticCurveTo(0.3, -0.55, 0.48, -0.42); ctx.stroke();
    const glow = ctx.createRadialGradient(0.5, -0.4, 0.02, 0.5, -0.4, 0.3);
    glow.addColorStop(0, 'rgba(255,240,170,0.95)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0.5, -0.4, 0.3, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(0.5, -0.4, 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(0.16, -0.08, 0.05, 0, 7); ctx.fill();
  } else if (cls === 'eel') {
    ctx.strokeStyle = color; ctx.lineWidth = 0.17; ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const px = -0.5 + i * 0.045, py = Math.sin(i * 0.55 + t * 3) * 0.14; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.045; ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const px = -0.5 + i * 0.045, py = Math.sin(i * 0.55 + t * 3) * 0.14 - 0.04; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0.42, Math.sin(20 * 0.55 + t * 3) * 0.14, 0.15, 0.11, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(0.48, -0.03, 0.035, 0, 7); ctx.fill();
    ctx.fillStyle = '#eafffa'; ctx.font = '700 0.22px system-ui'; ctx.fillText('ϟ', 0.05, -0.3);
  } else if (cls === 'crab') {
    ctx.strokeStyle = dark; ctx.lineWidth = 0.06;
    for (const sgn of [-1, 1]) for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(sgn * 0.2, 0.12); ctx.lineTo(sgn * (0.38 + i * 0.05), 0.3 + i * 0.05); ctx.lineTo(sgn * (0.44 + i * 0.05), 0.44); ctx.stroke();
    }
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0.02, 0.38, 0.26, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(0, -0.05, 0.3, 0.16, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    for (const sgn of [-1, 1]) {
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(sgn * 0.44, -0.2, 0.16, 0, 7); ctx.fill();
      ctx.fillStyle = '#0a2e3f'; ctx.beginPath(); ctx.moveTo(sgn * 0.44, -0.2); ctx.lineTo(sgn * 0.62, -0.34); ctx.lineTo(sgn * 0.58, -0.12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 0.04; ctx.beginPath(); ctx.moveTo(sgn * 0.1, -0.2); ctx.lineTo(sgn * 0.13, -0.36); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sgn * 0.13, -0.38, 0.055, 0, 7); ctx.fill();
      ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(sgn * 0.13, -0.38, 0.028, 0, 7); ctx.fill();
    }
  } else if (cls === 'jelly') {
    const grad = ctx.createLinearGradient(0, -0.45, 0, 0.1);
    grad.addColorStop(0, color); grad.addColorStop(1, dark);
    ctx.fillStyle = grad; ctx.beginPath(); ctx.ellipse(0, -0.12, 0.34, 0.3, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const [sx, sy] of [[-0.15, -0.3], [0.08, -0.36], [0.18, -0.18]]) { ctx.beginPath(); ctx.arc(sx, sy, 0.05, 0, 7); ctx.fill(); }
    ctx.strokeStyle = color; ctx.lineWidth = 0.055;
    for (let i = 0; i < 5; i++) {
      const bx = -0.26 + i * 0.13; ctx.beginPath(); ctx.moveTo(bx, -0.08);
      ctx.quadraticCurveTo(bx + Math.sin(t * 3 + i) * 0.08, 0.18, bx + Math.cos(t * 2.4 + i) * 0.07, 0.44); ctx.stroke();
    }
    ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(0.1, -0.2, 0.04, 0, 7); ctx.fill();
    ctx.fillStyle = '#7dffce'; ctx.font = '700 0.3px system-ui'; ctx.textAlign = 'center'; ctx.fillText('+', -0.28, -0.42);
  } else if (cls === 'squid') {
    ctx.strokeStyle = color; ctx.lineWidth = 0.06;
    for (let i = 0; i < 5; i++) {
      const bx = -0.2 + i * 0.1; ctx.beginPath(); ctx.moveTo(bx, 0.18);
      ctx.quadraticCurveTo(bx + Math.sin(t * 3 + i * 1.3) * 0.1, 0.36, bx + (i - 2) * 0.07, 0.5); ctx.stroke();
    }
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-0.3, -0.28); ctx.lineTo(-0.52, -0.05); ctx.lineTo(-0.26, 0.02); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.3, -0.28); ctx.lineTo(0.52, -0.05); ctx.lineTo(0.26, 0.02); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, -0.52); ctx.quadraticCurveTo(0.3, -0.2, 0.24, 0.2); ctx.lineTo(-0.24, 0.2); ctx.quadraticCurveTo(-0.3, -0.2, 0, -0.52); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.1, 0.02, 0.09, 0, 7); ctx.fill();
    ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(0.12, 0.02, 0.045, 0, 7); ctx.fill();
  } else if (cls === 'viper') {
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-0.3, 0); ctx.lineTo(-0.55, -0.22); ctx.lineTo(-0.5, 0.18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(-0.02, 0, 0.38, 0.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#3d0a16'; ctx.beginPath(); ctx.moveTo(0.18, -0.02); ctx.lineTo(0.55, 0.1); ctx.lineTo(0.2, 0.18); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { const tx = 0.22 + i * 0.08; ctx.beginPath(); ctx.moveTo(tx, 0.02); ctx.lineTo(tx + 0.03, 0.2); ctx.lineTo(tx + 0.06, 0.03); ctx.fill(); }
    ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(0.18, -0.1, 0.05, 0, 7); ctx.fill();
    ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(-0.2, -0.16); ctx.lineTo(-0.02, -0.38); ctx.lineTo(0.08, -0.15); ctx.closePath(); ctx.fill();
  } else if (cls === 'gulper') {
    ctx.strokeStyle = color; ctx.lineWidth = 0.07; ctx.beginPath();
    ctx.moveTo(-0.1, 0.1); ctx.quadraticCurveTo(-0.45, 0.3, -0.58, 0.05); ctx.stroke();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0.12, 0, 0.4, 0.32, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#2a0a3d'; ctx.beginPath(); ctx.ellipse(0.3, 0.04, 0.26, 0.2, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) { const tx = 0.12 + i * 0.09; ctx.beginPath(); ctx.moveTo(tx, -0.13); ctx.lineTo(tx + 0.035, 0.02); ctx.lineTo(tx + 0.07, -0.13); ctx.fill(); }
    ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(0.02, -0.22, 0.045, 0, 7); ctx.fill();
  } else if (cls === 'isopod') {
    ctx.strokeStyle = dark; ctx.lineWidth = 0.05;
    for (const sgn of [-1, 1]) for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(sgn * 0.24, -0.18 + i * 0.13); ctx.lineTo(sgn * 0.46, -0.12 + i * 0.14); ctx.stroke();
    }
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, 0.3, 0.42, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 0.045;
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.ellipse(0, -0.3 + i * 0.15, 0.28 - Math.abs(i - 2) * 0.03, 0.09, 0, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(0.1, -0.34, 0.04, 0, 7); ctx.arc(-0.1, -0.34, 0.04, 0, 7); ctx.fill();
  } else { // chimera boss
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.moveTo(-0.1, -0.1); ctx.lineTo(-0.62, -0.5); ctx.lineTo(-0.45, 0.05); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0.1, -0.15); ctx.lineTo(0.55, -0.55); ctx.lineTo(0.5, -0.05); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-0.35, 0.05); ctx.lineTo(-0.62, 0.35); ctx.lineTo(-0.3, 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(0, 0, 0.42, 0.32, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.moveTo(-0.18, -0.28); ctx.quadraticCurveTo(-0.3, -0.55, -0.12, -0.6); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0.18, -0.28); ctx.quadraticCurveTo(0.3, -0.55, 0.12, -0.6); ctx.stroke();
    ctx.fillStyle = '#2b0510'; ctx.beginPath(); ctx.ellipse(0.22, 0.12, 0.24, 0.15, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) { const tx = 0.04 + i * 0.09; ctx.beginPath(); ctx.moveTo(tx, 0.02); ctx.lineTo(tx + 0.035, 0.2); ctx.lineTo(tx + 0.07, 0.02); ctx.fill(); }
    ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(0.14, -0.14, 0.06, 0, 7); ctx.fill();
    ctx.fillStyle = '#122'; ctx.beginPath(); ctx.arc(0.16, -0.14, 0.03, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawTerrain(ctx, state, t) {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
    const depth = (y / ROWS) * 0.5 + ((x + y) % 2) * 0.06;
    ctx.fillStyle = `rgb(${10 + depth * 14},${52 - depth * 18},${78 - depth * 22})`;
    ctx.fillRect(px, py, TILE, TILE);
    const ch = state.rows[y][x];
    if (ch === 'k') {
      ctx.strokeStyle = 'rgba(64,199,120,0.85)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        const bx = px + 14 + i * 17;
        ctx.beginPath(); ctx.moveTo(bx, py + TILE - 6);
        ctx.quadraticCurveTo(bx + Math.sin(t * 1.6 + i + x) * 9, py + 40, bx + Math.cos(t * 1.3 + i) * 7, py + 10);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(20,90,55,0.35)'; ctx.fillRect(px, py, TILE, TILE);
    } else if (ch === 'v') {
      ctx.fillStyle = '#3a2c28'; ctx.beginPath();
      ctx.moveTo(px + 22, py + TILE); ctx.lineTo(px + 34, py + 34); ctx.lineTo(px + 46, py + 34); ctx.lineTo(px + 58, py + TILE); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.ellipse(px + 40, py + 36, 9, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(255,190,120,0.5)';
      for (let i = 0; i < 3; i++) {
        const by = py + 30 - ((t * 26 + i * 17 + x * 9) % 30);
        ctx.beginPath(); ctx.arc(px + 34 + i * 7, by, 3.5, 0, 7); ctx.fill();
      }
    } else if (ch === 'g') {
      const glow = ctx.createRadialGradient(px + 40, py + 46, 4, px + 40, py + 46, 52);
      glow.addColorStop(0, 'rgba(140,255,220,0.4)'); glow.addColorStop(1, 'rgba(140,255,220,0)');
      ctx.fillStyle = glow; ctx.fillRect(px, py, TILE, TILE);
      for (const [mx, my, s] of [[24, 54, 1], [44, 62, 0.75], [58, 50, 0.6]]) {
        ctx.fillStyle = '#c9fff0'; ctx.fillRect(px + mx - 2, py + my, 4, 12 * s);
        ctx.fillStyle = '#3fe8c0'; ctx.beginPath(); ctx.ellipse(px + mx, py + my, 11 * s, 7 * s, 0, Math.PI, 0); ctx.fill();
      }
    } else if (ch === '>' || ch === '<' || ch === '^') {
      ctx.strokeStyle = 'rgba(140,220,255,0.8)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      const dir = ch === '>' ? [1, 0] : ch === '<' ? [-1, 0] : [0, -1];
      for (let i = -1; i <= 1; i++) {
        const cx = px + 40 + (dir[1] ? i * 18 : 0), cy = py + 40 + (dir[0] ? i * 18 : 0);
        ctx.beginPath();
        ctx.moveTo(cx - dir[0] * 12 - dir[1] * 10, cy - dir[1] * 12 - dir[0] * 10);
        ctx.lineTo(cx + dir[0] * 12, cy + dir[1] * 12);
        ctx.lineTo(cx - dir[0] * 12 + dir[1] * 10, cy - dir[1] * 12 + dir[0] * 10);
        ctx.stroke();
      }
    } else if (ch === '#') {
      ctx.fillStyle = '#22303c'; ctx.beginPath();
      ctx.moveTo(px + 6, py + TILE); ctx.lineTo(px + 12, py + 26); ctx.lineTo(px + 34, py + 8);
      ctx.lineTo(px + 58, py + 18); ctx.lineTo(px + 74, py + 44); ctx.lineTo(px + 74, py + TILE); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#33485c'; ctx.beginPath();
      ctx.moveTo(px + 12, py + 26); ctx.lineTo(px + 34, py + 8); ctx.lineTo(px + 44, py + 34); ctx.lineTo(px + 24, py + 48); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(160,210,240,0.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px + 34, py + 8); ctx.lineTo(px + 44, py + 34); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(150,220,255,0.16)'; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
}

function drawUnit(ctx, state, u, t) {
  if (u.hp <= 0) return;
  const c = classOf(u);
  const cx = BOARD_X + u.dx * TILE + TILE / 2, cy = BOARD_Y + u.dy * TILE + TILE / 2 + 4;
  const isCurrent = state.currentId === u.id;
  // side ring
  ctx.strokeStyle = u.side === 'ally' ? 'rgba(64,224,208,0.9)' : 'rgba(255,80,110,0.9)';
  ctx.lineWidth = isCurrent ? 4 : 2.5;
  ctx.beginPath(); ctx.ellipse(cx, cy + 26, 30, 10, 0, 0, 7); ctx.stroke();
  if (isCurrent) {
    ctx.strokeStyle = `rgba(255,209,102,${0.65 + Math.sin(t * 5) * 0.3})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 36 + Math.sin(t * 5) * 2, 0, 7); ctx.stroke();
    text(ctx, '▼', cx, cy - 52, 18, '#ffd166', 'center', 800);
  }
  if (u.shield > 0) {
    ctx.strokeStyle = 'rgba(120,200,255,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, 33, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
  }
  const scale = c.boss ? TILE * 0.74 : TILE * 0.52;
  drawCreature(ctx, u.cls, cx, cy, scale, u.flash > 0.4 ? '#ffffff' : c.color, c.dark, u.side === 'ally' ? 1 : -1, t + u.id);
  // HP bar + numbers
  const bw = 58, bx = cx - bw / 2, by = BOARD_Y + u.dy * TILE + 5;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, bx - 2, by - 2, bw + 4, 13, 4); ctx.fill();
  ctx.fillStyle = '#3a0d18'; ctx.fillRect(bx, by, bw, 9);
  ctx.fillStyle = u.side === 'ally' ? '#2fe6a8' : '#ff5d7a';
  ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 9);
  if (u.shield > 0) { ctx.fillStyle = '#7cc7ff'; ctx.fillRect(bx, by, Math.min(bw, bw * u.shield / u.maxHp), 4); }
  text(ctx, u.hp + (u.shield ? '+' + u.shield : ''), cx, by + 4.5, 10, '#fff', 'center', 800);
  // class label
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, cx - 30, BOARD_Y + u.dy * TILE + TILE - 16, 60, 14, 4); ctx.fill();
  text(ctx, c.short + (u.blind ? ' ·BLIND' : '') + (u.stun ? ' ·STUN' : ''), cx, BOARD_Y + u.dy * TILE + TILE - 9, 10, u.blind || u.stun ? '#ffd166' : '#dff6ff', 'center', 800);
}

function panelBox(ctx, y, h, title) {
  ctx.fillStyle = 'rgba(8,34,52,0.92)'; rr(ctx, PANEL_X, y, 412, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(110,210,255,0.35)'; ctx.lineWidth = 1.5; rr(ctx, PANEL_X, y, 412, h, 12); ctx.stroke();
  if (title) text(ctx, title, PANEL_X + 16, y + 18, 13, '#7fd8ff', 'left', 800);
}

function drawPanel(ctx, state, t) {
  const cur = state.units.find(u => u.id === state.currentId);
  // current unit card
  panelBox(ctx, BOARD_Y, 112, cur && cur.side === 'ally' ? 'YOUR TURN — ' + classOf(cur).name.toUpperCase() : 'ENEMY TURN');
  if (cur) {
    const c = classOf(cur);
    drawCreature(ctx, cur.cls, PANEL_X + 52, BOARD_Y + 66, 62, c.color, c.dark, cur.side === 'ally' ? 1 : -1, t);
    text(ctx, `HP ${cur.hp}/${cur.maxHp}${cur.shield ? '  shield ' + cur.shield : ''}`, PANEL_X + 104, BOARD_Y + 44, 18, '#fff', 'left', 800);
    text(ctx, `ATK ${cur.atk} · DEF ${cur.def} · MOVE ${cur.mov} · RANGE ${cur.range[0]}${cur.range[1] > cur.range[0] ? '-' + cur.range[1] : ''}`, PANEL_X + 104, BOARD_Y + 68, 15, '#bfe9ff', 'left', 700);
    text(ctx, `${c.special}${cur.cd ? ' (ready in ' + cur.cd + ')' : ' — READY [2]'}`, PANEL_X + 104, BOARD_Y + 90, 15, cur.cd ? '#8fb6c9' : '#ffd166', 'left', 700);
  }
  // forecast / info
  panelBox(ctx, 204, 200, state.forecast ? '⚔ DAMAGE FORECAST — click again / Enter to strike' : 'SONAR');
  if (state.forecast) {
    const f = state.forecast.data, att = state.units.find(u => u.id === state.forecast.attId);
    const def = state.units.find(u => u.id === state.forecast.defId);
    text(ctx, `${classOf(att).short} → ${classOf(def).short}`, PANEL_X + 16, 240, 19, '#fff', 'left', 800);
    text(ctx, `${f.hit}%`, PANEL_X + 16, 272, 34, f.hit >= 75 ? '#2fe6a8' : f.hit >= 50 ? '#ffd166' : '#ff8a8a', 'left', 900);
    text(ctx, 'hit', PANEL_X + 92, 272, 15, '#bfe9ff', 'left', 700);
    text(ctx, `${f.dmg} dmg`, PANEL_X + 150, 272, 26, '#fff', 'left', 900);
    text(ctx, `crit ${f.crit}% → ${f.critDmg}`, PANEL_X + 262, 272, 15, '#ffd166', 'left', 700);
    let ly = 302;
    for (const [why, mod] of f.reasons) {
      if (why === 'base') continue;
      text(ctx, `${mod > 0 ? '+' : ''}${mod}%  ${why}`, PANEL_X + 16, ly, 15, mod > 0 ? '#2fe6a8' : '#ff9a9a', 'left', 700);
      ly += 21;
    }
    for (const n of f.dmgNotes) { text(ctx, n, PANEL_X + 16, ly, 15, '#ffd166', 'left', 700); ly += 21; }
    if (f.counter) text(ctx, `⚠ counterattack: ${f.counterDmg} dmg back`, PANEL_X + 16, Math.max(ly, 382), 15, '#ff9a9a', 'left', 800);
    else text(ctx, 'no counterattack', PANEL_X + 16, Math.max(ly, 382), 15, '#8fb6c9', 'left', 700);
    if (f.dmg >= def.hp + def.shield) text(ctx, '☠ LETHAL', PANEL_X + 396, 240, 17, '#ff5d7a', 'right', 900);
  } else {
    const lines = state.sonar || [];
    lines.slice(0, 7).forEach((ln, i) => text(ctx, ln, PANEL_X + 16, 240 + i * 23, 15, i === 0 ? '#fff' : '#bfe9ff', 'left', i === 0 ? 800 : 600));
  }
  // buttons
  for (const b of BUTTONS) {
    const active = state.mode === b.id || (b.id === 'special' && state.mode === 'special');
    const disabled = !cur || cur.side !== 'ally' || (b.id === 'special' && cur.cd > 0);
    ctx.fillStyle = disabled ? 'rgba(30,50,66,0.8)' : active ? '#0e7c86' : 'rgba(14,80,110,0.95)';
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.fill();
    ctx.strokeStyle = active ? '#ffd166' : 'rgba(110,210,255,0.5)'; ctx.lineWidth = active ? 3 : 1.5;
    rr(ctx, b.x, b.y, b.w, b.h, 10); ctx.stroke();
    text(ctx, b.id === 'special' && cur ? classOf(cur).special.split(' ')[0] + ' [2]' : b.label,
      b.x + b.w / 2, b.y + b.h / 2, 16, disabled ? '#6d8a99' : '#fff', 'center', 800);
  }
  // log
  panelBox(ctx, 468, 152, 'BATTLE LOG');
  state.log.slice(-6).forEach((ln, i) => {
    text(ctx, ln.length > 52 ? ln.slice(0, 52) + '…' : ln, PANEL_X + 16, 500 + i * 20, 13.5, i === state.log.slice(-6).length - 1 ? '#fff' : '#9fc6da', 'left', 600);
  });
  // legend
  panelBox(ctx, 628, 96, 'TERRAIN');
  const legend = [['#2e9e63', 'kelp murk: -20% to be hit, move cost 2'], ['#ff9a3c', 'vent: +2 damage striking from it'],
    ['#3fe8c0', 'glowshrooms: +10% hit'], ['#8cdcff', 'current: pushes you at turn end']];
  legend.forEach(([col, ln], i) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(PANEL_X + 24, 662 + i * 17, 5, 0, 7); ctx.fill();
    text(ctx, ln, PANEL_X + 38, 662 + i * 17, 13.5, '#bfe9ff', 'left', 600);
  });
}

function drawTopBar(ctx, state, t) {
  ctx.fillStyle = 'rgba(5,26,42,0.95)'; ctx.fillRect(0, 0, W, 76);
  text(ctx, 'SONAR & FANGS', 24, 20, 19, '#7fe8ff', 'left', 900);
  const map = MAPS[state.mapIndex];
  text(ctx, `${map.name} — ${map.objective === 'boss' ? '☠ Defeat The Chimera' : 'Rout the enemy force'}`, 250, 20, 17, '#fff', 'left', 800);
  text(ctx, `Round ${state.round}/${map.roundLimit}${state.flare > 0 ? '   🔦 lantern flare ' + state.flare : ''}`, 1256, 20, 16, '#ffd166', 'right', 800);
  // turn-order timeline
  text(ctx, 'TURN ORDER', 24, 54, 12, '#7fd8ff', 'left', 800);
  const order = state.queue.map(id => state.units.find(u => u.id === id)).filter(Boolean);
  order.forEach((u, i) => {
    const x = 118 + i * 88, c = classOf(u), current = u.id === state.currentId;
    ctx.fillStyle = u.hp <= 0 ? 'rgba(40,50,60,0.7)' : current ? '#ffd166' : u.side === 'ally' ? 'rgba(14,90,100,0.95)' : 'rgba(110,30,50,0.95)';
    rr(ctx, x, 38, 80, 32, 8); ctx.fill();
    if (current) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(ctx, x, 38, 80, 32, 8); ctx.stroke(); }
    text(ctx, (u.hp <= 0 ? '✕ ' : '') + c.short, x + 40, 54, 12.5, current ? '#123' : u.hp <= 0 ? '#778' : '#fff', 'center', 800);
  });
}

export function drawBattle(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#06283f'); grad.addColorStop(1, '#03131f');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // marine snow
  ctx.fillStyle = 'rgba(190,235,255,0.35)';
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % W, sy = ((i * 97 + t * (6 + i % 5)) % H);
    ctx.fillRect(sx, sy, 2, 2);
  }
  drawTopBar(ctx, state, t);
  drawTerrain(ctx, state, t);
  const cur = state.units.find(u => u.id === state.currentId);
  // danger zone
  if (state.showDanger && state.threat) {
    ctx.fillStyle = 'rgba(255,60,90,0.30)';
    ctx.strokeStyle = 'rgba(255,120,150,0.55)'; ctx.lineWidth = 2;
    for (const k of state.threat) {
      const [x, y] = k.split(',').map(Number);
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.beginPath(); ctx.moveTo(px + 8, py + TILE - 8); ctx.lineTo(px + TILE - 8, py + 8); ctx.stroke();
    }
  }
  // move tiles
  if (cur && cur.side === 'ally' && !cur.moved && (state.mode === 'move' || state.forecast) && state.reach) {
    for (const node of state.reach.values()) {
      if (node.cost === 0) continue;
      ctx.fillStyle = 'rgba(80,220,255,0.28)';
      rr(ctx, BOARD_X + node.x * TILE + 5, BOARD_Y + node.y * TILE + 5, TILE - 10, TILE - 10, 10); ctx.fill();
      ctx.fillStyle = 'rgba(190,245,255,0.9)';
      ctx.beginPath(); ctx.arc(tileCx(node.x), tileCy(node.y), 5, 0, 7); ctx.fill();
    }
  }
  // range ring: outline only, never hides the board
  if (cur && (state.mode === 'attack' || state.mode === 'special' || state.forecast) && state.rangeRing) {
    ctx.strokeStyle = 'rgba(255,90,110,0.55)'; ctx.lineWidth = 2;
    for (const [x, y] of state.rangeRing) {
      rr(ctx, BOARD_X + x * TILE + 6, BOARD_Y + y * TILE + 6, TILE - 12, TILE - 12, 8); ctx.stroke();
    }
  }
  // hover
  if (state.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
    rr(ctx, BOARD_X + state.hover[0] * TILE + 2, BOARD_Y + state.hover[1] * TILE + 2, TILE - 4, TILE - 4, 8); ctx.stroke();
  }
  // forecast target marker
  if (state.forecast) {
    const def = state.units.find(u => u.id === state.forecast.defId);
    if (def) {
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(tileCx(def.x), tileCy(def.y), 38, 0, 7); ctx.stroke();
      text(ctx, '🎯', tileCx(def.x) + 30, tileCy(def.y) - 34, 20, '#fff', 'center');
    }
  }
  for (const u of [...state.units].sort((a, b) => a.y - b.y)) drawUnit(ctx, state, u, t);
  // particles + floaters
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    text(ctx, f.text, f.x, f.y, f.size || 24, f.color, 'center', 900);
  }
  ctx.globalAlpha = 1;
  drawPanel(ctx, state, t);
  // bottom help
  ctx.fillStyle = 'rgba(5,26,42,0.95)'; ctx.fillRect(0, 736, W, 64);
  text(ctx, 'Click blue tile to move · click enemy for forecast, click again to strike · [1] attack [2] special [3] wait · [D] danger · [U] undo · [M] mute · [R] restart',
    24, 768, 15, '#bfe9ff', 'left', 600);
  if (state.showDanger) text(ctx, '⚠ DANGER', 1256, 768, 15, '#ff8a9a', 'right', 900);
}

export function drawTitle(ctx, state, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#07304a'); grad.addColorStop(0.6, '#04203a'); grad.addColorStop(1, '#020f1a');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(190,235,255,0.4)';
  for (let i = 0; i < 110; i++) ctx.fillRect((i * 149) % W, ((i * 83 + t * 8) % H), 2, 2);
  // light rays from the surface
  ctx.fillStyle = 'rgba(120,220,255,0.06)';
  for (let i = 0; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(180 + i * 300, 0); ctx.lineTo(320 + i * 300, 0);
    ctx.lineTo(180 + i * 300, H); ctx.lineTo(40 + i * 300, H); ctx.closePath(); ctx.fill();
  }
  text(ctx, 'SONAR & FANGS', W / 2, 92, 76, '#aef3ff', 'center', 900);
  text(ctx, 'TRENCHLIGHT TACTICS — a turn-based tactics dive, 4,000 metres down', W / 2, 148, 21, '#ffd166', 'center', 700);
  text(ctx, 'Five bioluminescent allies. One initiative timeline. Every strike forecast before it lands —', W / 2, 192, 18, '#dff6ff', 'center', 600);
  text(ctx, 'hit%, damage, counterattack, and exactly why a shot might miss.', W / 2, 218, 18, '#dff6ff', 'center', 600);
  // roster silhouettes
  const roster = [['angler', 'ANGLER\nlantern flare'], ['eel', 'EEL\nchain spark'], ['crab', 'CRAB\nshield ally'],
    ['jelly', 'JELLY\nmend + stun'], ['squid', 'SQUID\nink blind'], ['chimera', 'CHIMERA\nthe boss']];
  roster.forEach(([cls, label], i) => {
    const x = 150 + i * 196, c = cls === 'chimera'
      ? { color: '#ff3d5e', dark: '#6e0f24' }
      : { angler: ['#ffd166', '#8a5a12'], eel: ['#4be3c3', '#0f6b57'], crab: ['#ff8a5c', '#8c3a17'], jelly: ['#f2a7e8', '#7c3a74'], squid: ['#9db8ff', '#3a4f9e'] }[cls]
        ? { color: { angler: '#ffd166', eel: '#4be3c3', crab: '#ff8a5c', jelly: '#f2a7e8', squid: '#9db8ff' }[cls], dark: { angler: '#8a5a12', eel: '#0f6b57', crab: '#8c3a17', jelly: '#7c3a74', squid: '#3a4f9e' }[cls] } : null;
    drawCreature(ctx, cls, x, 300, cls === 'chimera' ? 74 : 66, c.color, c.dark, cls === 'chimera' ? -1 : 1, t + i);
    label.split('\n').forEach((ln, j) => text(ctx, ln, x, 352 + j * 19, j ? 13 : 15, j ? '#9fc6da' : '#fff', 'center', 800));
  });
  MAP_CARDS.forEach((card, i) => {
    const m = MAPS[i];
    ctx.fillStyle = 'rgba(8,44,68,0.95)'; rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.fill();
    ctx.strokeStyle = i === 2 ? '#ff5d7a' : 'rgba(110,210,255,0.55)'; ctx.lineWidth = 2;
    rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.stroke();
    text(ctx, m.name, card.x + 22, card.y + 36, 24, '#fff', 'left', 900);
    text(ctx, m.objective === 'boss' ? '☠ Defeat The Chimera' : 'Rout ' + m.enemies.length + ' enemies', card.x + 22, card.y + 70, 17, '#ffd166', 'left', 700);
    const words = m.intro.split(' ');
    let line = '', ly = card.y + 102;
    for (const w of words) {
      if ((line + w).length > 34) { text(ctx, line, card.x + 22, ly, 15, '#bfe9ff', 'left', 600); ly += 21; line = ''; }
      line += w + ' ';
    }
    if (line) text(ctx, line, card.x + 22, ly, 15, '#bfe9ff', 'left', 600);
    text(ctx, i === 0 ? '▶ Click or press Enter to dive' : 'Campaign map ' + (i + 1), card.x + 22, card.y + card.h - 24, 15, '#7fe8ff', 'left', 800);
  });
  text(ctx, 'Mouse + keyboard · move, then act · forecast every strike · terrain, currents and ink decide the fight', W / 2, 660, 16, '#9fc6da', 'center', 600);
  text(ctx, 'Win all three maps for the dive grade. The map always ends: rout, boss kill, or the round limit.', W / 2, 690, 16, '#9fc6da', 'center', 600);
}

export function drawUpgrade(ctx, state, t) {
  drawBattle(ctx, state, t);
  ctx.fillStyle = 'rgba(2,14,24,0.78)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'MAP CLEARED', W / 2, 190, 54, '#2fe6a8', 'center', 900);
  text(ctx, `Round ${state.round} · ${state.stats.kills} kills · ${state.stats.dmg} damage dealt · choose one upgrade for the crew`, W / 2, 244, 19, '#dff6ff', 'center', 700);
  UPGRADE_CARDS.forEach((card, i) => {
    ctx.fillStyle = 'rgba(8,44,68,0.97)'; rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; rr(ctx, card.x, card.y, card.w, card.h, 14); ctx.stroke();
    text(ctx, ['✚', '🦷', '🛡'][i], card.x + card.w / 2, card.y + 48, 40, '#fff', 'center');
    text(ctx, card.upgrade.name, card.x + card.w / 2, card.y + 96, 23, '#fff', 'center', 900);
    text(ctx, card.upgrade.text, card.x + card.w / 2, card.y + 132, 15, '#bfe9ff', 'center', 600);
    text(ctx, 'press ' + (i + 1), card.x + card.w / 2, card.y + 158, 13, '#7fd8ff', 'center', 700);
  });
}

export function drawEnd(ctx, state, t) {
  drawBattle(ctx, state, t);
  ctx.fillStyle = 'rgba(2,14,24,0.8)'; ctx.fillRect(0, 0, W, H);
  const win = state.phase === 'victory';
  text(ctx, win ? 'THE TRENCH IS QUIET' : 'THE LIGHTS GO OUT', W / 2, 230, 58, win ? '#2fe6a8' : '#ff5d7a', 'center', 900);
  if (win) {
    text(ctx, 'DIVE GRADE', W / 2, 310, 18, '#7fd8ff', 'center', 800);
    text(ctx, state.grade, W / 2, 390, 130, '#ffd166', 'center', 900);
  }
  text(ctx, `${state.stats.kills} kills · ${state.stats.dmg} damage · ${state.stats.hits}/${state.stats.shots} strikes landed · finished round ${state.round}`,
    W / 2, win ? 500 : 340, 20, '#dff6ff', 'center', 700);
  text(ctx, win ? 'The Chimera sinks. The lantern crew surfaces into dawn.' : 'The pack keeps the trench — this time. Re-dive and read the forecast.',
    W / 2, win ? 540 : 384, 18, '#bfe9ff', 'center', 600);
  text(ctx, 'Press Enter to dive again', W / 2, win ? 610 : 460, 19, '#7fe8ff', 'center', 800);
}

export { tileCx, tileCy, terrainAt, key };
