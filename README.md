# Brinco Estelar

Juego de disparos para el navegador. Manejas una nave abajo de la pantalla mientras Pipo, un héroe saltarín, recorre su nivel arriba y te lanza objetos, caparazones, bloques y alienígenas. Una flota de alienígenas te ataca en formación al mismo tiempo.

Todos los personajes, dibujos y sonidos son originales y se dibujan con código.

## Cómo jugarlo

No necesita instalación ni servidor. Abre `index.html` en tu navegador.

Si prefieres un servidor local:

```
python3 -m http.server 8000
```

Luego abre `http://localhost:8000`.

## Controles

| Tecla | Acción |
|---|---|
| W A S D o flechas | Mover la nave |
| 1 | Usar poder V: robot que repara tus naves |
| 2 | Usar poder A: escudo de 3 impactos |
| 3 | Usar poder R: 5 cohetes (solo cuando ya no te quedan cohetes) |
| Espacio | Lanzar cohete |
| P o Esc | Pausa |
| M | Silenciar |
| Doble toque (pantalla táctil) | Lanzar cohete. Viene apagado: se compra en la tienda, que abre próximamente |

El disparo normal es automático. Para dispararlo con una tecla, cambia `autoFire` a `false` en `js/config.js`; la tecla es J.

## Sistemas del juego

- **Drones aliados:** derriba con un cohete el orbe redondo y se une a tu nave como dron. Puedes tener hasta 8, y un Dron evoluciona a Iris (2 accesorios en vez de 1).
- **Formaciones:** eliges una por ronda en el hangar. Cada una da un bono con un costo, y el bono crece con más drones.
- **Misiones:** cada ronda trae una de 10 misiones. Al cumplirla ganas Astros.
- **Racha:** derribar enemigos seguidos sin recibir daño multiplica tus puntos ×2, ×3 o ×4.
- **Chatarra:** la juntas al derribar cosas y la gastas en el hangar en 5 mejoras permanentes.
- **Eventos de ronda:** desde la ronda 3 puede tocar viento solar, gravedad pesada, ingravidez o tormenta de iones. Cambian tu nave, tus disparos y la física.
- **Monedas de la tienda:** Astros (común) y Prismas (exclusiva, para lo premium). Son distintas de las monedas V, A y R de los poderes. La tienda abre próximamente.

## Archivos

| Archivo | Qué contiene |
|---|---|
| `index.html` | La página, la pantalla de inicio, el hangar y la guía lateral |
| `css/estilos.css` | Estilos de la página |
| `js/config.js` | Todas las reglas numéricas, controles, clases de dron, accesorios y formaciones |
| `js/registros.js` | Objetos que caen, poderes, misiones, mejoras, eventos y artículos de la tienda |
| `js/juego.js` | Lógica, dibujo, sonido y pantallas |

## Dónde cambiar las reglas

Casi todo se ajusta en `js/config.js` sin tocar la lógica:

- `controls`: teclas de cada acción.
- `round`: duración de las rondas, rondas de jefe y pelea completa.
- `ship`: vida, vidas extra, velocidad y disparo de la nave.
- `powers`: poderes V, A y R, y cuántos puedes guardar de cada uno.
- `aliens`, `hero`, `tiles`: enemigos, héroe y bloques que caen.
- `drops`: probabilidad de cada objeto que suelta un bloque.
- `orbe` y `drones`: el orbe enemigo y los drones aliados.
- `streak`: pasos y multiplicadores de la racha.
- `money`: cómo se ganan los Astros y los Prismas.
- `scrap`: cuánta chatarra da cada cosa.
- `events`: desde qué ronda y con qué probabilidad hay eventos.
- `shop`: ajustes de la tienda y del doble toque.
- `DRONE_CLASSES`, `ACCESSORIES`, `FORMATIONS`: clases de dron (Dron e Iris), accesorios y formaciones.

Para agregar un objeto, poder, misión, mejora, evento o artículo de tienda, agrega una entrada en `js/registros.js` (`ITEMS`, `COLOR_POWERS`, `MISSIONS`, `UPGRADES`, `EVENTS`, `SHOP_ITEMS`).

## Guardado

El récord y el hangar (drones, accesorios, formación, Astros, Prismas, chatarra, mejoras y compras) se guardan en el navegador con `localStorage`. Se conservan aunque pierdas la partida.
