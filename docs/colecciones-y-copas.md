# Colecciones y copas

Siete colecciones, tres tacos por colección (raro, épico y legendario), disponibles únicamente como premios de cajas. El premio aleatorio mezcla todas las colecciones. No cambian probabilidades, reglas ni física. Las texturas se generan una vez por acabado y se reutilizan en las vistas previas y en la partida.

Las siete copas temáticas están en **Torneos**. Usan los cuadros, dificultad, guardado y premios del arcade existente. Son ediciones de fans creadas para el juego. Ganar en fácil/normal da plata; difícil/leyenda da oro; ser finalista da bronce. No garantizan un taco de la misma colección.

Los 18 eventos del circuito ahora usan nombres reales; se mantienen sus identificadores, tamaño de cuadro y modalidades adaptadas. Las partidas guardadas, la vitrina y el historial actualizan las etiquetas sin modificar sus resultados.

Referencias de los nombres (no representan un calendario de competición real):
- [APA: torneos individuales](https://poolplayers.com/poolplayer-championships/) y [World Pool Championships](https://poolplayers.com/world-pool-championships/).
- [Matchroom: circuito y torneos](https://www.matchroompool.com/schedule/).
- [WPA: World 8-Ball Championship](https://wpapool.com/sanchez-ruiz-is-predator-world-8-ball-champion/), [Heyball World Championship](https://wpapool.com/2026-wpa-heyball-world-championship/) y [World Heyball Masters](https://wpapool.com/ihpa/).
- [EPBF: European Championships](https://www.epbf.com/tournaments/european-championships/live/1381/information).
- [World Snooker Tour](https://www.wst.tv/about-wst/).

## Verificación

`node --test "web/tests/*.test.mjs"`

Con Playwright instalado: `node web/tools/check-crates-ui.mjs`. Admite `PLAYWRIGHT_MODULE`, `CHROMIUM_PATH` y `VERIFY_URL` (URL de la web publicada). Usa perfiles aislados con datos de prueba; no modifica cuentas ni partidas del usuario. Captura 1280×720 y 844×390 a DPR 2, comprueba los 21 acabados diferentes, filtros, apertura única, equipamiento, persistencia, movimiento reducido y reanudación de copas. Los resultados se guardan en `web/test-results/crates/`.

GitHub Pages ejecuta esta verificación antes de publicar y versiona también `crates.css` para evitar mezclas con caché antigua.
