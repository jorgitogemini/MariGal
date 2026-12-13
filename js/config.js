// Brinco Estelar · reglas numéricas, drones y formaciones.
// Cambia los valores aquí y recarga la página.

/* =====================================================================
   CONFIG: todas las reglas numéricas del juego. Cambia aquí y recarga.
   Tiempos en segundos, velocidades en píxeles por segundo,
   vida y daño en puntos de vida.
   ===================================================================== */
const CONFIG = {
  canvas: { w: 480, h: 800 },

  // Teclas (KeyboardEvent.code). Agrega o cambia las que quieras.
  controls: {
    left:   ['KeyA', 'ArrowLeft'],
    right:  ['KeyD', 'ArrowRight'],
    up:     ['KeyW', 'ArrowUp'],
    down:   ['KeyS', 'ArrowDown'],
    power1: ['Digit1', 'Numpad1'],   // usa poder V (verde)
    power2: ['Digit2', 'Numpad2'],   // usa poder A (azul)
    power3: ['Digit3', 'Numpad3'],   // usa poder R (rojo)
    rocket: ['Space'],               // lanza cohete
    fire:   ['KeyJ'],                // disparo manual, solo si autoFire es false
    pause:  ['KeyP', 'Escape'],
    mute:   ['KeyM'],
  },
  autoFire: true,                    // disparo normal automático

  // Duración y estructura de las rondas
  round: {
    normalScroll: 110,   // recorrido del héroe hasta la torre
    normalIntense: 10,   // segundos intensos tras la bandera
    bossEvery: 5,        // ronda de jefe cada 5 rondas
    bossScroll: 60,      // en ronda de jefe llega antes
    bossIntense: 60,     // y ataca un minuto intenso
    fullBossFirst: 11,   // pelea completa: 11, 21, 31...
    fullBossEvery: 10,
    introTime: 2.2,
    clearTime: 3.2,
  },

  // Nave del jugador
  ship: {
    hp: 100,             // vida de cada nave
    lives: 2,            // naves de reserva al empezar
    extraLifeEvery: 30000,
    speed: 270, vSpeed: 200,
    minY: 560, maxY: 760, startY: 728,
    radius: 12,          // tamaño de impacto
    fireCooldown: 0.17,
    maxBullets: 3,       // disparos en pantalla por cada nave
    bulletSpeed: 640,
    bulletDamage: 1,
    dualGap: 34,
    respawnDelay: 1.4, invulnTime: 2.2,
  },

  big:  { duration: 20, scale: 1.6, damageMult: 1.5 },            // Baya titán
  star: { duration: 30, speedMult: 1.6, fireMult: 0.45, extraBullets: 4 }, // Cometa

  // Poderes de color (se guardan como monedas y se usan con 1, 2, 3)
  powers: {
    stack: { V: 3, A: 3, R: 1 },   // cuántas de cada color puedes guardar
    V: { duration: 25, healOnUse: 25, healPerSec: 4, orbit: 34 },
    A: { hits: 3, breakBlink: 1.5 },
    R: { rockets: 5, maxRockets: 5,  // R solo se usa cuando ya gastaste tus cohetes
         speed: 520, radius: 78, alienDamage: 3, heroDamage: 8, cooldown: 0.35 },
  },

  // Alienígenas
  aliens: {
    types: {
      chispa:     { hp: 1, pts: 50,  divePts: 100, r: 12 },
      medusa:     { hp: 1, pts: 80,  divePts: 160, r: 13 },
      comandante: { hp: 2, pts: 150, divePts: 400, r: 15 },
    },
    rowTypes: ['comandante', 'medusa', 'medusa', 'chispa', 'chispa'],
    cols: 8, slotW: 46, slotH: 36, topY: 200,
    baseCount: 14, perRound: 2, bossRoundFactor: 0.5,
    entryTime: 1.7, entryStagger: 0.12, waveDelay: 2,
    diveStart: 3.0, diveStep: 0.15, diveMin: 1.1,
    diveSpeed: 210, diveSpeedPerRound: 6,
    shotsPerDive: 2, bulletSpeed: 260, bulletDamage: 15,
    contactDamage: 35,
    beamChance: 0.35, beamTime: 2.6, beamWidth: 70, beamY: 470,
    rescueBonus: 1000,
  },

  // Héroe (Pipo)
  hero: {
    startX: 140, speed: 120, scrollSpeed: 70,
    gravity: 1400, jumpV: 470, stompV: 360, poleV: 560,
    actionEvery: [2.4, 4],               // entre acciones normales
    actions: { berry: 3, grab: 2 },      // pesos de cada acción
    crateEvery: [3, 5.5], critterEvery: [4, 8],
    shellSpeed: 300, shellDamage: 25, shellHp: 2,
    thrownAlienSpeed: 280, thrownAlienDamage: 30,
    berryFlight: 2.2,
    stompPts: 100,
  },

  // Bloques del piso que caen
  tiles: {
    killsAllShips: true,   // destruye la nave, o ambas si vas doble
    ignoresShield: true,   // el escudo no salva de un bloque
    warn: 0.7,             // tiempo de aviso (el bloque tiembla)
    everyEarly: [10, 16],  // al inicio y durante la ronda
    everyLate: [2.5, 4.5], // al casi terminar
    lateFrom: 0.8,         // a partir del 80 % del recorrido
    speed: 60, accel: 300,
    hp: 2,                 // golpes de disparo grande para romperlo
    regrow: 5, pts: 300,
  },

  // Qué sueltan los bloques sorpresa (pesos)
  drops: {
    table: [
      { item: 'coinV', w: 22 }, { item: 'coinA', w: 22 }, { item: 'coinR', w: 22 },
      { item: 'star', w: 10 }, { item: 'berry', w: 12 }, { item: 'acc', w: 5 }, { item: 'prisma', w: 1 }, { item: null, w: 12 },
    ],
    fallSpeed: 110,
  },

  // Poderes del héroe al tocar la bandera
  endPowers: {
    gigante: { scale: 1.6, cadence: 2.2, every: 0.9 },
    traje:   { cadence: 1, every: 0.9, fireSpeed: 190, turnRate: 1.0, fireDamage: 20, fireLife: 5 },
  },
  intense: { diveMult: 2, tileEvery: [1.6, 3] },

  // Pelea completa contra el héroe
  boss: {
    hpBase: 60, hpPerTier: 20, hitPts: 10, defeatBonus: 5000,
    titan:    { scale: 1.7, every: 0.75 },
    brasa:    { scale: 1.35, every: 1.5, spread: 0.35 },
    derrumbe: { scale: 1.4, every: 1.0 },
  },

  score: { item: 100, roundClear: 1000 },

  // Racha: enemigos derribados seguidos sin recibir daño suben el multiplicador de puntos
  streak: { steps: [10, 25, 45], mults: [2, 3, 4] },   // con 10 derribos ×2, 25 ×3, 45 ×4

  // Monedas de la tienda (la tienda está pendiente). No son las monedas V, A y R de poderes.
  // Astros: moneda común. Prismas: moneda exclusiva para equipo y mejoras premium.
  money: {
    astros:  { name: 'Astros',  color: '#ffe9a0',
               roundClear: 10, boss5: 40, jefe: 100,   // al ganar la ronda o vencer al jefe
               dropChance: 0.12, dropValue: 3,         // probabilidad de que un alien derribado suelte un astro
               bossRoundMult: 2 },                     // las misiones pagan el doble en rondas de jefe
    prismas: { name: 'Prismas', color: '#ff7ce0',
               boss5: 1, jefe: 3,                      // al vencer al jefe
               everyMissions: 5,                       // 1 prisma por cada 5 misiones cumplidas
               orbeFull: 1,                            // derribar un orbe cuando ya tienes 8 drones
               crateWeight: 1 },                       // peso en la tabla de cajas (muy raro)
  },

  // Chatarra: se junta al derribar cosas y compra mejoras permanentes en el hangar
  scrap: { alien: 1, comandante: 3, tile: 2, boss: 25, roundClear: 5 },

  // Eventos de ronda: cambian la nave, tus disparos y la física
  events: { from: 3, chance: 0.4 },   // desde la ronda 3, 40% de probabilidad por ronda

  // Tienda (pendiente). Lo comprado se guarda; por ahora nada se puede comprar.
  shop: { open: false, doubleTapMs: 300, doubleTapDist: 50 },

  // Orbe enemigo: solo cae con un cohete y se vuelve dron aliado
  orbe: { firstDelay: 15, every: [20, 40], speed: 90, wave: 40, r: 10, fallTime: 1.3, pts: 500 },

  // Drones aliados (se guardan en el navegador)
  drones: {
    max: 8,
    evolveRounds: 3,        // rondas con el jugador para poder evolucionar a Iris
    accessoryPerRound: 1,   // accesorios que ganas al superar una ronda (si tienes drones)
    follow: 8,              // qué tan rápido siguen su lugar en la formación
    bonusMin: 2,            // drones necesarios para activar el bono de formación
    laser:  { every: 0.6, damage: 0.5 },
    escudo: { charges: 3, radius: 16 },   // golpes que bloquea por ronda
    iman:   { radius: 130, pull: 220 },
    pulso:  { every: 6, radius: 70 },
  },
};

/* ===== Drones aliados ===== */
// Clases de dron. Agrega aquí las 2 clases futuras con su número de accesorios.
const DRONE_CLASSES = {
  dron: { name: 'Dron', slots: 1, color: '#3df0ff', next: 'iris' },
  iris: { name: 'Iris', slots: 2, color: '#b48cff', next: null },
};
// Accesorios que se equipan en los drones
const ACCESSORIES = {
  laser:  { name: 'Láser',  color: '#ff4a6a' },
  escudo: { name: 'Escudo', color: '#3aa0ff' },
  iman:   { name: 'Imán',   color: '#ffd23a' },
  pulso:  { name: 'Pulso',  color: '#3ee07a' },
};
// Formaciones: posición de cada dron respecto a la nave
// Bono de cada formación con su costo. Cada valor es el máximo, con 8 drones.
// El bono crece con tus drones (un Iris cuenta 1.5) y se activa desde 2 drones.
//   fire: cadencia de disparo · armor: menos daño recibido · speed: velocidad de la nave
//   pickup: alcance para recoger · score: puntos extra · tileDmg: daño de tu disparo normal a bloques
//   rocket: radio de los cohetes · heal: curación del robot V · blockEvery: cada dron bloquea 1 disparo cada N s
// Un valor negativo es el costo.
const FORMATIONS = {
  // Escuadra: tu dibujo. 1 atrás al centro; con 2 se abren atrás (1 izquierda, 2 derecha);
  // 3 justo detrás de la cola; 4 al fondo; 5 y 6 a los lados; 7 y 8 en las puntas.
  escuadra: { name: 'Escuadra', desc: 'Equilibrada: más cadencia y menos daño recibido, sin costo',
    bonus: { fire: 0.10, armor: 0.10 },
    pos(i, n) {
      if (n === 1) return { x: 0, y: 36 };
      const P = [[-10, 36], [10, 36], [0, 22], [0, 50], [26, 4], [-26, 4], [44, 4], [-44, 4]];
      const q = P[i] || [0, 36]; return { x: q[0], y: q[1] };
    } },
  ala: { name: 'Ala en V', desc: 'Ataque: mucha más cadencia, pero recibes más daño',
    bonus: { fire: 0.25, armor: -0.15 },
    pos(i) { const sd = i % 2 ? 1 : -1, k = Math.floor(i / 2) + 1; return { x: sd * k * 22, y: k * 16 }; } },
  orbita: { name: 'Órbita', desc: 'Defensa: cada dron bloquea disparos, pero te mueves más lento',
    bonus: { blockEvery: 8, speed: -0.10 },
    pos(i, n, t) { const a = t * 1.6 + i / n * 6.283; return { x: Math.cos(a) * 44, y: Math.sin(a) * 32 }; } },
  linea: { name: 'Línea', desc: 'Botín: recoges desde más lejos y ganas más puntos, pero disparas más lento',
    bonus: { pickup: 0.5, score: 0.10, fire: -0.10 },
    pos(i) { const sd = i % 2 ? 1 : -1, k = Math.floor(i / 2) + 1; return { x: sd * (16 + k * 20), y: 4 }; } },
  escolta: { name: 'Escolta', desc: 'Rompebloques: tu disparo normal daña bloques, pero te mueves más lento',
    bonus: { tileDmg: 0.34, speed: -0.15 },
    pos(i, n) { const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.38; return { x: Math.cos(a) * 54, y: Math.sin(a) * 48 }; } },
  cometa: { name: 'Cometa', desc: 'Velocidad: te mueves más rápido, pero disparas más lento',
    bonus: { speed: 0.25, fire: -0.10 },
    pos(i, n, t) { return { x: Math.sin(t * 4 - i * 0.7) * (3 + i * 2), y: 22 + i * 10 }; } },
  anillo: { name: 'Anillo', desc: 'Cohetes: explosiones más grandes, pero el robot V cura menos',
    bonus: { rocket: 0.30, heal: -0.25 },
    pos(i, n, t) { const a = t * 0.6 + i / n * 6.283; return { x: Math.cos(a) * 30, y: Math.sin(a) * 26 }; } },
};
