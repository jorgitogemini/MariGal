// Brinco Estelar · registros de objetos y poderes.
// Agrega entradas aquí para nuevos objetos, poderes de color o poderes del héroe.

/* ===== Registros: agrega entradas aquí para nuevos poderes ===== */
// Objetos que la nave puede atrapar
const ITEMS = {
  berry: { label: 'Baya titán', get(p) { p.bigT = CONFIG.big.duration; } },
  star:  { label: 'Cometa',     get(p) { p.starT = CONFIG.star.duration; } },
  coinV: { label: 'Moneda V',   get(p) { if (p.inv.V >= CONFIG.powers.stack.V) { say('V lleno', p.x, p.y - 54, '#ffe08a'); return; } p.inv.V++; } },
  coinA: { label: 'Moneda A',   get(p) { if (p.inv.A >= CONFIG.powers.stack.A) { say('A lleno', p.x, p.y - 54, '#ffe08a'); return; } p.inv.A++; } },
  coinR: { label: 'Moneda R',   get(p) { if (p.inv.R >= CONFIG.powers.stack.R) { say('R lleno', p.x, p.y - 54, '#ffe08a'); return; } p.inv.R++; } },
  acc:   { label: 'Accesorio',  get() { const k = pick(Object.keys(ACCESSORIES)); HG.inv[k]++; saveHangar(); say(ACCESSORIES[k].name + ' al inventario', G.p.x, G.p.y - 54, ACCESSORIES[k].color); } },
};
// Poderes de color que se activan con 1, 2, 3
const COLOR_POWERS = {
  V: { key: 'power1', color: '#3ee07a', name: 'Robot reparador',
       use(p) { p.robotT = CONFIG.powers.V.duration; heal(p, CONFIG.powers.V.healOnUse); },
       active(p) { return p.robotT > 0; } },
  A: { key: 'power2', color: '#3aa0ff', name: 'Escudo',
       use(p) { p.shield = CONFIG.powers.A.hits; p.shieldBlinkT = 0; },
       active(p) { return p.shield > 0 || p.shieldBlinkT > 0; } },
  R: { key: 'power3', color: '#ff4a4a', name: 'Cohetes',
       ready(p) { return p.rockets === 0; }, notReady: 'Aún tienes cohetes',
       use(p) { p.rockets = Math.min(CONFIG.powers.R.maxRockets, p.rockets + CONFIG.powers.R.rockets); },
       active(p) { return p.rockets > 0; } },
};
// Poderes del héroe al final de la ronda
const END_POWERS = {
  gigante: { name: 'Gigante', run(h) { kickShell(h.x, h.y - 20 * h.scale); } },
  traje:   { name: 'Traje blanco', suit: true, run(h) { fireball(h, 0); } },
};
// Poderes del héroe en la pelea completa
const BOSS_POWERS = {
  titan:    { name: 'Titán', run(h) { kickShell(h.x, h.y - 20 * h.scale); } },
  brasa:    { name: 'Brasa eterna', suit: true, run(h) { const s = CONFIG.boss.brasa.spread; for (const a of [-s, 0, s]) fireball(h, a); } },
  derrumbe: { name: 'Derrumbe', run(h) { if (Math.random() < 0.55) queueTile(); else kickShell(h.x, h.y - 20 * h.scale); } },
};
