// Brinco Estelar · lógica, dibujo y pantallas del juego.
// Usa CONFIG (config.js) y los registros (registros.js).

/* ===== Constantes de dibujo ===== */
const W = CONFIG.canvas.w, H = CONFIG.canvas.h;
const BAND = 150, FLOOR_Y = 118, TILE = 32, CRATE_Y = 40, CRATE = 28;
const SHIP_COLORS = { white: '#f2f2f8', star: '#ffd23a' };
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const dpr = Math.min(2, window.devicePixelRatio || 1);
cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

/* ===== Utilidades ===== */
const rand = (a, b) => a + Math.random() * (b - a);
const rr = a => rand(a[0], a[1]);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
function weighted(list) { let s = 0; for (const o of list) s += o.w; let r = Math.random() * s; for (const o of list) { r -= o.w; if (r <= 0) return o; } return list[list.length - 1]; }

/* ===== Hangar guardado (drones e inventario) ===== */
const SAVE_KEY = 'brinco-hangar';
function loadHangar() {
  const inv = {}; for (const k in ACCESSORIES) inv[k] = 0;
  const ups = {}; for (const k in UPGRADES) ups[k] = 0;
  const owned = {}; for (const k in SHOP_ITEMS) owned[k] = false;
  const hg = { drones: [], inv, formation: 'escuadra', astros: 0, prismas: 0, missionsDone: 0, scrap: 0, ups, owned };
  let d = null; try { d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) {}
  if (d && typeof d === 'object') {
    if (Array.isArray(d.drones)) hg.drones = d.drones.filter(x => x && DRONE_CLASSES[x.cls]).slice(0, CONFIG.drones.max).map(x => {
      const slots = DRONE_CLASSES[x.cls].slots, items = [];
      for (let i = 0; i < slots; i++) items.push(Array.isArray(x.items) && ACCESSORIES[x.items[i]] ? x.items[i] : null);
      return { cls: x.cls, items, rounds: Math.max(0, +x.rounds || 0) };
    });
    if (d.inv) for (const k in inv) inv[k] = Math.max(0, Math.floor(+d.inv[k] || 0));
    if (FORMATIONS[d.formation]) hg.formation = d.formation;
    for (const k of ['astros', 'prismas', 'missionsDone']) hg[k] = Math.max(0, Math.floor(+d[k] || 0));
    hg.scrap = Math.max(0, Math.floor(+d.scrap || 0));
    if (d.ups) for (const k in ups) ups[k] = clamp(Math.floor(+d.ups[k] || 0), 0, UPGRADES[k].costs.length);
    if (d.owned) for (const k in owned) owned[k] = d.owned[k] === true;
  }
  return hg;
}
function saveHangar() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ drones: HG.drones.map(d => ({ cls: d.cls, items: d.items, rounds: d.rounds })), inv: HG.inv, formation: HG.formation, astros: HG.astros, prismas: HG.prismas, missionsDone: HG.missionsDone, scrap: HG.scrap, ups: HG.ups, owned: HG.owned })); } catch (e) {}
}
const HG = loadHangar();

/* ===== Sonido sintetizado ===== */
let AC = null, muted = false, lastShotSfx = 0, clockT = 0;
function sfx(f, d = 0.1, type = 'square', v = 0.05, f2) {
  if (!AC || muted) return;
  try {
    const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}

/* ===== Entrada ===== */
const down = new Set(), pressed = new Set();
const allKeys = new Set(Object.values(CONFIG.controls).flat());
addEventListener('keydown', e => {
  if (allKeys.has(e.code) && G && !G.over && !G.hangar) e.preventDefault();
  if (!down.has(e.code)) pressed.add(e.code);
  down.add(e.code);
});
addEventListener('keyup', e => { down.delete(e.code); if (allKeys.has(e.code) && G && !G.over && !G.hangar) e.preventDefault(); });
addEventListener('keydown', e => { if (!ov.hidden && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); startGame(); } });
addEventListener('blur', () => { down.clear(); hasFocus = false; });
const held = a => CONFIG.controls[a].some(k => down.has(k));
const hit = a => CONFIG.controls[a].some(k => pressed.has(k));
const tap = a => pressed.add(CONFIG.controls[a][0]);
let hasFocus = true;
addEventListener('focus', () => { hasFocus = true; });
let pointer = null;
function toLogical(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
let lastTap = null;
cv.addEventListener('pointerdown', e => { cv.focus(); hasFocus = true; if (e.pointerType === 'mouse') return;
  const q = toLogical(e), now = performance.now();
  // Cohete con doble toque: solo si se compró en la tienda
  if (HG.owned.dobleToque && lastTap && now - lastTap.t < CONFIG.shop.doubleTapMs && d2(q.x, q.y, lastTap.x, lastTap.y) < CONFIG.shop.doubleTapDist ** 2) { tap('rocket'); lastTap = null; }
  else lastTap = { t: now, x: q.x, y: q.y };
  pointer = q; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
cv.addEventListener('pointermove', e => { if (pointer) pointer = toLogical(e); });
const endPtr = () => { pointer = null; };
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
[['b1', 'power1'], ['b2', 'power2'], ['b3', 'power3'], ['b5', 'pause']].forEach(([id, a]) =>
  document.getElementById(id).addEventListener('click', e => { tap(a); e.currentTarget.blur(); cv.focus(); }));

/* ===== Estado ===== */
let G = null;
function roundType(n) {
  const R = CONFIG.round;
  if (n >= R.fullBossFirst && (n - R.fullBossFirst) % R.fullBossEvery === 0) return 'jefe';
  if (n % R.bossEvery === 0) return 'boss5';
  return 'normal';
}
function newShip(off = 0) { return { off, hp: maxHp(), alive: true, flash: 0 }; }
function newPlayer() {
  return { x: W / 2, y: CONFIG.ship.startY, ships: [newShip()], fireT: 0, rocketT: 0,
    bigT: 0, starT: 0, inv: { V: 0, A: 0, R: 0 }, order: [], robotT: 0, robotA: 0,
    shield: 0, shieldFlash: 0, shieldBlinkT: 0, rockets: 0, invulnT: CONFIG.ship.invulnTime,
    dead: false, respawnT: 0 };
}
function newGame(start) {
  let hiv = 0; try { hiv = +localStorage.getItem('brinco-hi') || 0; } catch (e) {}
  G = { score: 0, hi: hiv, lives: CONFIG.ship.lives, nextLife: CONFIG.ship.extraLifeEvery,
    p: newPlayer(), t: 0, paused: false, over: false, overT: 0,
    stars: Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: BAND + Math.random() * (H - BAND), s: rand(20, 120), b: rand(0.3, 1) })),
    parts: [], texts: [], booms: [], banner: null, streak: 0, lifePts: 0 };
  G.p.inv.V = Math.min(CONFIG.powers.stack.V, G.p.inv.V + HG.ups.bodega);
  startRound(start);
}
function startRound(n) {
  const RC = CONFIG.round, type = roundType(n);
  G.round = n;
  G.r = { n, type, phase: 'intro', t: 0, runT: 0, intT: 0,
    scrollDur: type === 'boss5' ? RC.bossScroll : RC.normalScroll,
    intenseDur: type === 'boss5' ? RC.bossIntense : RC.normalIntense,
    waveT: 1.2, tileT: rr(CONFIG.tiles.everyEarly), diveT: 2.5, flagT: 0, escT: 0 };
  G.scrollX = 0; G.missing = new Map(); G.tileWarn = [];
  G.crates = []; G.critters = []; G.crateT = 1.5; G.critterT = 3;
  G.aliens = []; G.ep = []; G.items = []; G.pb = []; G.rk = [];
  G.capture = null; G.rescue = null;
  G.orbe = null; G.orbeT = CONFIG.orbe.firstDelay;
  G.form = FORMATIONS[HG.formation] ? HG.formation : 'escuadra';   // una formación por ronda
  G.gotAcc = [];   // accesorios recogidos en esta ronda
  G.scrapRound = 0; G.moneyRound = { astros: 0, prismas: 0 };
  // evento de ronda
  G.ev = n >= CONFIG.events.from && Math.random() < CONFIG.events.chance ? pick(Object.keys(EVENTS)) : null;
  G.windDir = Math.random() < 0.5 ? -1 : 1; G.windT = rand(6, 10);
  if (G.p) { G.p.vx = 0; G.p.vy = 0; if (HG.ups.reparacion) heal(G.p, 10 * HG.ups.reparacion); }
  // misión de ronda
  const keys = Object.keys(MISSIONS).filter(k => k !== G.lastMission && (!MISSIONS[k].ok || MISSIONS[k].ok()));
  const mk = pick(keys); G.lastMission = mk;
  G.mission = { key: mk, prog: 0, done: false, failed: false, paid: 0 };
  for (const d of HG.drones) { d.charges = d.items.filter(k => k === 'escudo').length * CONFIG.drones.escudo.charges; d.fireT = 0; d.pulseT = CONFIG.drones.pulso.every; }
  G.towerWX = CONFIG.hero.scrollSpeed * G.r.scrollDur + 360;
  G.flagY = 26;
  const h = G.h = { x: CONFIG.hero.startX, y: FLOOR_Y, vy: 0, ground: true, face: 1, scale: 1,
    targetScale: 1, power: null, boss: false, actT: rr(CONFIG.hero.actionEvery), specT: 1.5,
    hp: 0, maxHp: 0, homeX: CONFIG.hero.startX, wanderT: 0, walk: 0, throwT: 0, onPole: false, flash: 0, gone: false };
  if (type === 'jefe') {
    const key = pick(Object.keys(BOSS_POWERS)), tier = Math.floor((n - RC.fullBossFirst) / RC.fullBossEvery);
    h.power = key; h.boss = true; h.targetScale = CONFIG.boss[key].scale;
    h.maxHp = h.hp = CONFIG.boss.hpBase + tier * CONFIG.boss.hpPerTier; h.x = W / 2;
  }
  const label = type === 'jefe' ? `Ronda ${n} · Pelea completa` : type === 'boss5' ? `Ronda ${n} · Ronda de jefe` : `Ronda ${n}`;
  const sub = type === 'jefe' ? `Pipo trae ${BOSS_POWERS[h.power].name}. Bájale la vida.` : 'Aguanta hasta que Pipo llegue a la torre';
  G.banner = { t: CONFIG.round.introTime + 0.4, text: label, sub: `Misión: ${MISSIONS[G.mission.key].desc}` + (G.ev ? ` · Evento: ${EVENTS[G.ev].name}` : '') };
  G.p.invulnT = Math.max(G.p.invulnT, 1);
}

/* ===== Puntos y efectos ===== */
function addScore(n, x, y, color = '#fff', streak = false) {
  const base = Math.round(n * (1 + fb('score')));
  n = streak ? base * streakMult() : base;
  G.score += n; G.lifePts += base;
  if (x !== undefined) G.texts.push({ x, y, text: '+' + n, life: 0.9, color });
  while (G.lifePts >= G.nextLife) { G.lives++; G.nextLife += CONFIG.ship.extraLifeEvery; G.texts.push({ x: W / 2, y: 520, text: '¡Nave extra!', life: 1.6, color: '#3ee07a' }); sfx(880, 0.3, 'triangle', 0.06, 1320); }
}
function burst(x, y, color, n = 14, sp = 160) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = rand(sp * 0.3, sp); G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.35, 0.8), color, size: rand(1.5, 3.5) }); }
}
function say(text, x, y, color = '#fff', life = 1.2) { G.texts.push({ x, y, text, life, color }); }

/* ===== Nave ===== */
// Fuerza del bono de formación: 0 a 1. Se activa desde CONFIG.drones.bonusMin drones.
function formationPower() {
  const ds = HG.drones; if (ds.length < CONFIG.drones.bonusMin) return 0;
  return Math.min(1, ds.reduce((a, d) => a + (d.cls === 'iris' ? 1.5 : 1), 0) / CONFIG.drones.max);
}
function fb(key) {
  const f = G && FORMATIONS[G.form]; if (!f || !f.bonus[key]) return 0;
  return key === 'blockEvery' ? (formationPower() > 0 ? f.bonus[key] : 0) : f.bonus[key] * formationPower();
}
function it_value() { return CONFIG.money.astros.dropValue; }
function gainMoney(kind, n, x = W / 2, y = BAND + 90) {
  if (!n) return; HG[kind] += n; G.moneyRound[kind] += n; saveHangar();
  say(`+${n} ${CONFIG.money[kind].name}`, x, y, CONFIG.money[kind].color, 1.4);
}
function maxHp() { return CONFIG.ship.hp + HG.ups.blindaje * 10; }
function ev(key, def) { const E = G && G.ev && EVENTS[G.ev]; return E && E[key] !== undefined ? E[key] : def; }
function streakMult() { const S = CONFIG.streak; let m = 1; S.steps.forEach((n, i) => { if (G.streak >= n) m = S.mults[i]; }); return m; }
function resetStreak() { if (G.streak >= CONFIG.streak.steps[0]) say('Racha perdida', G.p.x, G.p.y - 60, '#ff8a8a'); G.streak = 0; }
function gainScrap(n) { G.scrapRound = (G.scrapRound || 0) + n; HG.scrap += n; }
function missionStat(stat, n = 1) {
  const m = G.mission; if (!m || m.done || m.failed) return;
  const M = MISSIONS[m.key];
  if (M.stat === stat) {
    m.prog = stat === 'maxMult' ? Math.max(m.prog, n) : m.prog + n;
    if (m.prog >= M.goal) completeMission();
  }
  if (M.keep === stat && !m.failed) { m.failed = true; say(`Misión fallida: ${M.name}`, W / 2, BAND + 70, '#ff8a8a', 1.6); }
}
function completeMission() {
  const m = G.mission, M = MISSIONS[m.key];
  const MA = CONFIG.money.astros, MP = CONFIG.money.prismas;
  m.done = true; m.paid = M.reward * (G.r.type === 'normal' ? 1 : MA.bossRoundMult);
  say(`¡Misión cumplida!`, W / 2, BAND + 70, '#ffd23a', 2); sfx(700, 0.4, 'triangle', 0.06, 1400);
  gainMoney('astros', m.paid, W / 2, BAND + 92);
  HG.missionsDone++; if (HG.missionsDone % MP.everyMissions === 0) { m.prisma = true; gainMoney('prismas', 1, W / 2, BAND + 114); }
  saveHangar();
}
function shipScale(p) { return p.bigT > 0 ? CONFIG.big.scale : 1; }
function aliveShips() { const p = G.p; if (p.dead) return []; return p.ships.filter(s => s.alive).map(s => ({ s, x: p.x + s.off * shipScale(p), y: p.y })); }
function heal(p, n) { for (const s of p.ships) if (s.alive) s.hp = Math.min(maxHp(), s.hp + n); }
function shipColor(p) {
  if (p.starT > 0) return SHIP_COLORS.star;
  for (let i = p.order.length - 1; i >= 0; i--) { const k = p.order[i]; if (COLOR_POWERS[k].active(p)) return COLOR_POWERS[k].color; }
  return SHIP_COLORS.white;
}
function canHurt() { const ph = G.r.phase; return !G.p.dead && G.p.invulnT <= 0 && ph !== 'intro' && ph !== 'clear' && ph !== 'escape'; }
function damageShip(s, dmg) {
  const p = G.p; if (!canHurt()) return;
  if (p.shield > 0) {
    p.shield--; p.shieldFlash = 0.25; sfx(520, 0.12, 'triangle', 0.06, 300);
    if (p.shield === 0) { p.shieldBlinkT = CONFIG.powers.A.breakBlink; sfx(300, 0.3, 'sawtooth', 0.05, 90); }
    return;
  }
  resetStreak(); if (G.r.phase === 'intense' || G.r.phase === 'boss') missionStat('hurtIntense');
  s.hp -= dmg * (1 - fb('armor')); s.flash = 0.2; sfx(160, 0.12, 'sawtooth', 0.06, 80);
  if (s.hp <= 0) killShip(s);
}
function killShip(s) {
  const p = G.p; if (!s.alive) return;
  s.alive = false; s.hp = 0;
  const x = p.x + s.off * shipScale(p);
  burst(x, p.y, '#ffd23a', 26, 220); burst(x, p.y, '#ff4a4a', 14, 140); sfx(90, 0.5, 'sawtooth', 0.08, 40);
  const left = p.ships.filter(q => q.alive);
  if (!left.length) loseLife();
  else if (left.length === 1 && left[0].off !== 0) { p.x += left[0].off * shipScale(p); left[0].off = 0; p.ships = left; }
}
function killAllShips() { for (const s of G.p.ships) if (s.alive) killShip(s); }
function loseLife() {
  const p = G.p; missionStat('livesLost'); resetStreak(); p.dead = true; p.respawnT = CONFIG.ship.respawnDelay;
  p.starT = 0; p.bigT = 0; p.robotT = 0; p.shield = 0; p.shieldBlinkT = 0; p.rockets = 0;
}
function respawn() {
  const p = G.p;
  if (G.lives <= 0) { gameOver(); return; }
  G.lives--; p.dead = false; p.ships = [newShip()]; p.invulnT = CONFIG.ship.invulnTime; p.x = W / 2; p.y = CONFIG.ship.startY;
}
function gameOver() {
  G.over = true; G.overT = 1.4;
  if (G.score > G.hi) { G.hi = G.score; try { localStorage.setItem('brinco-hi', String(G.score)); } catch (e) {} }
}

/* ===== Proyectiles del héroe ===== */
function nearestShipX() { const a = aliveShips(); if (!a.length) return G.p.x; return pick(a).x; }
function aimAt(x, y, speed, maxVx = 220) {
  const tx = nearestShipX(), ty = G.p.y, T = Math.max(0.6, (ty - y) / speed);
  return { vx: clamp((tx - x) / T, -maxVx, maxVx), vy: speed };
}
function kickShell(x, y) {
  const v = aimAt(x, y, CONFIG.hero.shellSpeed);
  G.ep.push({ kind: 'shell', x, y, vx: v.vx, vy: v.vy, r: 10, dmg: CONFIG.hero.shellDamage, hp: CONFIG.hero.shellHp, rot: 0 });
  G.h.throwT = 0.3; sfx(240, 0.08, 'square', 0.04, 480);
}
function fireball(h, off) {
  const c = CONFIG.endPowers.traje, x = h.x, y = h.y - 22 * h.scale;
  const a = Math.atan2(G.p.y - y, nearestShipX() - x) + off;
  G.ep.push({ kind: 'fire', x, y, a, sp: c.fireSpeed, turn: c.turnRate, r: 8, dmg: c.fireDamage, life: c.fireLife });
  h.throwT = 0.3; sfx(600, 0.12, 'sawtooth', 0.03, 200);
}
function throwBerry() {
  const h = G.h, x = h.x, y = h.y - 30 * h.scale, T = CONFIG.hero.berryFlight;
  G.items.push({ kind: 'berry', x, y, vx: (nearestShipX() - x) / T, vy: -140, g: 300, maxV: 260, t: 0 });
  h.throwT = 0.3; sfx(500, 0.1, 'triangle', 0.04, 700);
}
function grabAlien() {
  const f = G.aliens.filter(a => a.state === 'form' && !a.captive);
  if (!f.length) return false;
  const a = pick(f); a.state = 'grabbed'; a.t = 0; a.gx = a.x; a.gy = a.y;
  sfx(300, 0.2, 'triangle', 0.04, 600);
  return true;
}
function columnAt(sx) { return Math.floor((G.scrollX + sx) / TILE); }
function queueTile() {
  const towerSx = G.towerWX - G.scrollX;
  const cands = [];
  const first = Math.floor(G.scrollX / TILE);
  for (let i = first; i <= first + Math.ceil(W / TILE); i++) {
    const sx = i * TILE - G.scrollX;
    if (sx < 8 || sx > W - TILE - 8) continue;
    if (sx > towerSx - 50 && sx < towerSx + 80) continue;
    if (G.missing.has(i) || G.tileWarn.some(w => w.i === i)) continue;
    cands.push(i);
  }
  if (!cands.length) return;
  G.tileWarn.push({ i: pick(cands), t: CONFIG.tiles.warn });
}

/* ===== Alienígenas ===== */
function slotPos(c, r) {
  const A = CONFIG.aliens, left = (W - A.cols * A.slotW) / 2 + A.slotW / 2;
  return { x: left + c * A.slotW + Math.sin(G.t * 0.7) * 18, y: A.topY + r * A.slotH + Math.sin(G.t * 1.3 + c) * 2 };
}
function spawnWave() {
  const A = CONFIG.aliens, slots = [];
  A.rowTypes.forEach((type, r) => { for (let c = 0; c < A.cols; c++) { if (type === 'comandante' && (c < 2 || c > 5)) continue; slots.push({ c, r, type }); } });
  let count = Math.min(slots.length, A.baseCount + G.round * A.perRound);
  if (G.r.type === 'jefe') count = Math.ceil(count * A.bossRoundFactor);
  for (let i = slots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [slots[i], slots[j]] = [slots[j], slots[i]]; }
  const chosen = slots.slice(0, count).sort((a, b) => a.r - b.r);
  chosen.forEach((s, i) => {
    const T = A.types[s.type], side = (Math.floor(i / 4) % 2) ? 1 : -1;
    G.aliens.push({ type: s.type, hp: T.hp, r: T.r, c: s.c, row: s.r, x: side < 0 ? -30 : W + 30, y: BAND + 30,
      sx: side < 0 ? -30 : W + 30, sy: BAND + 30, side, state: 'wait', t: 0, delay: i * A.entryStagger, flash: 0,
      seed: Math.random() * 6, shots: 0, fireT: 0, captive: false });
  });
}
function canBeam() {
  const p = G.p;
  return !p.dead && p.ships.filter(s => s.alive).length === 1 && !G.capture && !G.rescue && !G.aliens.some(a => a.captive || a.state === 'beam' || a.state === 'beamGo');
}
function startDive() {
  const f = G.aliens.filter(a => a.state === 'form');
  if (!f.length) return;
  const n = 1 + (G.round >= 4 && Math.random() < 0.4 ? 1 : 0);
  for (let k = 0; k < n && f.length; k++) {
    const a = f.splice(Math.floor(Math.random() * f.length), 1)[0];
    a.t = 0;
    if (a.type === 'comandante' && !a.captive && canBeam() && Math.random() < CONFIG.aliens.beamChance) { a.state = 'beamGo'; a.bx = clamp(nearestShipX(), 50, W - 50); }
    else { a.state = 'dive'; a.shots = CONFIG.aliens.shotsPerDive; a.fireT = 0.4; a.dir = a.x < W / 2 ? -1 : 1; }
    sfx(700, 0.25, 'triangle', 0.03, 350);
  }
}
function alienShoot(a) {
  const A = CONFIG.aliens, tx = nearestShipX(), ty = G.p.y, dx = tx - a.x, dy = ty - a.y, L = Math.hypot(dx, dy) || 1;
  G.ep.push({ kind: 'bullet', x: a.x, y: a.y + 8, vx: dx / L * A.bulletSpeed * 0.6, vy: Math.max(0.6, dy / L) * A.bulletSpeed, r: 4, dmg: A.bulletDamage });
}
function killAlien(a, byPlayer = true) {
  a.dead = true;
  const T = CONFIG.aliens.types[a.type];
  if (byPlayer) {
    G.streak++; const m = streakMult(); missionStat('maxMult', m);
    addScore(a.state === 'form' ? T.pts : T.divePts, a.x, a.y, '#ffe08a', true);
    missionStat('aliens'); if (a.type === 'comandante') { missionStat('cmd'); gainScrap(CONFIG.scrap.comandante); } else gainScrap(CONFIG.scrap.alien);
    if (G.inRocket) { G.rocketHits++; }
    if (Math.random() < CONFIG.money.astros.dropChance) G.items.push({ kind: 'astro', x: a.x, y: a.y, vx: rand(-15, 15), vy: -60, g: 160, maxV: CONFIG.drops.fallSpeed, t: 0 });
  }
  burst(a.x, a.y, a.type === 'chispa' ? '#3df0ff' : a.type === 'medusa' ? '#ff5fb0' : '#7ae04a', 16, 170);
  sfx(220, 0.15, 'square', 0.04, 60);
  if (a.captive) { G.rescue = { x: a.x, y: a.y - 26, t: 0 }; say('¡Nave rescatada!', a.x, a.y - 40, '#3ee07a'); }
}
function damageAlien(a, dmg) {
  a.hp -= dmg; a.flash = 0.12;
  if (a.hp <= 0) killAlien(a); else sfx(900, 0.05, 'square', 0.03);
}

/* ===== Bucle principal ===== */
function update(dt) {
  G.t += dt;
  for (const s of G.stars) { s.y += s.s * dt * (G.r.phase === 'intense' || G.r.phase === 'boss' ? 1.8 : 1); if (s.y > H) { s.y = BAND; s.x = Math.random() * W; } }
  if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }
  updateRound(dt);
  updatePlayer(dt);
  updateDrones(dt);
  updateOrbe(dt);
  updateHero(dt);
  updateWorld(dt);
  updateAliens(dt);
  updateProjectiles(dt);
  collide();
  for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96; q.life -= dt; }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const q of G.texts) { q.y -= 30 * dt; q.life -= dt; }
  G.texts = G.texts.filter(q => q.life > 0);
  for (const b of G.booms) b.t += dt;
  G.booms = G.booms.filter(b => b.t < 0.45);
}

function setPhase(ph) { G.r.phase = ph; G.r.t = 0; }
function updateRound(dt) {
  const R = G.r, h = G.h; R.t += dt;
  const fighting = R.phase === 'run' || R.phase === 'flag' || R.phase === 'intense' || R.phase === 'boss';
  if (R.phase === 'intro' && R.t >= CONFIG.round.introTime) setPhase(R.type === 'jefe' ? 'boss' : 'run');
  else if (R.phase === 'run') {
    R.runT += dt; G.scrollX = Math.min(G.scrollX + CONFIG.hero.scrollSpeed * dt, CONFIG.hero.scrollSpeed * R.scrollDur);
    if (R.runT >= R.scrollDur) { setPhase('flag'); h.onPole = false; }
  } else if (R.phase === 'flag') {
    if (R.t > 6 && !h.power) pickEndPower();
  } else if (R.phase === 'intense') {
    R.intT += dt;
    if (R.intT >= R.intenseDur) endRound(true);
  } else if (R.phase === 'boss') {
    if (h.hp <= 0) { setPhase('escape'); h.vy = -60; say('¡Pipo escapó!', h.x, 140, '#ffd23a', 2); addScore(CONFIG.boss.defeatBonus, W / 2, 300, '#ffd23a'); gainScrap(CONFIG.scrap.boss);
      { const t = G.r.type === 'jefe' ? 'jefe' : 'boss5'; gainMoney('astros', CONFIG.money.astros[t], W / 2, 330); gainMoney('prismas', CONFIG.money.prismas[t], W / 2, 352); } sfx(400, 0.6, 'triangle', 0.06, 1200); }
  } else if (R.phase === 'escape') {
    if (R.t > 2.5) endRound(true);
  } else if (R.phase === 'clear') {
    if (R.t >= CONFIG.round.clearTime && !G.hangar) {
      openHangar();
    }
  }
  if (!fighting) return;
  // orbe que se vuelve dron
  if (!G.orbe && HG.drones.length < CONFIG.drones.max) { G.orbeT -= dt; if (G.orbeT <= 0) { spawnOrbe(); G.orbeT = rr(CONFIG.orbe.every); } }
  // oleadas
  if (!G.aliens.length) { R.waveT -= dt; if (R.waveT <= 0) { spawnWave(); R.waveT = CONFIG.aliens.waveDelay; } }
  // picadas
  const A = CONFIG.aliens, intense = R.phase === 'intense' || R.phase === 'boss';
  R.diveT -= dt * (intense ? CONFIG.intense.diveMult : 1);
  if (R.diveT <= 0) { startDive(); R.diveT = Math.max(A.diveMin, A.diveStart - (G.round - 1) * A.diveStep); }
  // bloques que caen
  if (R.type !== 'jefe' || h.power !== 'derrumbe') {
    R.tileT -= dt;
    if (R.tileT <= 0) {
      queueTile();
      const T = CONFIG.tiles;
      R.tileT = intense ? rr(CONFIG.intense.tileEvery) : (R.phase === 'run' && R.runT / R.scrollDur < T.lateFrom ? rr(T.everyEarly) : rr(T.everyLate));
    }
  }
}
function pickEndPower() {
  const h = G.h, key = pick(Object.keys(END_POWERS));
  h.power = key; h.targetScale = CONFIG.endPowers[key].scale || 1; h.onPole = false;
  G.banner = { t: 2.2, text: `¡${END_POWERS[key].name}!`, sub: '10 segundos intensos'.replace('10', Math.round(G.r.intenseDur)) };
  sfx(330, 0.5, 'square', 0.05, 990);
  setPhase('intense');
}
function endRound(won) {
  setPhase('clear');
  for (const a of G.aliens) if (!a.dead) { a.state = 'leave'; if (a.captive) a.captive = false; }
  G.ep = G.ep.filter(e => e.kind !== 'tile');
  G.reward = [...(G.gotAcc || [])];
  if (won && HG.drones.length) {
    for (const d of HG.drones) d.rounds++;
    for (let i = 0; i < CONFIG.drones.accessoryPerRound; i++) { const k = pick(Object.keys(ACCESSORIES)); HG.inv[k]++; G.reward.push(ACCESSORIES[k].name); }
    saveHangar();
  }
  if (won) {
    const m = G.mission, M = m && MISSIONS[m.key];
    if (M && M.keep && !m.failed && !m.done) completeMission();
    gainScrap(CONFIG.scrap.roundClear); gainMoney('astros', CONFIG.money.astros.roundClear); saveHangar();
    addScore(CONFIG.score.roundClear);
    G.banner = { t: CONFIG.round.clearTime, text: `Ronda ${G.r.n} superada`, sub: m && m.done ? `Misión cumplida: +${m.paid} Astros` : `+${CONFIG.score.roundClear} puntos` };
  }
}

function updatePlayer(dt) {
  const p = G.p, S = CONFIG.ship;
  if (G.ev === 'viento') { G.windT -= dt; if (G.windT <= 0) { G.windDir *= -1; G.windT = rand(6, 10); say('El viento cambia', W / 2, 520, '#9fe8ff'); } }
  p.invulnT -= dt; p.shieldFlash -= dt; p.rocketT -= dt; p.fireT -= dt;
  if (p.shieldBlinkT > 0) p.shieldBlinkT -= dt;
  if (p.bigT > 0) p.bigT -= dt;
  if (p.starT > 0) p.starT -= dt;
  if (p.robotT > 0) { p.robotT -= dt; p.robotA += dt * 3; heal(p, CONFIG.powers.V.healPerSec * dt * (1 + fb('heal'))); }
  for (const s of p.ships) s.flash -= dt;
  if (p.dead) { p.respawnT -= dt; if (p.respawnT <= 0 && !G.over && !G.capture) respawn(); return; }
  const sp = S.speed * (p.starT > 0 ? CONFIG.star.speedMult : 1) * (1 + fb('speed')) * (1 + 0.05 * HG.ups.motor);
  let mx = (held('right') ? 1 : 0) - (held('left') ? 1 : 0), my = (held('down') ? 1 : 0) - (held('up') ? 1 : 0);
  if (pointer) { const tx = pointer.x, ty = pointer.y - 40; mx = clamp((tx - p.x) / 20, -1.4, 1.4); my = clamp((ty - p.y) / 20, -1.4, 1.4); }
  let wx = mx * sp, wy = my * S.vSpeed * (p.starT > 0 ? CONFIG.star.speedMult : 1) * (1 + 0.05 * HG.ups.motor);
  // eventos de ronda sobre la nave
  const glide = ev('glide', 0);
  if (glide) { p.vx += (wx - p.vx) * Math.min(1, dt * glide); p.vy += (wy - p.vy) * Math.min(1, dt * glide); wx = p.vx; wy = p.vy; }
  wx += ev('wind', 0) * G.windDir * 0.8; wy += ev('pull', 0);
  const jit = ev('jitter', 0); if (jit && Math.random() < dt * 1.5) { p.x += rand(-1, 1) * jit * 0.25; p.y += rand(-1, 1) * jit * 0.12; }
  p.x += wx * dt; p.y += wy * dt;
  const half = (p.ships.length > 1 ? S.dualGap / 2 : 0) * shipScale(p) + 16 * shipScale(p);
  p.x = clamp(p.x, half, W - half); p.y = clamp(p.y, S.minY, S.maxY);
  // disparo normal
  const ships = aliveShips(), limit = (S.maxBullets + (p.starT > 0 ? CONFIG.star.extraBullets : 0)) * ships.length;
  if ((CONFIG.autoFire || held('fire')) && p.fireT <= 0 && G.pb.filter(b => !b.laser).length + ships.length <= limit && G.r.phase !== 'clear') {
    const big = p.bigT > 0;
    for (const sh of ships) G.pb.push({ x: sh.x, y: sh.y - 16 * shipScale(p), x0: sh.x, t: 0, big, dmg: S.bulletDamage * (big ? CONFIG.big.damageMult : 1) * ev('bulletDmg', 1) });
    p.fireT = S.fireCooldown * (p.starT > 0 ? CONFIG.star.fireMult : 1) / Math.max(0.5, 1 + fb('fire')) / (1 + 0.05 * HG.ups.canon);
    if (G.t - lastShotSfx > 0.12) { sfx(1100, 0.05, 'square', 0.015, 700); lastShotSfx = G.t; }
  }
  // poderes de color
  for (const k of Object.keys(COLOR_POWERS)) {
    const cp = COLOR_POWERS[k];
    if (hit(cp.key) && p.inv[k] > 0 && cp.ready && !cp.ready(p)) { say(cp.notReady, p.x, p.y - 40, '#ffe08a'); continue; }
    if (hit(cp.key) && p.inv[k] > 0) {
      p.inv[k]--; cp.use(p); p.order = p.order.filter(o => o !== k); p.order.push(k);
      say(cp.name, p.x, p.y - 40, cp.color); sfx(500, 0.25, 'triangle', 0.06, 1000);
    }
  }
  // cohetes
  if (hit('rocket') && p.rockets > 0 && p.rocketT <= 0) {
    p.rockets--; p.rocketT = CONFIG.powers.R.cooldown;
    G.rk.push({ x: p.x, y: p.y - 20 }); sfx(200, 0.3, 'sawtooth', 0.05, 900);
  }
}

function updateHero(dt) {
  const h = G.h, R = G.r, HC = CONFIG.hero;
  h.scale += (h.targetScale - h.scale) * Math.min(1, dt * 3);
  h.throwT -= dt; h.flash -= dt;
  if (R.phase === 'escape') { h.vy -= 300 * dt; h.y += h.vy * dt; h.x += Math.sin(G.t * 6) * 40 * dt; return; }
  if (R.phase === 'clear' && R.type === 'jefe') return;
  const towerSx = G.towerWX - G.scrollX;
  // movimiento horizontal
  let minX = 40, maxX = W - 40;
  if (R.phase === 'run' || R.phase === 'intro') { minX = 60; maxX = 280; }
  if (R.phase === 'intense' || R.phase === 'clear') maxX = Math.min(maxX, towerSx - 50);
  h.wanderT -= dt;
  if (h.wanderT <= 0) { h.homeX = rand(minX, maxX); h.wanderT = rand(1.4, 3); }
  let tx = h.homeX;
  const crate = G.crates.find(c => !c.used && c.sx() > h.x - 50 && c.sx() < h.x + 170);
  if (crate) tx = crate.sx() + CRATE / 2;
  if (R.phase === 'flag') tx = towerSx - 24;
  tx = clamp(tx, 30, W - 30);
  if (!h.onPole) {
    const dx = tx - h.x, sp = HC.speed * (h.boss ? 1.4 : 1);
    if (Math.abs(dx) > 2) { h.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt); h.face = Math.sign(dx); h.walk += dt * 10; }
  }
  // saltos
  if (h.ground && !h.onPole) {
    if (crate && Math.abs(crate.sx() + CRATE / 2 - h.x) < 8) { h.vy = -HC.jumpV; h.ground = false; }
    const cr = G.critters.find(c => !c.dead && Math.abs(c.sx() - h.x) < 55 && Math.abs(c.sx() - h.x) > 14);
    if (cr) { h.vy = -HC.stompV; h.ground = false; h.face = Math.sign(cr.sx() - h.x) || 1; }
    if (G.missing.has(columnAt(h.x))) { h.vy = -320; h.ground = false; }
    if (R.phase === 'flag' && Math.abs(tx - h.x) < 4 && R.t > 0.3) { h.vy = -HC.poleV; h.ground = false; h.poleJump = true; }
    if (h.boss && Math.random() < dt * 0.6) { h.vy = -HC.jumpV * 0.8; h.ground = false; }
  }
  if (h.onPole) {
    h.y = Math.min(FLOOR_Y, h.y + 110 * dt); G.flagY = Math.min(FLOOR_Y - 30, G.flagY + 110 * dt);
    if (h.y >= FLOOR_Y) { h.ground = true; pickEndPower(); }
  } else if (!h.ground) {
    h.vy += HC.gravity * dt; h.y += h.vy * dt;
    if (R.phase === 'flag' && h.poleJump && h.vy > -40) { h.onPole = true; h.poleJump = false; h.vy = 0; sfx(660, 0.3, 'square', 0.04, 990); }
    // golpe con bloque sorpresa
    const top = h.y - 36 * h.scale;
    if (h.vy < 0 && top <= CRATE_Y + CRATE) {
      for (const c of G.crates) {
        const cx = c.sx();
        if (!c.used && h.x > cx - 6 && h.x < cx + CRATE + 6) { c.used = true; c.bump = 0.2; h.vy = 40; dropFromCrate(cx + CRATE / 2, CRATE_Y + CRATE); break; }
      }
    }
    // pisotón
    if (h.vy > 0) {
      for (const c of G.critters) {
        if (!c.dead && Math.abs(c.sx() - h.x) < 16 && h.y > FLOOR_Y - 14) {
          c.dead = true; h.vy = -300; addScore(HC.stompPts, c.sx(), FLOOR_Y - 20, '#c9a6ff'); sfx(400, 0.1, 'square', 0.05, 200);
          kickShell(c.sx(), FLOOR_Y - 10);
        }
      }
    }
    if (h.y >= FLOOR_Y) { h.y = FLOOR_Y; h.vy = 0; h.ground = true; }
  }
  // acciones
  const fighting = R.phase === 'run' || R.phase === 'intense' || R.phase === 'boss';
  if (!fighting) return;
  const ep = END_POWERS[h.power], bp = h.boss ? BOSS_POWERS[h.power] : null;
  const cadence = (!h.boss && h.power) ? CONFIG.endPowers[h.power].cadence : (h.boss ? 1.5 : 1);
  h.actT -= dt * cadence;
  if (h.actT <= 0) {
    const list = Object.entries(HC.actions).map(([k, w]) => ({ k, w }));
    const choice = weighted(list).k;
    if (choice === 'grab' && grabAlien()) { h.throwT = 0.4; } else throwBerry();
    h.actT = rr(HC.actionEvery);
  }
  if ((R.phase === 'intense' && ep) || bp) {
    h.specT -= dt;
    if (h.specT <= 0) {
      (bp || ep).run(h);
      h.specT = bp ? CONFIG.boss[h.power].every : CONFIG.endPowers[h.power].every;
    }
  }
}
function dropFromCrate(x, y) {
  sfx(780, 0.12, 'square', 0.05, 1000);
  const d = weighted(CONFIG.drops.table).item;
  if (!d) { burst(x, y, '#c98b4a', 6, 60); return; }
  G.items.push({ kind: d, x, y, vx: rand(-20, 20), vy: -120, g: 160, maxV: CONFIG.drops.fallSpeed, t: 0 });
}

function updateWorld(dt) {
  const R = G.r, HC = CONFIG.hero;
  const scrolling = R.phase === 'run';
  const spawning = R.phase === 'run' || R.phase === 'intense' || R.phase === 'boss';
  const towerSx = G.towerWX - G.scrollX;
  if (spawning) {
    G.crateT -= dt;
    if (G.crateT <= 0) {
      G.crateT = rr(HC.crateEvery) * (scrolling ? 1 : 1.4);
      if (scrolling) { const wx = G.scrollX + W + 30; if (G.towerWX - wx > 220) G.crates.push({ wx, used: false, bump: 0, life: 99, sx() { return this.wx - G.scrollX; } }); }
      else { const lim = R.phase === 'intense' ? towerSx - 90 : W - 60; if (G.crates.filter(c => !c.used).length < 2 && lim > 80) G.crates.push({ wx: G.scrollX + rand(40, lim), used: false, bump: 0, life: 10, sx() { return this.wx - G.scrollX; } }); }
    }
    G.critterT -= dt;
    if (G.critterT <= 0) {
      G.critterT = rr(HC.critterEvery);
      const fromRight = scrolling || Math.random() < 0.5;
      if (!(R.phase === 'intense' && fromRight)) G.critters.push({ wx: G.scrollX + (fromRight ? W + 20 : -20), dir: fromRight ? -1 : 1, dead: false, sx() { return this.wx - G.scrollX; } });
    }
  }
  for (const c of G.crates) { c.bump -= dt; if (!scrolling) c.life -= dt; }
  G.crates = G.crates.filter(c => c.sx() > -40 && c.life > 0);
  for (const c of G.critters) c.wx += c.dir * 30 * dt;
  G.critters = G.critters.filter(c => !c.dead && c.sx() > -40 && c.sx() < W + 40 && !(R.phase === 'intense' && c.sx() > towerSx - 20));
  for (const [i, t] of G.missing) { if (t - dt <= 0) G.missing.delete(i); else G.missing.set(i, t - dt); }
  for (const w of G.tileWarn) {
    w.t -= dt;
    if (w.t <= 0) {
      const sx = w.i * TILE - G.scrollX;
      G.missing.set(w.i, CONFIG.tiles.regrow);
      G.ep.push({ kind: 'tile', x: sx + TILE / 2, y: FLOOR_Y + TILE / 2, vx: 0, vy: CONFIG.tiles.speed, r: 15, hp: CONFIG.tiles.hp, rot: 0, spin: rand(-2, 2) });
      sfx(120, 0.3, 'square', 0.04, 60);
    }
  }
  G.tileWarn = G.tileWarn.filter(w => w.t > 0);
}

function updateAliens(dt) {
  const A = CONFIG.aliens, p = G.p;
  const sp = A.diveSpeed + G.round * A.diveSpeedPerRound;
  for (const a of G.aliens) {
    if (a.dead) continue;
    a.t += dt; a.flash -= dt; a.fireT -= dt;
    const s = slotPos(a.c, a.row);
    switch (a.state) {
      case 'wait': if (a.t >= a.delay) { a.state = 'enter'; a.t = 0; } break;
      case 'enter': {
        const u = Math.min(1, a.t / A.entryTime), cx = W / 2 - a.side * 120, cy = 560;
        a.x = (1 - u) ** 2 * a.sx + 2 * (1 - u) * u * cx + u * u * s.x;
        a.y = (1 - u) ** 2 * a.sy + 2 * (1 - u) * u * cy + u * u * s.y;
        if (u >= 1) a.state = 'form';
        break;
      }
      case 'form': a.x = s.x; a.y = s.y; break;
      case 'dive': {
        const tx = nearestShipX();
        a.y += sp * dt * (a.t < 0.45 ? -0.35 : 1);
        a.x += (a.t < 0.45 ? a.dir * 140 : (tx - a.x) * 1.1 + Math.sin(a.t * (a.type === 'medusa' ? 6 : 4) + a.seed) * (a.type === 'medusa' ? 160 : 90)) * dt;
        if (a.y > 300 && a.shots > 0 && a.fireT <= 0) { alienShoot(a); a.shots--; a.fireT = 0.35; }
        if (a.y > H + 20) { a.y = BAND + 4; a.x = clamp(a.x, 20, W - 20); a.state = 'return'; }
        break;
      }
      case 'return': {
        const dx = s.x - a.x, dy = s.y - a.y, L = Math.hypot(dx, dy);
        if (L < 6) a.state = 'form'; else { a.x += dx / L * 240 * dt; a.y += dy / L * 240 * dt; }
        break;
      }
      case 'beamGo': {
        const dx = a.bx - a.x, dy = A.beamY - a.y, L = Math.hypot(dx, dy);
        if (L < 5) { a.state = 'beam'; a.t = 0; sfx(180, A.beamTime, 'sine', 0.03, 260); }
        else { a.x += dx / L * 200 * dt; a.y += dy / L * 200 * dt; }
        break;
      }
      case 'beam': {
        const prog = Math.min(1, a.t / 0.5);
        if (prog >= 1 && canHurt() && !G.capture && !a.captive) {
          const sh = aliveShips();
          if (sh.length === 1) {
            const w = A.beamWidth * (0.4 + 0.6 * ((sh[0].y - a.y) / (760 - a.y)));
            if (Math.abs(sh[0].x - a.x) < w) {
              G.capture = { x: sh[0].x, y: sh[0].y, a, t: 0 }; missionStat('captured');
              sh[0].s.alive = false; loseLife(); p.respawnT = 3.2;
              say('¡Nave capturada!', a.x, a.y + 40, '#ff5f5f', 1.6); sfx(800, 1, 'sine', 0.05, 200);
            }
          }
        }
        if (a.t >= A.beamTime && !G.capture) a.state = 'return';
        break;
      }
      case 'grabbed': {
        const h = G.h, hx = h.x + h.face * 12 * h.scale, hy = h.y - 44 * h.scale, u = Math.min(1, a.t / 0.7);
        a.x = a.gx + (hx - a.gx) * u; a.y = a.gy + (hy - a.gy) * u;
        if (u >= 1) {
          a.dead = true; const v = aimAt(a.x, a.y, CONFIG.hero.thrownAlienSpeed);
          G.ep.push({ kind: 'alien', type: a.type, x: a.x, y: a.y, vx: v.vx, vy: v.vy, r: 13, dmg: CONFIG.hero.thrownAlienDamage, hp: 1, rot: 0 });
          G.h.throwT = 0.3; sfx(260, 0.15, 'square', 0.04, 520);
        }
        break;
      }
      case 'leave': a.y += 340 * dt; a.x += (a.x < W / 2 ? -1 : 1) * 60 * dt; if (a.y > H + 30) a.dead = true; break;
    }
  }
  // animación de captura
  if (G.capture) {
    const c = G.capture; c.t += dt;
    if (c.a.dead) G.capture = null;
    else {
      const dx = c.a.x - c.x, dy = c.a.y - 26 - c.y, L = Math.hypot(dx, dy);
      if (L < 4) { c.a.captive = true; c.a.state = 'return'; G.capture = null; }
      else { c.x += dx / L * Math.min(L / dt, 160) * dt; c.y += dy / L * Math.min(L / dt, 160) * dt; }
    }
  }
  // rescate: la nave baja y se une como nave doble
  if (G.rescue) {
    const r = G.rescue; r.t += dt;
    if (p.dead) { if (r.t > 6) G.rescue = null; }
    else {
      const tx = p.x + CONFIG.ship.dualGap / 2, ty = p.y, dx = tx - r.x, dy = ty - r.y, L = Math.hypot(dx, dy);
      if (L < 8) {
        const alive = p.ships.filter(s => s.alive);
        if (alive.length === 1) { alive[0].off = -CONFIG.ship.dualGap / 2; p.ships = [alive[0], newShip(CONFIG.ship.dualGap / 2)]; say('¡Nave doble!', p.x, p.y - 40, '#3ee07a'); sfx(600, 0.4, 'triangle', 0.06, 1200); }
        else addScore(CONFIG.aliens.rescueBonus, p.x, p.y - 30, '#3ee07a');
        G.rescue = null;
      } else { r.x += dx / L * 300 * dt; r.y += dy / L * 300 * dt; }
    }
  }
  G.aliens = G.aliens.filter(a => !a.dead);
}

function updateProjectiles(dt) {
  const wind = ev('wind', 0) * (G.windDir || 1), fall = ev('fall', 1), zz = ev('zigzag', 0), bs = ev('bulletSpeed', 1);
  for (const b of G.pb) {
    b.y -= CONFIG.ship.bulletSpeed * bs * dt; b.x += wind * 0.6 * dt;
    if (zz && !b.laser) { b.t = (b.t || 0) + dt; b.x += Math.cos(b.t * 14) * zz * dt * 2.2; }
    if (b.y < -10 || b.x < -10 || b.x > W + 10) b.dead = true;
  }
  const RC = CONFIG.powers.R;
  for (const k of G.rk) {
    k.y -= RC.speed * dt;
    G.parts.push({ x: k.x + rand(-2, 2), y: k.y + 14, vx: rand(-20, 20), vy: 80, life: 0.3, color: '#ffb066', size: 2.5 });
    const limit = G.r.type === 'jefe' ? 20 : BAND + 10;
    if (k.y < limit) { k.dead = true; rocketBoom(k.x, k.y); }
  }
  const p = G.p;
  for (const e of G.ep) {
    if (e.kind === 'fire') {
      const sh = aliveShips(); if (sh.length) {
        const t = sh[0], want = Math.atan2(t.y - e.y, t.x - e.x);
        let da = want - e.a; while (da > Math.PI) da -= 6.283; while (da < -Math.PI) da += 6.283;
        e.a += clamp(da, -e.turn * dt, e.turn * dt);
      }
      e.x += Math.cos(e.a) * e.sp * dt; e.y += Math.sin(e.a) * e.sp * dt; e.life -= dt;
      if (Math.random() < 0.5) G.parts.push({ x: e.x, y: e.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, color: '#ff9a3a', size: 2 });
      if (e.life <= 0 || e.y < BAND - 20) e.dead = true;
    } else {
      if (e.kind === 'tile') e.vy += CONFIG.tiles.accel * dt;
      const m = e.kind === 'bullet' ? ev('enemyBullet', 1) : fall;
      e.x += (e.vx * m + wind * 0.5) * dt; e.y += e.vy * m * dt;
      if (e.rot !== undefined) e.rot += (e.spin || 8) * dt;
      if (e.kind === 'shell' && (e.x < 10 || e.x > W - 10)) { e.vx = -e.vx; e.x = clamp(e.x, 10, W - 10); }
    }
    if (e.y > H + 40 || e.x < -40 || e.x > W + 40) e.dead = true;
  }
  for (const it of G.items) { it.t += dt; it.vy = Math.min(it.maxV, it.vy + it.g * dt); it.y += it.vy * fall * dt; it.x += (it.vx + Math.sin(it.t * 3) * 15 + wind * 0.5) * dt; it.x = clamp(it.x, 12, W - 12); if (it.y > H + 20) it.dead = true; }
}
/* ===== Drones aliados y orbe ===== */
function updateDrones(dt) {
  const p = G.p, D = CONFIG.drones, n = HG.drones.length, F = FORMATIONS[G.form] || FORMATIONS.escuadra, sc = shipScale(p);
  const live = !p.dead && G.r.phase !== 'clear' && G.r.phase !== 'intro';
  HG.drones.forEach((d, i) => {
    const o = F.pos(i, n, G.t), tx = clamp(p.x + o.x * sc, 8, W - 8), ty = clamp(p.y + o.y * sc, BAND + 34, H - 6);
    if (d.x === undefined) { d.x = tx; d.y = ty; }
    d.x += (tx - d.x) * Math.min(1, dt * D.follow); d.y += (ty - d.y) * Math.min(1, dt * D.follow);
    if (d.pulse > 0) d.pulse -= dt;
    if (d.hitT > 0) d.hitT -= dt;
    if (!live) return;
    const count = k => d.items.filter(x => x === k).length;
    const nl = count('laser'), np = count('pulso'), nm = count('iman');
    if (nl) { d.fireT = (d.fireT || 0) - dt * nl; if (d.fireT <= 0) { G.pb.push({ x: d.x, y: d.y - 8, dmg: D.laser.damage, laser: true }); d.fireT = D.laser.every; } }
    if (np) {
      d.pulseT = (d.pulseT ?? D.pulso.every) - dt * np;
      if (d.pulseT <= 0) { d.pulseT = D.pulso.every; d.pulse = 0.35; for (const e of G.ep) if (!e.dead && e.kind !== 'tile' && d2(d.x, d.y, e.x, e.y) < D.pulso.radius ** 2) { e.dead = true; burst(e.x, e.y, '#3ee07a', 4, 60); } }
    }
    const be = fb('blockEvery');
    if (be) {
      d.blockT = (d.blockT || 0) - dt;
      if (d.blockT <= 0) for (const e of G.ep) {
        if (!e.dead && e.kind !== 'tile' && d2(d.x, d.y, e.x, e.y) < (10 + e.r) ** 2) { e.dead = true; d.blockT = be; d.hitT = 0.2; burst(e.x, e.y, '#b48cff', 8, 90); sfx(620, 0.06, 'triangle', 0.04, 400); break; }
      }
    }
    if (d.charges > 0) for (const e of G.ep) {
      if (!e.dead && e.kind !== 'tile' && d2(d.x, d.y, e.x, e.y) < (D.escudo.radius + e.r) ** 2) {
        e.dead = true; d.charges--; d.hitT = 0.2; burst(e.x, e.y, '#7cc4ff', 8, 90); sfx(520, 0.08, 'triangle', 0.04, 300);
        if (d.charges <= 0) break;
      }
    }
    if (nm) for (const it of G.items) {
      if (d2(p.x, p.y, it.x, it.y) < (D.iman.radius * nm) ** 2) { const dx = p.x - it.x, dy = p.y - it.y, L = Math.hypot(dx, dy) || 1; it.x += dx / L * D.iman.pull * dt; it.y += dy / L * D.iman.pull * dt; }
    }
  });
}
function spawnOrbe() {
  const side = Math.random() < 0.5 ? -1 : 1, y = rand(300, 470);
  G.orbe = { x: side < 0 ? -20 : W + 20, y, y0: y, dir: -side, t: 0, state: 'fly' };
  sfx(1200, 0.2, 'sine', 0.03, 900);
}
function captureOrbe() {
  const o = G.orbe; if (!o || o.state !== 'fly') return;
  missionStat('orbe'); if (HG.drones.length >= CONFIG.drones.max) gainMoney('prismas', CONFIG.money.prismas.orbeFull, o.x, o.y);
  o.state = 'fall'; o.ft = 0; o.sx = o.x; o.sy = o.y; o.curl = rand(-90, 90);
  say('¡Orbe derribado!', o.x, o.y - 20, '#3df0ff', 1.4); sfx(300, 0.6, 'square', 0.05, 1200);
}
function updateOrbe(dt) {
  const o = G.orbe, O = CONFIG.orbe; if (!o) return;
  o.t += dt;
  if (o.state === 'fly') {
    o.x += o.dir * O.speed * dt; o.y = o.y0 + Math.sin(o.t * 2.5) * O.wave;
    if ((o.dir > 0 && o.x > W + 30) || (o.dir < 0 && o.x < -30)) G.orbe = null;
    return;
  }
  const p = G.p; if (p.dead) return;
  o.ft += dt;
  const u = Math.min(1, o.ft / O.fallTime), e = u * u * (3 - 2 * u), cx = o.sx + o.curl, cy = o.sy - 40;
  o.x = (1 - e) ** 2 * o.sx + 2 * (1 - e) * e * cx + e * e * p.x;
  o.y = (1 - e) ** 2 * o.sy + 2 * (1 - e) * e * cy + e * e * p.y;
  if (u >= 1) { joinDrone(o.x, o.y); G.orbe = null; }
}
function joinDrone(x, y) {
  addScore(CONFIG.orbe.pts, x, y - 20, '#3df0ff');
  if (HG.drones.length >= CONFIG.drones.max) return;
  HG.drones.push({ cls: 'dron', items: [null], rounds: 0, x, y, charges: 0, fireT: 0, pulseT: CONFIG.drones.pulso.every });
  saveHangar();
  say(`¡Nuevo dron aliado! (${HG.drones.length}/${CONFIG.drones.max})`, W / 2, G.p.y - 60, '#3df0ff', 1.8); sfx(660, 0.4, 'triangle', 0.06, 1320);
}
function rocketBoom(x, y) {
  const RC = CONFIG.powers.R, RAD = RC.radius * (1 + fb('rocket')), R2 = RAD ** 2;
  G.rocketHits = 0;
  G.booms.push({ x, y, t: 0, r: RAD }); sfx(80, 0.5, 'sawtooth', 0.08, 30);
  burst(x, y, '#ff7a1a', 30, 260); burst(x, y, '#ffd23a', 16, 180);
  for (const e of G.ep) if (!e.dead && d2(x, y, e.x, e.y) < R2 + e.r * e.r) {
    e.dead = true; G.rocketHits++;
    if (e.kind === 'tile') { addScore(CONFIG.tiles.pts, e.x, e.y, '#ffb066'); missionStat('tiles'); gainScrap(CONFIG.scrap.tile); }
    else if (e.kind === 'shell' || e.kind === 'alien') addScore(100, e.x, e.y);
  }
  G.inRocket = true;
  for (const a of G.aliens) if (!a.dead && a.state !== 'wait' && d2(x, y, a.x, a.y) < R2) damageAlien(a, RC.alienDamage);
  G.inRocket = false;
  if (G.orbe && G.orbe.state === 'fly' && d2(x, y, G.orbe.x, G.orbe.y) < (RAD + CONFIG.orbe.r) ** 2) captureOrbe();
  const h = G.h;
  if (h.boss && G.r.phase === 'boss' && d2(x, y, h.x, h.y - 18 * h.scale) < (RAD + 20 * h.scale) ** 2) hurtHero(RC.heroDamage);
  if (G.rocketHits) missionStat('rocketKills', G.rocketHits);
}
function hurtHero(dmg) {
  const h = G.h; h.hp = Math.max(0, h.hp - dmg); h.flash = 0.1;
  addScore(CONFIG.boss.hitPts); if (Math.random() < 0.3) sfx(1300, 0.04, 'square', 0.02);
}

function collide() {
  const p = G.p, ships = aliveShips(), sR = CONFIG.ship.radius * shipScale(p), h = G.h;
  // disparos del jugador
  for (const b of G.pb) {
    if (b.dead) continue;
    const br = b.big ? 5 : 3;
    for (const a of G.aliens) {
      if (a.dead || a.state === 'wait') continue;
      if (Math.abs(a.x - b.x) < a.r + br && Math.abs(a.y - b.y) < a.r + br) { b.dead = true; damageAlien(a, b.dmg); break; }
      if (a.captive && Math.abs(a.x - b.x) < 12 && Math.abs(a.y - 26 - b.y) < 12) { b.dead = true; a.captive = false; burst(a.x, a.y - 26, '#fff', 16); say('Nave perdida', a.x, a.y - 40, '#ff5f5f'); break; }
    }
    if (b.dead) continue;
    const ob = G.orbe;
    if (ob && ob.state === 'fly' && d2(b.x, b.y, ob.x, ob.y) < (CONFIG.orbe.r + br + 2) ** 2) { b.dead = true; ob.ping = 0.12; burst(b.x, b.y + 4, '#ffffff', 3, 60); if (G.t - lastShotSfx > 0.1) { sfx(1800, 0.04, 'square', 0.02); lastShotSfx = G.t; } continue; }
    for (const e of G.ep) {
      if (e.dead || e.kind === 'fire' || e.kind === 'bullet') continue;
      if (d2(b.x, b.y, e.x, e.y) < (e.r + br) ** 2) {
        b.dead = true;
        if (e.kind === 'tile') {
          const td = b.big ? 1 : (b.laser ? 0 : fb('tileDmg'));
          if (td > 0) { e.hp -= td; burst(e.x, e.y, '#c98b4a', 6, 80); if (e.hp <= 0) { e.dead = true; addScore(CONFIG.tiles.pts, e.x, e.y, '#ffb066'); missionStat('tiles'); gainScrap(CONFIG.scrap.tile); burst(e.x, e.y, '#c98b4a', 20, 200); sfx(140, 0.2, 'square', 0.05, 60); } }
          else sfx(1500, 0.03, 'square', 0.015);
        } else { e.hp -= b.dmg; if (e.hp <= 0) { e.dead = true; addScore(100, e.x, e.y); burst(e.x, e.y, '#c9a6ff', 10); } }
        break;
      }
    }
    if (b.dead) continue;
    if (h.boss && G.r.phase === 'boss' && Math.abs(b.x - h.x) < 18 * h.scale && b.y < h.y && b.y > h.y - 40 * h.scale) { b.dead = true; hurtHero(b.dmg); }
  }
  // cohetes contra cosas
  for (const k of G.rk) {
    if (k.dead) continue;
    let boom = (G.orbe && G.orbe.state === 'fly' && d2(k.x, k.y, G.orbe.x, G.orbe.y) < (CONFIG.orbe.r + 8) ** 2) || G.aliens.some(a => !a.dead && a.state !== 'wait' && d2(k.x, k.y, a.x, a.y) < (a.r + 6) ** 2)
      || G.ep.some(e => !e.dead && e.kind !== 'bullet' && d2(k.x, k.y, e.x, e.y) < (e.r + 6) ** 2)
      || (h.boss && G.r.phase === 'boss' && Math.abs(k.x - h.x) < 14 * h.scale && k.y < h.y && k.y > h.y - 40 * h.scale);
    if (boom) { k.dead = true; rocketBoom(k.x, k.y); }
  }
  // daño a la nave
  if (canHurt()) {
    for (const e of G.ep) {
      if (e.dead) continue;
      for (const sh of ships) {
        if (!sh.s.alive) continue;
        if (d2(e.x, e.y, sh.x, sh.y) < (e.r + sR) ** 2) {
          e.dead = true;
          if (e.kind === 'tile') {
            if (!CONFIG.tiles.ignoresShield && p.shield > 0) damageShip(sh.s, 0);
            else if (CONFIG.tiles.killsAllShips) killAllShips(); else killShip(sh.s);
            say('¡Bloque!', sh.x, sh.y - 30, '#ff5f5f');
          } else { damageShip(sh.s, e.dmg); burst(e.x, e.y, '#fff', 6, 80); }
          break;
        }
      }
      if (!canHurt()) break;
    }
  }
  if (canHurt()) {
    for (const a of G.aliens) {
      if (a.dead || a.state === 'wait' || a.state === 'form') continue;
      for (const sh of ships) {
        if (sh.s.alive && d2(a.x, a.y, sh.x, sh.y) < (a.r + sR) ** 2) { killAlien(a); damageShip(sh.s, CONFIG.aliens.contactDamage); break; }
      }
      if (!canHurt()) break;
    }
  }
  // objetos
  for (const it of G.items) {
    if (it.dead) continue;
    for (const sh of ships) {
      if (d2(it.x, it.y, sh.x, sh.y) < ((12 + sR) * (1 + fb('pickup'))) ** 2) {
        it.dead = true; ITEMS[it.kind].get(p); addScore(CONFIG.score.item); missionStat('items');
        say(ITEMS[it.kind].label, sh.x, sh.y - 34, '#ffe08a'); sfx(990, 0.15, 'triangle', 0.06, 1500);
        break;
      }
    }
  }
  G.pb = G.pb.filter(b => !b.dead); G.rk = G.rk.filter(k => !k.dead); G.ep = G.ep.filter(e => !e.dead); G.items = G.items.filter(i => !i.dead);
  G.aliens = G.aliens.filter(a => !a.dead);
}

/* ===== Dibujo ===== */
function rect(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
function circ(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); }
function ell(x, y, rx, ry, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.283); ctx.fill(); }
function poly(pts, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); }
function text(t, x, y, size, c, align = 'center', weight = 800) { ctx.font = `${weight} ${size}px Rubik, system-ui, sans-serif`; ctx.textAlign = align; ctx.fillStyle = c; ctx.fillText(t, x, y); }

function drawBand() {
  const g = ctx.createLinearGradient(0, 0, 0, BAND); g.addColorStop(0, '#2a1a5e'); g.addColorStop(1, '#f0805a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, BAND);
  circ(395, 78, 24, 'rgba(255,214,130,.9)');
  const sx = G.scrollX;
  for (let k = 0; k < 5; k++) { const x = ((k * 150 - sx * 0.25) % 750 + 750) % 750 - 120; ell(x, FLOOR_Y + 4, 90, 46, '#7a3f86'); }
  for (let k = 0; k < 6; k++) { const x = ((k * 110 - sx * 0.5) % 660 + 660) % 660 - 80; ell(x, FLOOR_Y + 6, 55, 26, '#9c4d7a'); }
  ctx.globalAlpha = 0.75;
  for (let k = 0; k < 4; k++) { const x = ((k * 170 - sx * 0.12 - G.t * 6) % 680 + 680) % 680 - 80, y = 22 + (k % 2) * 18; ell(x, y, 26, 8, '#ffe9f0'); ell(x + 18, y - 4, 16, 8, '#ffe9f0'); }
  ctx.globalAlpha = 1;
  // piso
  const first = Math.floor(sx / TILE);
  for (let i = first; i <= first + Math.ceil(W / TILE) + 1; i++) {
    if (G.missing.has(i)) continue;
    let x = i * TILE - sx, y = FLOOR_Y;
    const w = G.tileWarn.find(q => q.i === i);
    if (w) { x += Math.sin(G.t * 60) * 2; y += 1; }
    drawTile(x, y, w);
  }
  // torre de meta
  const tx = G.towerWX - sx;
  if (tx < W + 40 && G.r.type !== 'jefe') drawTower(tx);
  for (const c of G.crates) drawCrate(c);
  for (const c of G.critters) drawCritter(c.sx(), FLOOR_Y, c.dir);
  drawHero(G.h);
  const sh = ctx.createLinearGradient(0, BAND - 4, 0, BAND + 10); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = sh; ctx.fillRect(0, BAND, W, 10);
}
function drawTile(x, y, warn) {
  rect(x, y, TILE, TILE, warn ? '#e8a060' : '#c98b4a');
  rect(x, y, TILE, 6, '#3fbf8f'); rect(x, y + 6, TILE, 2, '#2a8f68');
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, TILE - 1.5, TILE - 1.5);
  rect(x + 6, y + 16, 8, 3, '#a8703a'); rect(x + 18, y + 23, 9, 3, '#a8703a');
}
function drawTower(x) {
  rect(x, 30, 72, FLOOR_Y - 30, '#5b4a8a'); rect(x - 4, 24, 80, 12, '#6e5ca6');
  for (let k = 0; k < 4; k++) rect(x - 4 + k * 22, 14, 14, 12, '#6e5ca6');
  rect(x + 26, FLOOR_Y - 34, 20, 34, '#2a1f45'); ctx.beginPath(); ctx.fillStyle = '#2a1f45'; ctx.arc(x + 36, FLOOR_Y - 34, 10, Math.PI, 0); ctx.fill();
  rect(x + 12, 52, 10, 14, '#ffd27a'); rect(x + 50, 52, 10, 14, '#ffd27a');
  const px = x - 24; rect(px - 1.5, 10, 3, FLOOR_Y - 10, '#e8e2f5'); circ(px, 9, 4, '#ffd23a');
  poly([px + 2, G.flagY, px + 26, G.flagY + 9, px + 2, G.flagY + 18], '#2ec4b6');
  circ(px + 10, G.flagY + 9, 3, '#fff');
}
function drawCrate(c) {
  const x = c.sx(), y = CRATE_Y - (c.bump > 0 ? Math.sin(c.bump / 0.2 * Math.PI) * 6 : 0);
  if (c.life < 2) ctx.globalAlpha = Math.max(0, c.life / 2);
  rect(x, y, CRATE, CRATE, c.used ? '#7a6a5a' : '#b06a2e');
  ctx.strokeStyle = c.used ? '#5a4a3a' : '#6a3a14'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, CRATE - 2, CRATE - 2);
  if (!c.used) {
    const cx = x + CRATE / 2, cy = y + CRATE / 2, p = 1 + Math.sin(G.t * 5) * 0.15;
    poly([cx, cy - 9 * p, cx + 3, cy - 3, cx + 9 * p, cy, cx + 3, cy + 3, cx, cy + 9 * p, cx - 3, cy + 3, cx - 9 * p, cy, cx - 3, cy - 3], '#ffd23a');
  } else { rect(x + 6, y + 12, 16, 3, '#5a4a3a'); }
  ctx.globalAlpha = 1;
}
function drawCritter(x, y, dir) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir < 0 ? 1 : -1, 1);
  const b = Math.sin(G.t * 8) * 1.5;
  ell(0, -5, 13, 5, '#a6e36b');
  ctx.strokeStyle = '#a6e36b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(-13, -17 + b); ctx.moveTo(-6, -8); ctx.lineTo(-7, -18 - b); ctx.stroke();
  circ(-13, -17 + b, 2.5, '#1a1a2e'); circ(-7, -18 - b, 2.5, '#1a1a2e');
  drawSpiral(3, -13, 9, 0);
  ctx.restore();
}
function drawSpiral(x, y, r, rot) {
  circ(x, y, r, '#8c4fd6');
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.strokeStyle = '#e9d6ff'; ctx.lineWidth = 1.6; ctx.beginPath();
  for (let a = 0; a < 12; a += 0.3) { const rr2 = a / 12 * (r - 2); ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  ctx.stroke(); ctx.restore();
}
function drawHero(h) {
  if (h.y < -80) return;
  const def = h.boss ? BOSS_POWERS[h.power] : END_POWERS[h.power];
  const suit = def && def.suit;
  const body = suit ? '#f6f3ea' : '#ff8a2a', trim = suit ? '#ff5a2a' : '#2ec4b6', belly = suit ? '#ffd9c2' : '#ffe6c4';
  ctx.save(); ctx.translate(h.x, h.y); ctx.scale(h.scale * (h.face < 0 ? -1 : 1), h.scale);
  if (h.boss || h.power) { ctx.globalAlpha = 0.25 + Math.sin(G.t * 6) * 0.1; ell(0, -20, 22, 26, h.boss ? '#ff4a6a' : '#ffd23a'); ctx.globalAlpha = 1; }
  if (h.flash > 0) ctx.globalAlpha = 0.5;
  const step = h.ground ? Math.sin(h.walk) * 2 : 0;
  rect(-8, -6 + step, 6, 6, '#4a2a1a'); rect(2, -6 - step, 6, 6, '#4a2a1a');
  ell(0, -16, 11, 11, body); ell(1, -14, 6, 7, belly);
  const arm = h.throwT > 0 ? -14 : -4; rect(8, -18, 4, 8, body); rect(8, -18 + (arm < -10 ? -8 : 0), 4, 8, body);
  poly([-9, -34, -6, -47, -1, -37], body); poly([1, -37, 6, -47, 9, -34], body);
  poly([-7, -36, -6, -43, -3, -37], belly); poly([3, -37, 6, -43, 7, -36], belly);
  ell(0, -30, 10, 9, body);
  circ(-3, -31, 3, '#fff'); circ(5, -31, 3, '#fff'); circ(-2, -31, 1.6, '#1a1030'); circ(6, -31, 1.6, '#1a1030');
  circ(2, -26, 1.4, '#5a2a1a');
  rect(-10, -23, 20, 4, trim);
  const wv = Math.sin(G.t * 10) * 3; poly([-9, -23, -22, -24 + wv, -20, -18 + wv, -9, -19], trim);
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawShip(x, y, s, col, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.globalAlpha = alpha;
  const f = 3 + Math.random() * 3; poly([-3, 13, 3, 13, 0, 13 + f * 1.5], '#ff9a3a');
  poly([0, -17, 5, -5, 16, 7, 16, 12, 6, 9, 3, 14, -3, 14, -6, 9, -16, 12, -16, 7, -5, -5], col);
  ctx.strokeStyle = 'rgba(20,10,50,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  poly([10, 5, 16, 7, 16, 12, 11, 10], 'rgba(20,10,50,.35)'); poly([-10, 5, -16, 7, -16, 12, -11, 10], 'rgba(20,10,50,.35)');
  ell(0, -3, 3, 6, '#1d2f7a'); ell(-0.8, -5, 1, 2.5, '#9fd0ff');
  ctx.restore(); ctx.globalAlpha = 1;
}
function drawAlien(type, x, y, flash, rot = 0, dmg = false) {
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  const fl = Math.sin(clockT * 12 + x) * 3;
  if (type === 'chispa') {
    poly([-6, -2, -15, -8 - fl, -13, 4], '#a8f6ff'); poly([6, -2, 15, -8 - fl, 13, 4], '#a8f6ff');
    poly([0, -11, 8, 0, 0, 11, -8, 0], flash ? '#fff' : '#3df0ff'); circ(0, 0, 3, '#c2185b');
  } else if (type === 'medusa') {
    ctx.strokeStyle = '#ff9ad0'; ctx.lineWidth = 2; ctx.beginPath();
    for (let k = -1.5; k <= 1.5; k++) { ctx.moveTo(k * 5, 2); ctx.quadraticCurveTo(k * 5 + fl, 8, k * 5 - fl * 0.5, 14); }
    ctx.stroke();
    ctx.fillStyle = flash ? '#fff' : '#ff5fb0'; ctx.beginPath(); ctx.arc(0, 2, 12, Math.PI, 0); ctx.closePath(); ctx.fill();
    circ(-4, -3, 2.4, '#2a0a2a'); circ(4, -3, 2.4, '#2a0a2a');
  } else {
    const c = flash ? '#fff' : dmg ? '#ff9a3a' : '#7ae04a';
    ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-14, 2, 7, -1.2 + fl * 0.05, 1.6); ctx.stroke(); ctx.beginPath(); ctx.arc(14, 2, 7, 1.5, 4.3 - fl * 0.05); ctx.stroke();
    poly([-8, -12, 8, -12, 13, 0, 8, 12, -8, 12, -13, 0], c);
    circ(0, 0, 5.5, '#fff'); circ(0, 1, 2.8, '#1a1030');
  }
  ctx.restore();
}
function drawItem(it) {
  const x = it.x, y = it.y, b = Math.sin(it.t * 6) * 1.5;
  if (it.kind === 'berry') { circ(x, y, 9, '#d6336c'); circ(x - 3, y - 3, 2.5, '#ff9ac0'); poly([x, y - 9, x + 8, y - 14, x + 4, y - 7], '#3fbf8f'); }
  else if (it.kind === 'star') {
    ctx.globalAlpha = 0.35; ell(x, y - 12, 4, 12, '#ffd23a'); ctx.globalAlpha = 1;
    const p = 11 + b; poly([x, y - p, x + 3, y - 3, x + p, y, x + 3, y + 3, x, y + p, x - 3, y + 3, x - p, y, x - 3, y - 3], '#ffd23a'); circ(x, y, 3, '#fff');
  } else if (it.kind === 'astro') {   // astro: rombo dorado pálido, sin letra
    const r = 7 + b * 0.5; poly([x, y - r, x + r * 0.7, y, x, y + r, x - r * 0.7, y], CONFIG.money.astros.color); circ(x, y, 2, '#fff');
  } else if (it.kind === 'prisma') {  // prisma: triángulo rosa que brilla
    ctx.globalAlpha = 0.3 + 0.2 * Math.sin(it.t * 8); circ(x, y, 14, CONFIG.money.prismas.color); ctx.globalAlpha = 1;
    poly([x, y - 11, x + 10, y + 7, x - 10, y + 7], CONFIG.money.prismas.color); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (it.kind === 'acc') {
    circ(x, y, 10, '#cfd8e6'); circ(x, y, 6, '#2a2f45');
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + it.t * 2; circ(x + Math.cos(a) * 10, y + Math.sin(a) * 10, 2.6, '#cfd8e6'); }
    circ(x, y, 2.5, '#ffd23a');
  } else {
    const k = it.kind.slice(4), c = COLOR_POWERS[k].color, pts = [];
    for (let i = 0; i < 6; i++) pts.push(x + Math.cos(i * 1.047 + 0.52) * 11, y + Math.sin(i * 1.047 + 0.52) * 11);
    poly(pts, c); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
    text(k, x, y + 5, 13, '#fff');
  }
}
function drawDrone(d) {
  const C = DRONE_CLASSES[d.cls];
  if (d.charges > 0) { ctx.globalAlpha = d.hitT > 0 ? 0.8 : 0.3; ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
  if (d.pulse > 0) { ctx.globalAlpha = d.pulse / 0.35; ctx.strokeStyle = '#3ee07a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x, d.y, CONFIG.drones.pulso.radius * (1 - d.pulse / 0.35) + 8, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
  circ(d.x, d.y, 7, '#2a2f45');
  ctx.strokeStyle = C.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(d.x, d.y, 6, 0, 6.283); ctx.stroke();
  if (d.cls === 'iris') { circ(d.x, d.y, 3.4, C.color); circ(d.x, d.y, 1.5, '#120a2e'); } else circ(d.x, d.y, 2.4, C.color);
  d.items.forEach((k, j) => { if (k) circ(d.x - (d.items.length - 1) * 4 + j * 8, d.y + 10, 2, ACCESSORIES[k].color); });
}
function drawOrbe(o) {
  if (o.state === 'fall' && Math.floor(G.t * 14) % 2) return;
  const fall = o.state === 'fall', ring = fall ? '#3df0ff' : '#ff4a6a';
  circ(o.x, o.y, CONFIG.orbe.r, o.ping > 0 ? '#fff' : '#4a2a3a');
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(G.t * 3); ctx.strokeStyle = ring; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(0, 0, CONFIG.orbe.r - 1, 0, 6.283); ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
  circ(o.x, o.y, 3.5, fall ? '#3df0ff' : '#ffd23a');
  if (o.ping > 0) o.ping -= 1 / 60;
}
function drawRobot(x, y) {
  circ(x, y, 7, '#cfd8e6'); circ(x, y, 3, '#3ee07a');
  ctx.strokeStyle = '#cfd8e6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y - 12); ctx.stroke(); circ(x, y - 12, 2, '#3ee07a');
}
function bar(x, y, w, h, frac, c, bg = 'rgba(255,255,255,.15)') { rect(x, y, w, h, bg); rect(x, y, w * clamp(frac, 0, 1), h, c); }

function draw() {
  ctx.clearRect(0, 0, W, H);
  rect(0, BAND, W, H - BAND, '#0a0620');
  for (const s of G.stars) { ctx.globalAlpha = s.b; rect(s.x, s.y, s.s > 90 ? 2 : 1.5, s.s > 90 ? 3 : 1.5, '#cfc6ff'); }
  ctx.globalAlpha = 1;
  drawBand();
  for (const it of G.items) drawItem(it);
  // rayo del comandante
  for (const a of G.aliens) if (a.state === 'beam') {
    const prog = Math.min(1, a.t / 0.5), bw = CONFIG.aliens.beamWidth;
    ctx.globalAlpha = 0.28 + Math.sin(G.t * 20) * 0.06;
    poly([a.x - 10, a.y + 12, a.x + 10, a.y + 12, a.x + bw * prog, a.y + 12 + 290 * prog, a.x - bw * prog, a.y + 12 + 290 * prog], '#6ff7ff');
    ctx.globalAlpha = 0.5; ctx.strokeStyle = '#d6fdff'; ctx.lineWidth = 2;
    for (let k = 0; k < 5; k++) { const yy = a.y + 20 + ((G.t * 120 + k * 58) % 280) * prog, ww = 10 + (bw - 10) * ((yy - a.y) / 300); ctx.beginPath(); ctx.moveTo(a.x - ww, yy); ctx.lineTo(a.x + ww, yy); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  for (const a of G.aliens) {
    if (a.state === 'wait') continue;
    if (a.captive) drawShip(a.x, a.y - 26, 0.9, '#ff8080');
    drawAlien(a.type, a.x, a.y, a.flash > 0, a.state === 'grabbed' ? G.t * 8 : 0, a.hp < CONFIG.aliens.types[a.type].hp);
  }
  if (G.capture) drawShip(G.capture.x, G.capture.y, 1, '#ff8080');
  if (G.rescue && !G.p.dead) drawShip(G.rescue.x, G.rescue.y, 1, '#f2f2f8', 0.85);
  for (const e of G.ep) {
    if (e.kind === 'bullet') { circ(e.x, e.y, 4, '#ff5f5f'); circ(e.x, e.y, 2, '#fff'); }
    else if (e.kind === 'shell') drawSpiral(e.x, e.y, 10, e.rot);
    else if (e.kind === 'alien') drawAlien(e.type, e.x, e.y, false, e.rot);
    else if (e.kind === 'fire') { circ(e.x, e.y, 8, '#ff7a1a'); circ(e.x, e.y, 5, '#ffd23a'); circ(e.x, e.y, 2, '#fff'); }
    else if (e.kind === 'tile') { ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot); drawTile(-TILE / 2, -TILE / 2, false); ctx.restore(); }
  }
  if (G.orbe) drawOrbe(G.orbe);
  for (const b of G.pb) { if (b.laser) { rect(b.x - 1, b.y - 8, 2, 12, '#ff6a8a'); continue; } if (b.big) { rect(b.x - 2.5, b.y - 9, 5, 14, '#ffe08a'); rect(b.x - 1, b.y - 9, 2, 14, '#fff'); } else { rect(b.x - 1.5, b.y - 7, 3, 10, '#9fe8ff'); rect(b.x - 0.5, b.y - 7, 1, 10, '#fff'); } }
  for (const k of G.rk) { rect(k.x - 3, k.y - 10, 6, 18, '#ff4a4a'); poly([k.x - 3, k.y - 10, k.x + 3, k.y - 10, k.x, k.y - 16], '#fff'); }
  // naves
  const p = G.p;
  if (!p.dead) {
    const blink = (p.invulnT > 0 && Math.floor(G.t * 12) % 2) || (p.shieldBlinkT > 0 && Math.floor(G.t * 16) % 2);
    const col = shipColor(p), sc = shipScale(p);
    for (const sh of aliveShips()) {
      if (!blink) drawShip(sh.x, sh.y, sc, sh.s.flash > 0 ? '#ff8080' : col);
      if (p.shield > 0) {
        const fr = p.shield / CONFIG.powers.A.hits;
        ctx.globalAlpha = (p.shieldFlash > 0 ? 0.9 : 0.25 + 0.45 * fr) * (p.shield === 1 ? 0.6 + Math.sin(G.t * 14) * 0.3 : 1);
        ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 1 + 2 * fr; ctx.beginPath(); ctx.arc(sh.x, sh.y, 22 * sc, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = 0.12 + 0.12 * fr; circ(sh.x, sh.y, 22 * sc, '#3aa0ff'); ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(10,20,60,.8)'; ctx.lineWidth = 1.5;
        const cracks = CONFIG.powers.A.hits - p.shield;
        for (let c = 0; c < cracks; c++) { const a0 = c * 2.1 + 0.6; ctx.beginPath(); ctx.moveTo(sh.x + Math.cos(a0) * 22 * sc, sh.y + Math.sin(a0) * 22 * sc); ctx.lineTo(sh.x + Math.cos(a0 + 0.2) * 14 * sc, sh.y + Math.sin(a0 + 0.2) * 14 * sc); ctx.lineTo(sh.x + Math.cos(a0 - 0.1) * 9 * sc, sh.y + Math.sin(a0 - 0.1) * 9 * sc); ctx.stroke(); }
      }
    }
    if (p.shieldBlinkT > 0 && Math.floor(G.t * 16) % 2) { ctx.globalAlpha = 0.5; ctx.strokeStyle = '#7cc4ff'; ctx.lineWidth = 1; for (const sh of aliveShips()) { ctx.beginPath(); ctx.arc(sh.x, sh.y, 22 * sc, 0, 6.283); ctx.stroke(); } ctx.globalAlpha = 1; }
    if (p.robotT > 0) { const rad = CONFIG.powers.V.orbit * sc + (p.ships.length > 1 ? 14 : 0); drawRobot(p.x + Math.cos(p.robotA) * rad, p.y + Math.sin(p.robotA) * rad * 0.8); }
  }
  for (const d of HG.drones) if (d.x !== undefined) drawDrone(d);
  for (const b of G.booms) { const u = b.t / 0.45; ctx.globalAlpha = 1 - u; circ(b.x, b.y, b.r * (0.4 + 0.6 * u), '#ff7a1a'); circ(b.x, b.y, b.r * 0.6 * (0.4 + 0.6 * u), '#ffd23a'); ctx.globalAlpha = 1; }
  for (const q of G.parts) { ctx.globalAlpha = Math.min(1, q.life * 2); rect(q.x, q.y, q.size, q.size, q.color); }
  ctx.globalAlpha = 1;
  for (const t of G.texts) { ctx.globalAlpha = Math.min(1, t.life * 2); text(t.text, t.x, t.y, 14, t.color); }
  ctx.globalAlpha = 1;
  drawHud();
  if (G.banner) {
    const a = Math.min(1, G.banner.t * 2);
    ctx.globalAlpha = a; rect(0, 390, W, 74, 'rgba(10,6,32,.75)');
    text(G.banner.text, W / 2, 424, 26, '#ff7a1a'); text(G.banner.sub, W / 2, 450, 15, '#f3eefc', 'center', 600); ctx.globalAlpha = 1;
  }
  if (G.paused && !G.over) { rect(0, 0, W, H, 'rgba(10,6,32,.6)'); text('Pausa', W / 2, 410, 34, '#fff'); text('Presiona P para seguir', W / 2, 440, 15, '#b9addb', 'center', 600); }
}
function drawHud() {
  const p = G.p, R = G.r, h = G.h;
  // arriba: puntos, ronda y avance
  rect(0, BAND, W, 26, 'rgba(10,6,32,.55)');
  text(String(G.score).padStart(6, '0'), 10, BAND + 18, 15, '#fff', 'left');
  text(`Ronda ${R.n}`, W / 2, BAND + 18, 14, '#2ec4b6');
  const sm = streakMult(); if (G.streak > 0) text(`${sm > 1 ? '×' + sm + ' ' : ''}racha ${G.streak}`, 84, BAND + 18, 12, sm > 1 ? '#ffd23a' : '#b9addb', 'left', 700);
  // segunda fila: drones, evento y misión
  rect(0, BAND + 26, W, 18, 'rgba(10,6,32,.4)');
  if (HG.drones.length) text(`${HG.drones.length} drones · ${(FORMATIONS[G.form] || FORMATIONS.escuadra).name}${formationPower() ? ' ' + Math.round(formationPower() * 100) + '%' : ''}`, 6, BAND + 39, 11, '#3df0ff', 'left', 700);
  if (G.ev) text(EVENTS[G.ev].name + (G.ev === 'viento' ? (G.windDir > 0 ? ' →' : ' ←') : ''), W / 2, BAND + 39, 11, '#9fe8ff', 'center', 700);
  if (G.mission) { const m = G.mission, M = MISSIONS[m.key];
    const st = m.done ? '✔' : m.failed ? '✘' : M.goal ? `${Math.min(m.prog, M.goal)}/${M.goal}` : '…';
    text(`${M.name} ${st}`, W - 6, BAND + 39, 11, m.done ? '#3ee07a' : m.failed ? '#ff8a8a' : '#ffe08a', 'right', 700); }
  let right = '';
  if (R.phase === 'run') right = `${Math.ceil(R.scrollDur - R.runT + R.intenseDur)} s`;
  else if (R.phase === 'intense') right = `¡${Math.ceil(R.intenseDur - R.intT)} s!`;
  else if (R.phase === 'flag') right = `${Math.ceil(R.intenseDur)} s`;
  text(right, W - 10, BAND + 18, 15, R.phase === 'intense' ? '#ff7a1a' : '#fff', 'right');
  if (R.type !== 'jefe') bar(0, BAND + 24, W, 2, R.phase === 'run' ? R.runT / R.scrollDur : 1, '#ff7a1a', 'rgba(255,255,255,.08)');
  if (h.boss && h.maxHp) {
    rect(60, 4, W - 120, 16, 'rgba(10,6,32,.7)');
    bar(64, 8, W - 128, 8, h.hp / h.maxHp, '#ff4a6a');
    text(`Pipo · ${BOSS_POWERS[h.power].name}`, W / 2, 34, 12, '#fff');
  }
  // abajo: vida, reservas, monedas, cohetes
  rect(0, H - 30, W, 30, 'rgba(10,6,32,.85)');
  const ships = p.dead ? [] : p.ships;
  ships.forEach((s, i) => { bar(8, H - 24 + i * 10, 70, 7, s.hp / maxHp(), s.hp > 40 ? '#3ee07a' : '#ff5f5f'); });
  for (let i = 0; i < Math.min(G.lives, 5); i++) drawShip(92 + i * 14, H - 15, 0.42, '#f2f2f8');
  if (G.lives > 5) text('+' + (G.lives - 5), 92 + 5 * 14, H - 10, 11, '#fff', 'left');
  // poderes guardados: una casilla por cada uno que puedes guardar
  let x = 178;
  Object.keys(COLOR_POWERS).forEach((k, i) => {
    const c = COLOR_POWERS[k].color, n = p.inv[k], max = CONFIG.powers.stack[k];
    text(`${i + 1}${k}`, x, H - 10, 11, c, 'left', 700); x += 20;
    for (let j = 0; j < max; j++) {
      if (j < n) rect(x, H - 21, 8, 13, c);
      else { ctx.strokeStyle = c; ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, H - 20.5, 7, 12); ctx.globalAlpha = 1; }
      x += 10;
    }
    x += 8;
  });
  // cohetes: 5 casillas
  x += 4;
  for (let j = 0; j < CONFIG.powers.R.maxRockets; j++) { drawRocketIcon(x + 5, H - 15, j < p.rockets); x += 13; }
  const st = [];
  if (p.starT > 0) st.push(`Cometa ${Math.ceil(p.starT)}`);
  if (p.bigT > 0) st.push(`Grande ${Math.ceil(p.bigT)}`);
  if (p.robotT > 0) st.push(`Robot ${Math.ceil(p.robotT)}`);
  if (p.shield) st.push(`Escudo ${p.shield}`);
  ctx.font = '700 11px Rubik, sans-serif';
  if (st.length) { rect(W - 168, H - 48, 168, 18, 'rgba(10,6,32,.6)'); text(st.join(' · '), W - 6, H - 35, 11, '#ffe08a', 'right', 700); }
}
function drawRocketIcon(x, y, full) {
  const c = full ? '#ff4a4a' : 'rgba(255,255,255,.25)';
  poly([x, y - 9, x + 3.5, y - 4, x - 3.5, y - 4], full ? '#ffd0d0' : c);
  rect(x - 3, y - 4, 6, 10, c);
  poly([x - 3, y + 2, x - 6, y + 7, x - 3, y + 6], c); poly([x + 3, y + 2, x + 6, y + 7, x + 3, y + 6], c);
}

/* ===== Pantallas y arranque ===== */
const ov = document.getElementById('ov'), ovT = document.getElementById('ovT'), ovP = document.getElementById('ovP'), ovR = document.getElementById('ovR');
const playBtn = document.getElementById('play'), hiEl = document.getElementById('hi'), roundsEl = document.getElementById('rounds');
let startAt = 1;
const starts = [1, 5, 10, 11, 21];
roundsEl.innerHTML = starts.map(n => `<button type="button" data-n="${n}" aria-pressed="${n === 1}">${n}${n === 11 || n === 21 ? ' jefe' : n % 5 === 0 ? ' ★' : ''}</button>`).join('');
roundsEl.addEventListener('click', e => { e.stopPropagation(); const b = e.target.closest('button'); if (!b) return; startAt = +b.dataset.n; roundsEl.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
function showHi() { let v = 0; try { v = +localStorage.getItem('brinco-hi') || 0; } catch (e) {} hiEl.textContent = v ? `Récord: ${v}` : ''; }
showHi();
function startGame() {
  if (ov.hidden) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); AC.resume(); } catch (e) { AC = null; }
  down.clear(); pressed.clear();
  newGame(startAt); ov.hidden = true; hasFocus = true; try { cv.focus(); } catch (e) {}
}
playBtn.addEventListener('click', startGame);
const hgBonus = document.getElementById('hgBonus'), hgUp = document.getElementById('hgUp'), hgShop = document.getElementById('hgShop');
const hg = document.getElementById('hg'), hgInfo = document.getElementById('hgInfo'), hgForm = document.getElementById('hgForm'), hgList = document.getElementById('hgList'), hgInv = document.getElementById('hgInv');
function renderHangar() {
  hgForm.innerHTML = Object.entries(FORMATIONS).map(([k, f]) => `<option value="${k}"${k === HG.formation ? ' selected' : ''}>${f.name}</option>`).join('');
  const reward = G && G.reward && G.reward.length ? ` Esta ronda ganaste: ${G.reward.join(', ')}.` : '';
  const m = G && G.mission, M = m && MISSIONS[m.key];
  const mis = M ? ` Misión "${M.name}": ${m.done ? `cumplida, +${m.paid} Astros${m.prisma ? ' y 1 Prisma' : ''}` : 'no cumplida'}.` : '';
  const mr = (G && G.moneyRound) || { astros: 0, prismas: 0 };
  const nextP = CONFIG.money.prismas.everyMissions - HG.missionsDone % CONFIG.money.prismas.everyMissions;
  hgInfo.innerHTML = `<b style="color:${CONFIG.money.astros.color}">◆ ${HG.astros} Astros</b> (+${mr.astros}) · <b style="color:${CONFIG.money.prismas.color}">▲ ${HG.prismas} Prismas</b> (+${mr.prismas}) · <b>Chatarra: ${HG.scrap}</b>${G && G.scrapRound ? ` (+${G.scrapRound})` : ''}.${mis} Te faltan ${nextP} misiones para el siguiente Prisma.<br>${HG.drones.length} de ${CONFIG.drones.max} drones. Todo se guarda en este navegador aunque pierdas.${reward}`;
  hgUp.innerHTML = Object.entries(UPGRADES).map(([k, U]) => {
    const lv = HG.ups[k], max = U.costs.length, cost = U.costs[lv];
    const btn = lv >= max ? '<small>Nivel máximo</small>' : `<button type="button" data-up="${k}"${HG.scrap < cost ? ' disabled' : ''}>Mejorar · ${cost} chatarra</button>`;
    return `<div class="dr"><b>${U.name} ${lv}/${max}</b><small>${U.desc}</small>${btn}</div>`;
  }).join('');
  const price = pr => Object.entries(pr).map(([k, v]) => `${v} ${CONFIG.money[k].name}`).join(' + ');
  hgShop.textContent = Object.values(SHOP_ITEMS).map(it => `${it.name} (${price(it.price)}): ${it.desc}.`).join(' ') + ' La tienda abre próximamente; tus Astros y Prismas se guardan.';
  renderBonus();
  // total de cada accesorio = equipado en drones + libre en el inventario
  const eq = {}; for (const k in ACCESSORIES) eq[k] = 0;
  for (const d of HG.drones) for (const k of d.items) if (k && k in eq) eq[k]++;
  hgInv.innerHTML = '<b>Tu equipo</b><br>' + Object.keys(ACCESSORIES).map(k =>
    `<span style="color:${ACCESSORIES[k].color}">${ACCESSORIES[k].name}</span>: ${eq[k] + HG.inv[k]} en total · ${eq[k]} equipado${eq[k] === 1 ? '' : 's'} · ${HG.inv[k]} libre${HG.inv[k] === 1 ? '' : 's'}`).join('<br>');
  hgList.innerHTML = HG.drones.length ? HG.drones.map((d, i) => {
    const C = DRONE_CLASSES[d.cls], nx = C.next && DRONE_CLASSES[C.next];
    const slots = d.items.map((cur, sI) => `<select data-d="${i}" data-s="${sI}" aria-label="${C.name} ${i + 1}, accesorio ${sI + 1}"><option value="">Vacío</option>${Object.keys(ACCESSORIES).filter(k => k === cur || HG.inv[k] > 0).map(k => `<option value="${k}"${k === cur ? ' selected' : ''}>${ACCESSORIES[k].name}</option>`).join('')}</select>`).join('');
    const ev = nx ? (d.rounds >= CONFIG.drones.evolveRounds ? `<button type="button" data-ev="${i}">Evolucionar a ${nx.name}</button>` : `<small>${nx.name} en ${CONFIG.drones.evolveRounds - d.rounds} ronda(s)</small>`) : '';
    return `<div class="dr"><span class="orb" style="--c:${C.color}"></span><b>${C.name} ${i + 1}</b>${slots}${ev}</div>`;
  }).join('') : '<p>Aún no tienes drones. Derriba un orbe con un cohete para ganar uno.</p>';
}
function renderBonus() {
  const f = FORMATIONS[HG.formation] || FORMATIONS.escuadra, pw = formationPower();
  hgBonus.textContent = `${f.desc}. ` + (pw ? `Fuerza del bono: ${Math.round(pw * 100)}%.` : `Se activa con ${CONFIG.drones.bonusMin} drones.`);
}
function openHangar() { G.hangar = true; renderHangar(); hg.hidden = false; }
function closeHangar() { if (!G || !G.hangar) return; hg.hidden = true; G.hangar = false; startRound(G.r.n + 1); try { cv.focus(); } catch (e) {} }
hgForm.addEventListener('change', () => { if (FORMATIONS[hgForm.value]) { HG.formation = hgForm.value; saveHangar(); renderBonus(); } });
hgList.addEventListener('change', e => {
  const sel = e.target, d = HG.drones[+sel.dataset.d], sI = +sel.dataset.s;
  if (!d || !(sI >= 0 && sI < d.items.length)) return;
  const prev = d.items[sI], nv = sel.value || null;
  if (nv && nv !== prev && !(HG.inv[nv] > 0)) { renderHangar(); return; }
  if (prev) HG.inv[prev]++;
  if (nv) HG.inv[nv]--;
  d.items[sI] = nv; saveHangar(); renderHangar();
});
hgList.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-ev]'); if (!b) return;
  const d = HG.drones[+b.dataset.ev], C = d && DRONE_CLASSES[d.cls];
  if (!C || !C.next || d.rounds < CONFIG.drones.evolveRounds) return;
  d.cls = C.next; while (d.items.length < DRONE_CLASSES[d.cls].slots) d.items.push(null);
  saveHangar(); renderHangar(); sfx(500, 0.4, 'triangle', 0.06, 1500);
});
hgUp.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('button[data-up]'); if (!b) return;
  const k = b.dataset.up, U = UPGRADES[k]; if (!U) return;
  const lv = HG.ups[k], cost = U.costs[lv];
  if (cost === undefined || HG.scrap < cost) return;
  HG.scrap -= cost; HG.ups[k]++; saveHangar();
  if (k === 'blindaje' && G) for (const s of G.p.ships) if (s.alive) s.hp += 10;
  renderHangar(); sfx(600, 0.3, 'triangle', 0.06, 1200);
});
document.getElementById('hgGo').addEventListener('click', closeHangar);
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; clockT += dt;
  try {
    if (G) {
      if (hit('pause') && !G.over) G.paused = !G.paused;
      if (hit('mute')) muted = !muted;
      if (!G.paused && !G.hangar && !(G.over && G.overT <= 0)) {
        if (G.over) { G.overT -= dt; G.t += dt; for (const q of G.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; } G.parts = G.parts.filter(q => q.life > 0); if (G.overT <= 0) showOver(); }
        else update(dt);
      }
      draw();
      if (!hasFocus && !G.over && !G.paused && !G.hangar) { rect(0, H / 2 - 30, W, 60, 'rgba(10,6,32,.8)'); text('Haz clic aquí para usar el teclado', W / 2, H / 2 + 6, 17, '#ffd23a'); }
    } else idle(dt);
  } catch (err) { if (!frame.warned) { frame.warned = true; console.error(err); } }
  pressed.clear();
}
function showOver() {
  ovT.textContent = 'Fin del juego';
  ovP.textContent = `Puntos: ${G.score}. Llegaste a la ronda ${G.round}.`;
  playBtn.textContent = 'Jugar de nuevo'; ov.hidden = false; showHi();
}
// Pantalla de espera detrás del menú
const idleStars = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: rand(20, 90) }));
let idleT = 0;
function idle(dt) {
  idleT += dt; rect(0, 0, W, H, '#0a0620');
  for (const s of idleStars) { s.y = (s.y + s.s * dt) % H; rect(s.x, s.y, 1.5, 1.5, '#cfc6ff'); }
  drawShip(W / 2 + Math.sin(idleT) * 60, 700, 1.4, '#f2f2f8');
  drawAlien('comandante', W / 2, 180 + Math.sin(idleT * 2) * 6, false);
  drawAlien('medusa', W / 2 - 60, 220, false); drawAlien('medusa', W / 2 + 60, 220, false);
  drawAlien('chispa', W / 2 - 110, 250, false); drawAlien('chispa', W / 2 + 110, 250, false);
}
window.BRINCO = { CONFIG, get G() { return G; }, step(dt) { if (G && !G.over) { update(dt); draw(); } pressed.clear(); } };
requestAnimationFrame(frame);
