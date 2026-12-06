# PraireBall

<img src="web/icons/icon-512.png" width="160" alt="Icono: un perrito de las praderas con chaleco y pajarita sujetando un taco">

PraireBall es un juego de snooker y pool para iOS (Swift, SwiftUI + SpriteKit) con versión web jugable en el navegador (JavaScript + Canvas, desplegable en GitHub Pages).

Vista cenital y controles al estilo de los juegos de billar para móvil, centrado en el snooker y con física realista portada de [pooltool](https://github.com/ekiefl/pooltool).

## Modos

| Modo | Mesa | Reglas |
|---|---|---|
| Snooker 15 rojas | 12 pies (3569 × 1778 mm) | WPBSA: roja/color, faltas de 4 a 7 puntos, bola libre, recolocación de colores, negra de desempate |
| Snooker 6 rojas | 12 pies | Igual que el anterior con 6 rojas |
| 8 Bolas clásico | 9 pies | WPA: saque legal (bola metida o 4 bolas a banda), mesa abierta, grupos, la 8 se canta |
| 9 Bolas | 9 pies | WPA: primero la bola más baja, la 9 gana, tres faltas seguidas pierden |
| Heyball | 9 pies, troneras estrechas | 8 bolas chino: saque con 4 bolas a banda, sin cantar troneras, falta = bola en mano |
| Bola 8 a puntos | 9 pies | Regla de bar: cada bola suma su número (120 en total), vale cualquier bola; falta = 4 puntos para el rival, bola en mano y las bolas metidas vuelven |
| Sinuquinha | Mesa de bar (1960 × 980 mm), troneras muy ajustadas, bolas de 52 mm | Bola 8 brasileña de bar: lisas y rayadas, sin bola en mano; tras cualquier falta el rival retira su bola más baja (una menos que meter). La blanca metida vuelve a la cabecera |
| Bolinho | Mesa de bar | Tres bolas (1, 2 y 3): vale tocar cualquiera y gana quien mete la última; sin bola en mano |
| Sinuca brasileña | 2840 × 1420 mm, troneras más estrechas que el snooker | CBBS: 7 bolas (roja 1 a negra 7), bola de la vez (la más baja), numerada con castigo de 7 si no entra, tiro libre tras meter la bola de la vez, falta = 7 puntos y bola en mano en la D |
| Pirámide rusa (libre) | 12 pies, troneras apenas más anchas que la bola (68 mm) | 15 bolas blancas y una roja; se tira con cualquier bola (doble toque para elegirla), 1 punto por bola (también la bola de tiro si entra tras tocar otra), gana quien llega a 8; falta = 1 punto para el rival, que retira una bola |

Las medidas de las troneras de sinuca, sinuquinha y pirámide son aproximadas: no hay una medida oficial publicada que haya podido comprobar, así que están ajustadas para que sean claramente más exigentes que en el pool.

Todos los modos están en la web y en iOS. La interfaz sigue el lenguaje de diseño de Apple aplicado a un juego (al estilo de Apple Arcade): cristal translúcido, tipografía del sistema grande, botones en cápsula y tarjetas ilustradas.

## Controles

- **Apuntar**: arrastra sobre la mesa; el taco gira alrededor de la blanca.
- **Ajuste fino**: rueda vertical del lado derecho.
- **Potencia**: barra izquierda; arrastra hacia abajo y suelta para tirar.
- **Efecto**: botón de la bola blanca (arriba a la derecha). Coloca el punto de golpeo (arriba, abajo, izquierda, derecha) y la elevación del taco (massé).
- **Bola en mano**: arrastra la blanca. La zona permitida se resalta (D en snooker, detrás de la línea de cabecera en el saque de pool, toda la mesa tras falta).
- **Cantar la 8**: toca la tronera antes de tirar.
- Durante la animación, toca la pantalla para acelerar ×4.
- **Reloj de tiro** (Ajustes: sin reloj, 20, 30, 45 o 60 s; por defecto 30 s, +10 s con bola en mano). Un anillo alrededor de la blanca marca el tiempo y avisa en los últimos 5 s. Si se agota es falta: en snooker 4 puntos (o el valor del color en la fase final) y decide el rival; en pool, bola en mano para el rival (en 9 bolas cuenta para las tres faltas).

## Guía de apuntado

En Ajustes:

- **Ninguna**: sin ayuda, se apunta a ojo.
- **Básica** (por defecto): como en 8 Ball Pool, solo la primera trayectoria entera de la blanca hasta la bola o la banda, con la bola fantasma si está activada.
- **Extendida**: trayectoria con rebotes en banda (0 a 3, por defecto 2) de la blanca antes y después del choque y de la bola objetivo, con un punto en cada rebote.
- **Física real**: simula el golpe con la potencia y el efecto elegidos y dibuja la trayectoria real de la blanca y de la primera bola tocada (incluye retroceso, seguimiento, efecto lateral en banda y massé).

## Física

Motor propio por subpasos con detección continua de colisiones. Usa modelos de pooltool:

- Ecuaciones analíticas de deslizamiento, rodadura y giro.
- Choque bola-bola inelástico con fricción variable (curva de Alciatore). Produce "throw" en cortes y con efecto.
- Banda: modelo de Han (2005), con efecto lateral y altura de la banda.
- Golpe de taco de punto instantáneo (TP A-30 de Dr. Dave) con squirt (TP A-31), desactivable.
- Geometría de troneras con mandíbulas rectas y narices redondeadas, con medidas distintas para cada modo. Las bandas y troneras se dibujan con esa misma geometría.

| Mesa | Boca esquina | Boca central | Fuente |
|---|---|---|---|
| Pool 9 pies (8 y 9 bolas) | 116 mm | 129 mm | Especificación WPA: esquina 4,5–4,625", central 5–5,125" |
| Snooker 12 pies | 88,9 mm (3,5") | 101,6 mm (4") | Las plantillas de la WPBSA no son públicas; son las medidas que se citan habitualmente |
| Heyball (mesa china) | 85 mm | 88 mm | Fichas de mesas Heyball de fabricantes; no hay una norma oficial publicada |

## Rivales CPU

La IA genera tiros a tronera, los simula con el motor físico completo y las reglas reales, puntúa el resultado (bola metida, posición de la blanca para el siguiente tiro, faltas) y recurre a jugadas defensivas si no ve un tiro claro: tiros finos para dejar la blanca lejos, snookers y salidas a una banda cuando está snookerada. En snooker hace el saque desde la D buscando la roja del extremo. Las faltas siempre puntúan peor que cualquier jugada legal.

Antes de tirar repite los mejores tiros con su propio error de puntería y elige el más fiable. Tiene dispersión según el nivel y, de vez en cuando, un fallo claro (incluso el nivel Pro), así que no limpia la mesa siempre.

Puedes elegir entre niveles Fácil, Media, Difícil y Pro, o un rival de la plantilla (`web/assets/roster.json`). Son personajes ficticios con nombres alterados a propósito, al estilo de los juegos sin licencia, y cada uno tiene su precisión, agresividad, potencia y ritmo.

## Modo carrera (web e iOS)

Carrera de un jugador propio, al estilo del modo Jugador de los juegos de fútbol:

- Creas tu jugador (nombre, país, mascota), eliges circuito (pool: 8, 9 y Heyball; o snooker) y la duración de los partidos.
- Temporadas de 9 torneos: Challenger, Open, Major, Campeonato del Mundo y Finales del Tour (solo los 8 mejores). En los Major y el Mundial, si no estás entre los 16 primeros, juegas una previa.
- Cuadros de 16 (u 8) jugadores con 31 rivales: los del plantel ficticio y otros generados. Los partidos de la CPU se simulan según su nivel y hay sorpresas.
- Ranking mundial por puntos de las dos últimas temporadas; empiezas el último.
- Tu jugador tiene cinco atributos (Precisión, Potencia, Efecto, Visión y Temple) que mejoran con la experiencia. En los partidos de carrera cambian de verdad el juego: temblor al apuntar, potencia máxima, margen de efecto, guía disponible y segundos de reloj.
- Patrocinador por temporada con prima por objetivo, noticias, rival, cara a cara, vitrina, historial y estadísticas.
- Tienda con objetos exclusivos (taco Cobra, bolas Galaxia, mesa Terciopelo real). Ganar el Mundial da las Bolas de Oro y ganar las Finales, el Taco del Campeón. Lo desbloqueado queda en Ajustes para todo el juego.
- El progreso se guarda solo: en el navegador (web) o en un JSON en Application Support (iOS, `Cuestar/Core/Career/Career.swift` y `CareerStore`). Si sales a mitad de partido, el marcador se conserva y la partida en curso se repite.

## Torneos arcade

Cualquier torneo del circuito de pool o de snooker, o uno personalizado (modo y 8 o 16 jugadores), suelto y sin carrera. Eliges el nivel de los rivales (Fácil, Normal, Difícil o Leyenda) y la duración. El torneo a medias se guarda y se puede reanudar. En web y en iOS.

## Online (web)

Partidas entre dos navegadores con un código de sala de 5 letras (o un enlace `?sala=CODIGO`):

- Uno crea la sala y elige el juego; el otro escribe el código. Funciona en móvil y ordenador.
- La conexión es directa entre los dos (WebRTC con PeerJS, incluido en `web/vendor`, licencia MIT). El servidor público de PeerJS solo sirve para encontrarse con el código.
- Cada tiro se simula en los dos navegadores y quien tira manda después el estado final, así nunca se desincroniza. El rival ve tu taco moverse mientras apuntas.
- El anfitrión decide el ajuste de squirt de la partida y empieza las siguientes. Si alguien sale o se corta la conexión, el otro recibe un aviso.
- Reglas de pool configurables, también en Partida rápida con 2 jugadores: oficiales, de bar (sin cantar la 8, falta = blanca detrás de la línea, sin regla de banda, la 8 en el saque gana) o personalizadas (cantar la 8, qué pasa tras una falta, falta por bola equivocada, regla de banda, saque con 4 bolas a banda, la 8 en el saque y tres faltas en 9 bolas).
- Pruebas locales con un servidor propio: `?peerhost=127.0.0.1&peerport=9000`.

## Cajas de premio

Se ganan jugando: en los torneos de la carrera (campeón: oro, final: plata, semifinal: bronce), en los arcade (campeón: plata, u oro en Difícil y Leyenda; final: bronce), al subir de nivel (bronce), al acabar la temporada en el top 8 (plata) y a veces al ganar partidas rápidas contra la CPU (30 %, bronce) u online (bronce, solo web). Cada caja da un objeto exclusivo que no se puede conseguir de otra forma, sin repetir, con cuatro rarezas (común, rara, épica y legendaria); las de oro dan mejores objetos. En la web hay bolas, tacos y tapetes; en iOS, de momento, solo tapetes. Con la colección completa, cada caja da dinero para la carrera.

## Skins de mesa

Diez mesas de color y mesas con fotos reales de gatos, perritos de las praderas, perros, pingüinos y un panda rojo. Todas las fotos vienen de Wikimedia Commons, son de fotógrafos identificados y tienen licencia CC0 o de dominio público. El autor, la licencia y el enlace de cada foto están en `web/assets/skins.json`, en la pantalla de Créditos y bajo la vista previa de Ajustes → Mesa.

## Música del menú

En los menús (web e iOS) suena una lista de cuatro temas de ascensor de [Pixabay](https://pixabay.com/es/music/search/ascensor/), con su licencia de contenido: "Lounge Jazz Elevator Music" (HitsLab), "Lounge Jazz Elevator Music" (MondaMusic), "Elevator Music" (The_Mountain) y "Elevator Music On Hold" (Alex Morgan). Están recodificados en mono a 64 kbps en `web/assets/music`. Se apaga en Ajustes → Música en el menú.

## Estructura

```
Cuestar/Core/        Núcleo en Swift puro (Foundation): física, reglas, guía e IA
Cuestar/App/         App iOS: SwiftUI (menús, HUD) + SpriteKit (mesa, shader de bolas)
Tests/               Tests del núcleo (swift test)
web/                 Versión web: port del núcleo a JavaScript + interfaz Canvas
web/assets/          Datos compartidos por iOS y web: rivales, skins y fotos
project.yml          Proyecto Xcode (XcodeGen)
.github/workflows/   CI: tests del núcleo, compilación iOS y despliegue de la web en Pages
```

## Instalar la app en el iPhone sin Mac

Cada push a `main` compila un IPA sin firmar y lo publica en la release [ios-latest](https://github.com/SrJea/PraireBall/releases/tag/ios-latest). Para instalarlo hace falta firmarlo con tu Apple ID, por ejemplo con [Sideloadly](https://sideloadly.io) desde Windows o Mac:

1. Instala Sideloadly. En Windows necesita iTunes e iCloud descargados de la web de Apple, no los de Microsoft Store.
2. Conecta el iPhone por cable y acepta "Confiar en este ordenador".
3. Arrastra `PraireBall-sin-firmar.ipa` a Sideloadly, escribe tu Apple ID y pulsa Start.
4. En el iPhone (iOS 16 o posterior): Ajustes → Privacidad y seguridad → Modo de desarrollador → activar (se reinicia).
5. Ajustes → General → VPN y gestión de dispositivos → tu Apple ID → Confiar.

Con un Apple ID gratuito la app caduca a los 7 días: vuelve a pasarla con Sideloadly (el progreso de la carrera se conserva si no la borras).

## Compilar la app iOS

Requiere macOS con Xcode 16 o posterior.

```bash
brew install xcodegen
```

```bash
xcodegen generate
```

```bash
open Cuestar.xcodeproj
```

Elige tu equipo en *Signing & Capabilities* y ejecuta en un iPhone o en el simulador (orientación horizontal).

## Tests del núcleo

En macOS o Linux con Swift 5.9 o posterior:

```bash
swift test
```

Versión web:

```bash
node --test "web/tests/*.test.mjs"
```

## Versión web y GitHub Pages

La web es estática y no necesita compilación. Para probarla en local:

```bash
python3 -m http.server -d web 8000
```

Para publicarla, en GitHub ve a *Settings → Pages* y en *Source* elige **GitHub Actions**. El workflow `.github/workflows/pages.yml` la despliega en cada push a `main`.

## Pendiente o simplificado

- Snooker: el color tras una roja y la bola libre se nominan automáticamente (la primera bola que toca la blanca). No hay regla de "miss" con recolocación; tras una falta el rival puede jugar o hacer que el infractor repita desde donde quedó.
- 8 bolas: el saque ilegal da bola en mano al rival (no se ofrece volver a montar el triángulo).
- 9 bolas: no hay push-out tras el saque.
- Heyball: no he podido consultar el reglamento oficial completo de la WPA/IHPA. Están implementadas las reglas que coinciden en varias fuentes (saque desde detrás de la línea de cabecera, mínimo 4 bolas a banda, sin cantar troneras, bola en mano tras falta). La 8 metida en el saque se recoloca y la medida exacta de las troneras es aproximada.
- Sin saltos de bola: la física es 2D, aunque la elevación del taco sí genera massé.
- Online solo en la web (en iOS queda pendiente con Game Center). No hay emparejamiento automático: se juega con código de sala.

## Licencia

Apache 2.0 (ver `LICENSE` y `NOTICE`). Incluye código derivado de pooltool © Evan Kiefl, también Apache 2.0. Las tipografías de los tacos de colección (`web/vendor/fonts/cues`) son Archivo Narrow, Archivo Black, Playfair Display y Jost (SIL OFL 1.1) y Special Elite (Apache 2.0), con sus licencias al lado. Los tacos de colección hacen referencia a marcas y personajes reales sin relación con el proyecto; los dibujos y rótulos están hechos a mano en canvas, sin imágenes ni logotipos oficiales.

## Icono

Imagen del icono aportada por el autor del proyecto. Los tamaños de iOS y de la web (`web/icons/`) se generan recortándola y redimensionándola.
