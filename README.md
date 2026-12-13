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

El disparo normal es automático. Para dispararlo con una tecla, cambia `autoFire` a `false` en `js/config.js`; la tecla es J.

## Archivos

| Archivo | Qué contiene |
|---|---|
| `index.html` | La página, la pantalla de inicio, el hangar y la guía lateral |
| `css/estilos.css` | Estilos de la página |
| `js/config.js` | Todas las reglas numéricas, controles, clases de dron, accesorios y formaciones |
| `js/registros.js` | Objetos que caen, poderes de color y poderes del héroe |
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
- `DRONE_CLASSES`, `ACCESSORIES`, `FORMATIONS`: clases de dron (Dron e Iris), accesorios y formaciones.

Para agregar un objeto o un poder nuevo, agrega una entrada en `js/registros.js`.

## Guardado

El récord y el hangar (drones, accesorios y formación) se guardan en el navegador con `localStorage`. Se conservan aunque pierdas la partida.
