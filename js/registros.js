// Brinco Estelar · registros de objetos, poderes, misiones, mejoras, eventos y tienda.
// Agrega entradas aquí para ampliar el juego sin tocar la lógica.

/* ===== Registros: agrega entradas aquí para nuevos poderes ===== */
// Objetos que la nave puede atrapar
const ITEMS = {
  berry: { label: 'Baya titán', get(p) { p.bigT = CONFIG.big.duration; } },
  star:  { label: 'Cometa',     get(p) { p.starT = CONFIG.star.duration; } },
  coinV: { label: 'Moneda V',   get(p) { if (p.inv.V >= CONFIG.powers.stack.V) { say('V lleno', p.x, p.y - 54, '#ffe08a'); return; } p.inv.V++; } },
  coinA: { label: 'Moneda A',   get(p) { if (p.inv.A >= CONFIG.powers.stack.A) { say('A lleno', p.x, p.y - 54, '#ffe08a'); return; } p.inv.A++; } },
  coinR: { label: 'Moneda R',   get(p) { if (p.inv.R >= CONFIG.powers.stack.R) { say('R lleno', p.x, p.y - 54, '#ffe08a'); return; } p.inv.R++; } },
  astro: { label: 'Astro',  get() { gainMoney('astros', it_value(), G.p.x, G.p.y - 54); } },
  prisma:{ label: 'Prisma', get() { gainMoney('prismas', 1, G.p.x, G.p.y - 54); } },
  acc:   { label: 'Accesorio',  get() { const k = pick(Object.keys(ACCESSORIES)); HG.inv[k]++; G.gotAcc.push(ACCESSORIES[k].name); saveHangar(); say(ACCESSORIES[k].name + ' al inventario', G.p.x, G.p.y - 54, ACCESSORIES[k].color); } },
};
// Poderes de color que se activan con 1, 2, 3
const COLOR_POWERS = {
  V: { key: 'power1', color: '#3ee07a', name: 'Robot reparador',
       use(p) { p.robotT = CONFIG.powers.V.duration; heal(p, CONFIG.powers.V.healOnUse * (1 + fb('heal'))); },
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

/* ===== Progreso: misiones, mejoras, eventos y tienda ===== */
// Misiones de ronda: una al azar por ronda; pagan Astros.
// goal + stat: se cumple al llegar a la meta. keep: se cumple si la condición sigue viva al ganar la ronda.
const MISSIONS = {
  rompebloques: { name: 'Rompebloques',  desc: 'Destruye 3 bloques que caen', stat: 'tiles', goal: 3, reward: 30 },
  intocable:    { name: 'Intocable',     desc: 'No recibas daño en la parte intensa', keep: 'hurtIntense', reward: 40 },
  cazaorbes:    { name: 'Caza de orbes', desc: 'Derriba un orbe con un cohete', stat: 'orbe', goal: 1, reward: 50, ok: () => HG.drones.length < CONFIG.drones.max },
  recolector:   { name: 'Recolector',    desc: 'Atrapa 5 objetos', stat: 'items', goal: 5, reward: 25 },
  exterminador: { name: 'Exterminador',  desc: 'Derriba 25 alienígenas', stat: 'aliens', goal: 25, reward: 30 },
  comandantes:  { name: 'Sin mando',     desc: 'Derriba 3 Comandantes', stat: 'cmd', goal: 3, reward: 35 },
  sinrayo:      { name: 'Libre del rayo', desc: 'Que ningún Comandante te capture', keep: 'captured', reward: 25 },
  enracha:      { name: 'En racha',      desc: 'Llega a racha ×3', stat: 'maxMult', goal: 3, reward: 35 },
  explosivo:    { name: 'Explosivo',     desc: 'Elimina 6 enemigos u objetos con cohetes', stat: 'rocketKills', goal: 6, reward: 40 },
  superviviente:{ name: 'Superviviente', desc: 'Termina la ronda sin perder una vida', keep: 'livesLost', reward: 30 },
};
// Mejoras permanentes que se compran con chatarra en el hangar
const UPGRADES = {
  blindaje:   { name: 'Blindaje',   desc: '+10 de vida máxima por nivel', costs: [20, 40, 70, 110, 160] },
  canon:      { name: 'Cañón',      desc: '+5% de cadencia por nivel', costs: [25, 50, 85, 130, 180] },
  motor:      { name: 'Motor',      desc: '+5% de velocidad por nivel', costs: [20, 40, 70, 110, 160] },
  reparacion: { name: 'Reparación', desc: 'Cura 10 de vida al empezar cada ronda, por nivel', costs: [30, 70, 120] },
  bodega:     { name: 'Bodega',     desc: 'Empiezas cada partida con 1 robot V guardado', costs: [120] },
};
// Eventos de ronda. Cada uno cambia la nave, tus disparos y la física.
//   wind: empuje lateral (px/s) · pull: jala la nave hacia abajo · glide: inercia de la nave (0 = ninguna)
//   jitter: tirones de la nave · bulletSpeed / bulletDmg: tus disparos · zigzag: tus disparos ondulan
//   fall: velocidad de caída de objetos, bloques y caparazones · enemyBullet: velocidad de disparos enemigos
const EVENTS = {
  viento:     { name: 'Viento solar',      desc: 'Te empuja de lado y desvía disparos y objetos', wind: 70 },
  pesada:     { name: 'Gravedad pesada',   desc: 'Tu nave se hunde, tus disparos van lentos y todo cae más rápido', pull: 70, bulletSpeed: 0.8, fall: 1.35 },
  ingravidez: { name: 'Ingravidez',        desc: 'Tu nave patina, tus disparos van rápido y todo cae lento', glide: 2.5, bulletSpeed: 1.3, fall: 0.65 },
  iones:      { name: 'Tormenta de iones', desc: 'Tu nave da tirones, tus disparos ondulan y pegan más fuerte', jitter: 90, zigzag: 60, bulletDmg: 1.25, enemyBullet: 0.8 },
};
// Extras de la tienda (pendiente). Quedan desactivados hasta comprarlos.
const SHOP_ITEMS = {
  dobleToque: { name: 'Cohete con doble toque', desc: 'En pantalla táctil, toca dos veces para lanzar un cohete', price: { prismas: 3 } },
};

// Poderes del héroe en la pelea completa
const BOSS_POWERS = {
  titan:    { name: 'Titán', run(h) { kickShell(h.x, h.y - 20 * h.scale); } },
  brasa:    { name: 'Brasa eterna', suit: true, run(h) { const s = CONFIG.boss.brasa.spread; for (const a of [-s, 0, s]) fireball(h, a); } },
  derrumbe: { name: 'Derrumbe', run(h) { if (Math.random() < 0.55) queueTile(); else kickShell(h.x, h.y - 20 * h.scale); } },
};
