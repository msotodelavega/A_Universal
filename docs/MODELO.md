# Universal: modelo de la competencia

Documento de diseño. Reúne las decisiones tomadas hasta ahora para el simulador del universo deportivo. Sirve de base para el motor, las competencias y la interfaz. Los puntos marcados como **Pendiente** están por confirmar.

Fecha de esta versión: 2026-12-21.

## 1. Alcance y plataforma

- **Experiencia:** espectador y simulador. No hay gestión de un equipo.
- **Plataforma:** aplicación web sin servidor, instalable como PWA. TypeScript y React. El motor es un módulo independiente de la interfaz, para poder envolverlo después en una app de celular.
- **Simulación:** en un Web Worker, para no congelar la pantalla.
- **Persistencia:** IndexedDB en el navegador, con exportar e importar.
- **Reproducibilidad:** generador aleatorio con semilla. De cada partido se guarda la semilla y el resultado; el detalle minuto a minuto se regenera idéntico al abrirlo.
- **Origen:** los libros `Universal_league.xlsm` y `Universal_Fed.xlsm` fueron la referencia de diseño. Del Excel solo se toman la lista de equipos, sus casas y sus pares. Su historia, rankings y estado **no se usan**: el universo empieza de cero.

## 2. Universo

- **32 equipos** con nombres de constelaciones.
- **4 casas** de 8 equipos: **Spring, Summer, Autumn y Winter** en el modelo y el código. En la interfaz se muestran en español: **Primavera, Verano, Otoño e Invierno**, y los torneos como "Shield de Primavera". Cada equipo pertenece a su casa para siempre.
- **Pares:** dentro de cada casa los equipos forman 4 pares de rivales, que son las parejas consecutivas de la lista (1-2, 3-4, 5-6, 7-8). Los dos equipos de un par se comportan de forma idéntica en el ciclo de Inversión. Confirmado en ambos libros: los 32 equipos, su orden y su casa coinciden, y cada pareja comparte casa.
- **Pirámide:** además de las casas, los equipos se reparten en 4 niveles de 8 por rendimiento.

## 3. Competencias

| Competencia | Qué es | Formato | Partidos por temporada |
|---|---|---|---|
| **Universal League** | Pirámide de 4 niveles de 8 equipos | Todos contra todos, dos vueltas | 224 |
| **Spring / Summer / Autumn / Winter Shield** | Un torneo por casa | 2 grupos de 4, sorteados por parejas de ranking cada temporada (ver abajo), todos contra todos a ida y vuelta (12 partidos por grupo). Pasa el primero de cada grupo y los dos juegan la final de casa a ida y vuelta | 26 por casa, 104 en total |
| **Universal Cup** | Eliminatoria de los 32 equipos | Todos entran en la primera ronda, sorteo puro, ida y vuelta | 62 |
| **4 Seasons Trophy** | Los 4 campeones de Shield | Semifinales y final, cruces sorteados. Partido único en campo neutral | 3 |
| **Stellar Supercup** (motor v2, desde la temporada 2) | Campeón de la liga contra campeón de la Universal Cup | Partido único en campo neutral, al final de la temporada. Si el mismo equipo gana liga y copa, juega contra el subcampeón de la liga. Da un bono pequeño: **3 puntos de temporada al campeón** y ninguno al finalista (ver sección 8) | 1 |

**Total: 394 partidos por temporada** (liga 224, Shields 104, Universal Cup 62, Trophy 3 y Stellar Supercup 1; con el motor v1 son 393, sin Stellar Supercup). El Excel de Fed jugaba unos 390.

**Temporada 1 (fundacional):** solo se juegan los 4 Shields y el 4 Seasons Trophy, 107 partidos. La liga y la copa empiezan en la temporada 2. Los resultados de la temporada 1 definen la pirámide inicial y **sí cuentan** para el ranking y la moral de la temporada 2.

**Orden:** no importa para la simulación. La única regla es que los 4 Shields terminen antes del 4 Seasons Trophy, y que la Stellar Supercup se juegue después de la liga y de la copa. En pantalla va al final, después del Trophy.

### Reglas comunes

- **Todos los partidos son a ida y vuelta, salvo el 4 Seasons Trophy**, que es de partido único. En las eliminatorias a ida y vuelta se suman los goles de los dos partidos.
- **Factor de localidad: +3 %.** El local multiplica sus 5 habilidades por 1,03 en ese partido. Con equipos iguales el local gana un 41,5 % y el visitante un 33,5 %. En liga y grupos cada equipo es local una vez contra cada rival; en eliminatorias el sorteo decide quién es local en la ida. La tanda de penales no tiene localidad. (Confirmado.)
- **Campo neutral:** todo el **4 Seasons Trophy** (semifinales y final) se juega en campo neutral, sin factor de localidad, a partido único (confirmado). Si empata, va directo a penales. Los Shields son a ida y vuelta, con localidad como la liga y la Universal Cup (confirmado).
- **Empate en una eliminatoria:** tras el global se pasa directamente a penales, sin prórroga.
- **Tanda de penales:** totalmente aleatoria, con la misma probabilidad para ambos equipos. Cinco tiros por equipo y luego muerte súbita.
- **Desempates de tabla** (liga y grupos de Shield), en este orden: puntos, diferencia de goles, goles a favor, goles en contra (menos es mejor) y mejor posición en el ranking histórico. Si todo empata, como en la primera temporada con el ranking en cero, se resuelve por sorteo con la semilla.

### Sorteo de los grupos de los Shields (confirmado, motor v2)

Los 8 equipos de la casa se ordenan por ranking histórico y se forman 4 parejas: 1.º y 2.º, 3.º y 4.º, 5.º y 6.º, 7.º y 8.º. En cada pareja se sortea qué equipo va al grupo 1 y cuál al grupo 2. Así cada grupo recibe un equipo de cada pareja y quedan equilibrados. Si hay empate de ranking (la temporada 1, con el ranking en cero), el orden se decide por sorteo con la semilla. La final de casa sigue sorteando quién es local en la ida. El motor v1 sorteaba los grupos sin cabezas de serie.

### Ascensos y descensos

- **Directos:** suben los 2 primeros de cada nivel y bajan los 2 últimos. Sin repesca ni otros cruces (confirmado: no habrá partidos de promoción).

## 4. Equipos

Cada equipo tiene:

| Atributo | Descripción |
|---|---|
| **Potencia** | Puntaje total que se reparte entre las cinco habilidades. Cambia cada temporada por la Inversión |
| **Habilidades** | Portería, Marcación, Presión, Creación y Definición. Se guardan como proporciones del total |
| **Inversión** | Valor de la onda cíclica, entre −1 y 1, con una fase propia del par |
| **Moral** | Ajuste de confianza dentro de los partidos |
| **Casa, nivel y par** | Identidad y posición en la pirámide |

## 5. Los tres factores de evolución

El peso relativo es: **Inversión grande, Moral media, Desarrollo pequeño**.

### 5.1 Inversión (factor cíclico)

- Onda **senoidal** con ciclo de **6 temporadas** para todos los equipos.
- Mueve la **Potencia**: `100 × (1 + 8 % × onda)`, es decir entre 92 y 108.
- Cada par tiene su propia **fase**, así no suben y bajan todos a la vez. Las fases se reparten de forma pareja entre los 16 pares, con las 4 parejas de cada casa en fases distintas. Los dos equipos de un par comparten fase.
- Los ciclos son iguales para todos, así que ningún ciclo favorece a nadie. En simulación, mezclar ciclos de 3, 4, 5 y 6 temporadas daba un sesgo hacia los ciclos largos en títulos.

### 5.2 Moral (factor deportivo)

- Actúa **solo dentro de los partidos**, no sobre la Potencia.
- Las habilidades efectivas se multiplican por `1 + 5 % × moral`, con la moral entre −1 y 1.
- Depende de los **resultados de la temporada anterior**: los puntos de temporada de todas las competencias (sección 8).
- **Confirmado:** se ordenan los 32 equipos por esos puntos y la moral se reparte de forma uniforme: el mejor queda en +1, el peor en −1 y los demás en proporción. Los empatados comparten el promedio. El campeón de la temporada anterior parte con la moral más alta.
- Se mantiene **fija durante toda la temporada**. No hay ajuste por racha ni cambios dentro del partido en la primera versión. La racha reciente queda como extensión posible, con un efecto pequeño añadido a la moral base.
- **Primera temporada:** moral neutra (0) para todos.

### 5.3 Desarrollo (factor aleatorio)

- Es solo numérico, sin eventos narrados.
- **No hay perfil base.** Cada año, cada habilidad parte de su valor del año anterior y se mueve de forma suave.
- Movimiento típico de **1,8 %** al año, con tope de ±9 %.
- Freno hacia el promedio de la liga, de **2 % al año** (confirmado). Con 0,4 % los equipos seguían separándose sin parar y los partidos de 7 goles o más subían del 2,4 % al 4 %; con 2 % la dispersión se estabiliza y quedan en el 3,0 %. Un perfil sigue durando décadas: pierde la mitad de su distancia al promedio en unos 35 años.
- Cada habilidad se mantiene entre 10 y 60 puntos (con un total de 100). Es el límite durante la evolución; el sorteo inicial es más estrecho (16–36, sección 9).
- Un buen defensor sigue siéndolo durante décadas y no puede caer a último de un año a otro.

## 6. Motor de partido

Se conserva la estructura del Excel: 90 minutos y una cadena de duelos en cada minuto.

1. **Posesión:** `Presión` contra `Presión`.
2. **Ocasión:** `Creación` del atacante contra `Marcación` del defensor.
3. **Gol:** `Definición` del atacante contra `Portería` del defensor.

### Cambios respecto al Excel

- **Corrección de un error.** En el Excel, 89 de los 90 minutos usan la Creación del defensor en lugar de su Marcación. Se corrige: la Creación se enfrenta siempre a la Marcación.
- **Sin multiplicadores ocultos.** Los exponentes de Moral e Inversión (raíz cúbica, raíz cuadrada y cuadrado) desaparecen. Los efectos son los de la sección 5.
- **Constante de calibración visible.** Un único valor del motor fija el nivel de goles. Calibrado con equipos iguales y todos los sucesos raros: **4,75**.
- **Objetivo:** unos **2,8 goles por partido**, alrededor de un 24 % de empates y menos del 3 % de partidos con 7 goles o más. El Excel de Fed tiene 3,18 goles, 22 % de empates y 6,3 % de partidos con 7 goles o más.

### Freno a las goleadas (confirmado)

Con solo la constante de calibración, el 5,2 % de los partidos se ganaba por 4 goles o más y el 2,8 % tenía 7 goles o más. Bajar la constante recortaba goles, pero no las goleadas. Se añaden dos efectos que actúan solo en los extremos:

- **`leadEase` = 0,4: el que gana por mucho baja el ritmo.** Desde 2 goles de ventaja, la Presión del que va ganando se multiplica por `1 − 0,4 × (ventaja − 1)`, con un mínimo de 0,4. Ataca los 7-0 y los 6-1.
- **`openEase` = 0,2: el partido abierto se cierra.** Desde el cuarto gol total, la constante de defensa de ambos se multiplica por `1 + 0,2 × (goles totales − 3)`. Ataca los 6-5 y los 7-2.

Resultado medido en 4 universos de 40 temporadas (61.736 partidos): 2,83 goles por partido, 24,9 % de empates, 7 goles o más **1,1 %** (antes 2,8 %), diferencia de 4 o más **2,1 %** (antes 5,2 %), diferencia de 5 o más 0,33 % (antes 1,6 %); el mayor marcador total baja de 13 a 10 goles. Se mide con `npx tsx scripts/goals.ts [constante] [leadEase] [openEase]`.

### Eventos raros

| Evento | Frecuencia | Efecto |
|---|---|---|
| **Roja** | 1 de cada 10 partidos | Se sortea minuto a minuto, equipo al azar 50/50. Sus habilidades bajan un 12 % desde ese minuto. Cada roja ya ocurrida en el partido multiplica por 0,3 la probabilidad de otra |
| **Penal** | 1 de cada 5 partidos | Se sortea minuto a minuto. Lo recibe el equipo que tiene el balón en ese minuto. Se convierte el 76 % de las veces, sin depender de las habilidades |
| **Amarillas** | Cosméticas | Solo se muestran |

En el Excel las rojas y los penales eran etiquetas sin efecto. Las frecuencias están confirmadas; los efectos son propuestas.

## 7. Costo de simulación

- Cerca de **5 microsegundos por partido** en un prototipo mínimo (medido en Node, en este entorno).
- Una temporada de 393 partidos toma unos **2 milisegundos**, y 1.000 temporadas unos 2 segundos. En un celular puede ser de 3 a 10 veces más lento (estimación).
- Un partido guardado ocupa unos 40 bytes. 1.000 temporadas son del orden de 15 MB.

El costo de simular no condiciona ninguna decisión del modelo.

## 8. Puntos y ranking

**Confirmado.** Cada temporada, cada equipo gana **puntos de temporada** en las cuatro competencias. Una temporada perfecta, ganándolo todo, suma 100 (también con la Stellar Supercup del motor v2, que se compensa quitando 1 punto al campeón del nivel 1 y 2 al de la copa).

| Competencia | Máximo | Reparto |
|---|---|---|
| Universal League | 55 (54 en el motor v2) | Nivel más posición dentro del nivel (ver tabla). En el motor v2 el campeón del nivel 1 suma 54 y el subcampeón 47 |
| Universal Cup | 30 (28 en el motor v2) | Campeón 30 (28 en el motor v2), finalista 22, semifinalista 16, cuartos 10, octavos 4, primera ronda 0 |
| Shield | 10 | Campeón 10, finalista 7, 2.º de grupo 4, 3.º de grupo 2, 4.º de grupo 0 |
| 4 Seasons Trophy | 5 | Campeón 5, finalista 3, semifinalista 2, sin clasificar 0 |
| Stellar Supercup (motor v2) | 3 (bono) | Campeón 3, finalista 0. El bono se compensa quitando 3 puntos entre liga y copa, entre las dos: 1 al campeón del nivel 1 (55 → 54) y 2 al campeón de la copa (30 → 28). Una temporada perfecta sigue sumando **100** con el motor v2: liga 54 + copa 28 + Shield 10 + Trophy 5 + Stellar Supercup 3 |

La liga sigue siendo la competencia con más peso en el conjunto de los 32 equipos, pero la Universal Cup vale lo suficiente para que una hazaña desde abajo se note. Ejemplos con los puntos del motor v2: un equipo que termina 4.º del nivel 4 (4 puntos) y gana la copa (28) suma 32, más que el 6.º del nivel 1 (31) y menos que el 5.º (34). Un campeón del nivel 4 (7) que gana la copa suma 35, más que el 5.º del nivel 1 y menos que el 4.º (37). Un semifinalista de la Universal Cup suma 16, igual que el 7.º del nivel 2.

**Reparto medido (confirmado, `npx tsx scripts/points-share.ts`).** Con 8 universos de 40 temporadas (9.984 equipos-temporada desde la temporada 2), la parte de la variación de los puntos de temporada que explica cada competencia es, en el motor v2: **liga 68,8 %, Universal Cup 20,5 %, Shield 7,6 %, Trophy 1,9 % y Stellar Supercup 1,1 %** (en el v1: 68,8 %, 21,8 %, 7,5 % y 1,9 %). Las cifras anteriores de este documento (76 %, 19 %, 4 % y menos del 1 %) eran de una versión anterior del modelo y ya no valen. Dato importante: **dentro del nivel 1 la liga no domina**. Allí la liga separa 0,93 veces lo que separan todas las copas juntas (desviación de 8,8 contra 9,5 puntos), porque las copas mueven a los grandes tanto como la tabla. Los puntos medios por nivel son 48,4, 30,4, 18,3 y 10,8, y el máximo observado es 100.

**Universal League** (puntos por nivel y posición; con el motor v2 el 1.º del nivel 1 suma 54 en vez de 55 y el 2.º suma 47 en vez de 48):

| Posición | Nivel 1 | Nivel 2 | Nivel 3 | Nivel 4 |
|---|---|---|---|---|
| 1.º | 55 | 31 | 17 | 7 |
| 2.º | 48 (47 en el motor v2) | 27 | 14 | 6 |
| 3.º | 42 | 24 | 12 | 5 |
| 4.º | 37 | 21 | 10 | 4 |
| 5.º | 34 | 19 | 8 | 3 |
| 6.º | 31 | 17 | 7 | 2 |
| 7.º | 29 | 16 | 6 | 1 |
| 8.º | 27 | 15 | 5 | 0 |

La diferencia entre puestos es mayor en los niveles altos: entre los primeros hay 7, 6 y 5 puntos de escalón en el nivel 1, 4 y 3 en el nivel 2, 3 y 2 en el nivel 3 y 1 en el nivel 4. El último del nivel 4 suma 0. El único solapamiento es que el campeón de un nivel puntúa igual que el 6.º del nivel superior. Del subcampeón en adelante no se solapa.

**Usos de los puntos:**

- **Moral:** los puntos de la temporada anterior, ordenados entre los 32 equipos (sección 5.2).
- **Ranking histórico:** suma de las últimas **12 temporadas** (dos ciclos completos de Inversión), donde cada temporada pesa `0,8` veces la siguiente más reciente. Los pesos, de la más reciente a la más antigua, son 1; 0,8; 0,64; 0,51; 0,41; 0,33; 0,26; 0,21; 0,17; 0,13; 0,11 y 0,09. Sirve de desempate y de clasificación general. Antes de la temporada 12 se calcula con las temporadas que existan (confirmado).
- **Primera temporada:** todos los puntos y el ranking parten de cero.
- **Identidad visual (confirmado):** cada equipo se dibuja como un círculo dividido en diagonal con 1 o 2 colores. No se repite ningún color solo ni ninguna combinación entre equipos. Los colores se eligieron por el nombre de la constelación y están en `docs/EQUIPOS.md` y `src/data/teams.ts`. La casa se distingue con una letra inicial pequeña (P, V, O, I) junto al nombre, en el color de la casa: Primavera verde, Verano amarillo, Otoño naranja e Invierno azul.
- **Potencia en la temporada 1 (confirmado):** se aplica la Inversión de cada par, así que ya varía entre 92 y 108.

## 9. Datos semilla

- Se toman del Excel solo los 32 equipos, sus casas y sus pares. Todo lo demás empieza de cero.
- **Habilidades iniciales (confirmado):** se sortean una sola vez al crear el universo, con suma 100 y cada habilidad entre **16 y 36**. Con 10–60 los partidos de 7 goles o más llegaban al 5 %; con 16–36 bajan al 2,6 %, dentro del objetivo, y los equipos siguen distinguiéndose (el mejor suma 0,5 puntos por partido más que el peor).
- **Moral y ranking iniciales:** neutros y en cero.
- **Niveles iniciales de la pirámide:** se deciden con la temporada 1 (Shields y 4 Seasons Trophy), que cuenta para el ranking y la moral de la temporada 2. Cada Shield es un torneo de clasificación dentro de la casa. Cada casa coloca 2 equipos en cada nivel, así que cada nivel arranca con 8 equipos, 2 de cada casa.
- **Formato de la clasificación inicial (confirmado):** la temporada 1 es esa clasificación. Cada Shield se juega con las condiciones reales de partida (Potencia inicial y moral neutra). El campeón y el finalista de cada casa pasan al nivel 1, los dos segundos de grupo al nivel 2, los dos terceros al nivel 3 y los dos cuartos al nivel 4. Esos Shields y el Trophy de la temporada 1 dan puntos de ranking y moral para la temporada 2. Como solo hay 15 puntos en juego, la moral de la temporada 2 queda apretada, y eso es lo deseado.

**Paridad y dinastías medidas (confirmado, `npx tsx scripts/parity.ts [versión] [universos] [temporadas]`).** Con 40 universos de 60 temporadas (59 ligas por universo), en las reglas v2: en el nivel 1 hay **22,1 campeones distintos de 32** por universo (mín. 18, máx. 27); el mayor campeón se lleva el **12,1 %** de los títulos y los tres mayores el **30,4 %**; la racha más larga de títulos seguidos es de **2,7 en promedio y 4 como máximo**; un campeón repite al año siguiente el **17,0 %** de las veces (con ocho equipos del todo parejos sería 12,5 %); el **37,4 %** de los campeones lo son por primera vez; el campeón saca **3,5 puntos** de ventaja al segundo en la tabla. En la Universal Cup hay **26,2 campeones distintos** y el mayor tiene el 9,2 %. Movilidad: entran **1,97 equipos nuevos al nivel 1 cada año** y la permanencia seguida es de 3,8 temporadas en los niveles 1 y 4 y de 2,0 en los intermedios. Las reglas v1 dan casi lo mismo (21,9 campeones distintos, 11,5 % del mayor, racha máxima 5), así que los cambios de la v2 no alteraron la paridad. Lectura: hay una ligera persistencia (de la moral y de los ciclos de Inversión) pero **no hay dinastías**; el universo rota bien.

**Orden de los partidos (confirmado).** Se midió el calendario de la liga y de los grupos de los Shields con el método del círculo antiguo: solo 1 equipo de 8 alternaba local y visita, y los demás jugaban **hasta 7 partidos seguidos de local y luego 7 de visita**; además la vuelta repetía el orden de rivales de la ida. Era un error que torcía las rachas (invicto, victorias seguidas) y la ventaja de local. En la v2 el calendario es equilibrado: los mismos cruces, pero con una tabla de localía encontrada por búsqueda exhaustiva en la que **nadie juega más de 2 partidos seguidos de local o de visita**, cada equipo es local 7 veces y visitante 7, nadie repite rival en jornadas seguidas y la vuelta juega las jornadas en otro orden (rotadas 2 lugares en los niveles de 8 equipos, 1 en los grupos de 4). La v1 conserva el calendario antiguo. Con esto la paridad no cambia (22,3 campeones distintos de 32, el mayor con el 11,6 % de los títulos). **Orden de los torneos y rachas (medido, `npx tsx scripts/streak-order.ts`).** Las rachas de Marcas juntan los partidos de todos los torneos en el orden en que se juegan. Con 20 universos de 40 temporadas, jugar la liga entera y luego la copa (orden actual) o intercalar las rondas de copa en la liga da lo mismo: racha máxima por equipo de 15,0 partidos invicto, 7,4 ganando y 7,4 perdiendo en ambos casos. El orden de los torneos no cambia las rachas; el defecto que sí las torcía era el calendario de local y visita, ya corregido. Copas: la Universal Cup sortea a los 32 en cada ronda sin cabezas de serie, y la localía de la vuelta sale del sorteo, lo cual es parejo; el Trophy y las finales de los Shields sortean sin favoritismos.

**Revisión de coherencia (`npx tsx scripts/invariants.ts [versión] [universos] [temporadas]`).** Comprueba en miles de partidos que las tablas suman bien (PJ, puntos, goles a favor y en contra), que suben y bajan los 2 primeros y los 2 últimos de cada nivel, que la copa y los cruces tienen sentido (global, penales, quién sigue vivo), que la Stellar Supercup la juegan quienes deben y solo suma 3 puntos a un equipo, que el total de puntos nunca pasa de 100 y que nadie repite rival en jornadas seguidas. Sin incoherencias en las v1 y v2. Los totales de títulos y de partidos de Datos también cuadran con las temporadas. Se encontró y corrigió un error: el detalle minuto a minuto de un partido de una temporada de reglas antiguas se reproducía con las reglas actuales y podía mostrar otro marcador; ahora usa las reglas de la temporada en que se jugó.

**Copia de seguridad (confirmado).** El usuario no maneja la semilla: el archivo y el texto exportados ya incluyen la semilla, las temporadas jugadas, el paso y el calendario de reglas, y Importar lo restaura todo. La semilla ya no se muestra; solo está en «Avanzado» al crear una partida nueva. La app recuerda la última exportación de cada partida y muestra en Ajustes «Última copia: fecha · hace N temporadas» (o «todavía no se ha exportado»). En Inicio sale un aviso discreto con el botón «Guardar copia» si la partida lleva 3 temporadas sin exportarse nunca, o 5 o más desde la última copia; «Ahora no» lo oculta durante la sesión en esa temporada. El archivo se llama `universal-temporada-N-AAAA-MM-DD.json`.

**Colores en las tarjetas de campeón (confirmado).** Cada tarjeta de campeón (liga, copa, casas, Trophy y Stellar Supercup) conserva su tamaño y su contenido; solo cambia el color: una franja fina a la izquierda con los colores del escudo (partida en dos mitades si tiene dos colores) y un tinte suave de fondo con el color principal. Se ve en los modos claro y oscuro y el nombre conserva el color normal del texto.

**Listas de torneos en el orden de la temporada (confirmado).** Todas las listas de torneos siguen el orden en que se juegan: Shields, Trophy, Liga, Copa y Stellar Supercup. Esto vale para las pestañas de Detalle de Inicio (que ahora incluyen la **Stellar**, con el partido y el rival), las pestañas de Copas, la lista de campeones al terminar la temporada, la pestaña Historia y los filtros de Finales.

**Filas de pestañas (confirmado).** En cualquier fila de pestañas (Estadísticas, Inicio, Copas, niveles de la liga, etc.), al elegir una el desplazamiento es automático: la pestaña elegida queda completa y se deja a la vista la pestaña vecina (la siguiente, o la anterior si es la última visible).

**Control de versiones (confirmado).** Cada cambio publicado lleva un número de versión (`vN`) y una entrada en `CHANGELOG.md` (la más nueva primero: `## vN · AAAA-MM-DD · Título`, con viñetas opcionales). El build lee ese archivo, incrusta el registro en la app y escribe `version.json` junto a la app publicada. En Ajustes › Aplicación se ve la versión instalada, el botón **Novedades** (últimas 20 versiones) y **Buscar actualización**, que compara la versión instalada con la publicada y avisa si hay que tocar «Actualizar la app». Regla de trabajo: todo cambio publicado añade primero su entrada en `CHANGELOG.md`.

**Corona del campeón anterior (confirmado).** Una corona dorada pequeña marca al campeón defensor de cada torneo: el campeón de la temporada anterior a la que se mira. Solo aparece dentro de las pantallas de torneo (Inicio, Liga y Copas): en cada torneo (liga, Universal Cup, cada Shield, 4 Seasons Trophy y Stellar Supercup) se corona únicamente a quien defiende ese torneo, en tablas, grupos, partidos, cruces y detalle del partido. Nunca en Equipos (lista, ficha ni sus partidos) ni en Estadísticas. No cambia durante la temporada en curso; al mirar una temporada pasada con el selector, muestra a los campeones de la anterior a esa. La ficha del equipo conserva la línea de texto «Campeón anterior de: …».

**Cara a cara (confirmado).** La cabecera muestra las victorias de cada uno y los empates («3 – 1 – 8»), no los goles. Debajo van los partidos jugados, los goles de cada uno, los goles por partido y los cruces eliminatorios ganados. Cada partido es una fila propia en la lista: un cruce a dos partidos (como la final de un Shield) aparece como dos filas, cada una con su marcador, y el resultado de los penales va en el último. «Partidos jugados» cuadra siempre con el número de filas. Debajo, la sección **Comparación** (también en la ficha del equipo y aunque nunca se hayan enfrentado), con tres columnas —equipo 1, estadística, equipo 2— y el mejor valor de cada fila en negrita. Filas: Posición (ranking histórico actual, mejor ranking, nivel de liga hoy, mejor puesto en liga); Títulos (total, liga nivel 1, Universal Cup, Shield, 4 Seasons Trophy, Stellar Supercup y finales perdidas); Temporadas por nivel (niveles 1 a 4, ascensos y descensos). Es mejor lo más alto en títulos y temporadas en nivel 1, y lo más bajo en puestos y nivel; las demás filas no se marcan. Pendientes ofrecidos y no aprobados: rendimiento (media de puntos, mejor temporada, % de victorias, goles), rachas, último duelo y penales.

**Campeones por torneo (confirmado).** Estadísticas › Campeones (tercera pestaña, tras Títulos) lista los campeones de toda la historia de un torneo, del más reciente al más antiguo. Selector: Liga (nivel 1), Copa, Trophy, Stellar y los 4 Shields. Cada fila: temporada, equipo con su escudo y la final (marcador, penales si los hubo, y rival) o, en la liga, los puntos y el G-E-P del campeón; al tocarla se abre la final o el equipo. Arriba: número de campeones, cuántos distintos y quién tiene más títulos. No lleva coronas (es de Estadísticas). Pendiente ofrecido: campeones de los niveles 2 a 4 de la liga.

**Gráficas de la ficha del equipo (confirmado).** Las gráficas de Liga, Universal Cup, Shield y 4 Seasons Trophy incluyen la temporada en curso en cuanto ese torneo termina (liga: todas las jornadas jugadas; copa, Shield y Trophy: su final jugada), sin esperar al cierre de la temporada; mientras el torneo no ha terminado, esa temporada no aparece. El ranking histórico espera al cierre de la temporada porque depende de los puntos de todos los torneos. Dato en `TeamStats.live`.

**Estadísticas desde Noticias y flecha de la ficha (confirmado).** Una temporada cuenta para el ranking histórico y las Estadísticas desde que llega al paso «Noticias de la temporada» (`Game.closedIn`), no solo al terminar el último paso. La flecha de la ficha de un equipo vuelve a la pantalla anterior (liga, copa, partido u otro equipo, con su posición de scroll); desde la lista de Equipos dice «← Equipos» y vuelve a la lista.

**Botón atrás del sistema (confirmado).** Cada pantalla (pestaña, ficha de equipo, partido) es un paso del historial del navegador (`history.pushState`); el botón atrás del celular y las flechas de la app vuelven a la pantalla anterior, con su scroll. Solo desde la primera pantalla el atrás cierra la app.

## 10. Interfaz

Archivo único `docs/universal.html` (se genera con `npm run build:app`). Estilo minimalista: fondo claro, texto casi negro, líneas finas. Todo el texto en español, salvo los nombres de competencias. El ancho es el de la pantalla en móvil, con tope de 960 px en pantallas grandes. Toda la partida sale de la semilla; se guarda solo la semilla y el avance.

### 10.1 Navegación

Menú inferior: **Inicio, Liga, Copas, Equipos, Estadísticas y Ajustes**. Al abrir un partido se ve su detalle, con relato minuto a minuto regenerado desde la semilla, las dos partes del cruce, el global y los penales.

### 10.2 Simulación paso a paso

- Una temporada tiene **36 pasos** (34 con el motor v1, 13 en la temporada 1), en este orden (confirmado): primero los **torneos de las casas, que son regionales** (6 fechas de grupos de los Shields, finales de casa, tarjeta de los campeones de casa), luego el **Trophy** que reúne a los cuatro campeones (semifinales, final y tarjeta), después los torneos de todo el universo: 14 jornadas de liga con la tarjeta de campeones, 5 rondas de copa con su tarjeta, y al cierre el partido y la tarjeta de la **Stellar Supercup**, las **Noticias de la temporada** y el resumen. Va de lo local a lo global, y la temporada 1 (solo Shields y Trophy) coincide con el principio de todas las demás. El orden no cambia ningún resultado ni los puntos; las rachas salen casi iguales con cualquier orden (sección 10.4).
- **Controles:** `‹` retroceder un paso, **Siguiente**, **▶ Automático / ⏸ Pausar** y **Terminar** (va directo al final). Retroceder no cambia ningún resultado: solo oculta lo último, porque todo está calculado desde la semilla.
- **Tiempos del modo automático:** 2,6 s por paso normal; 4 s en cuartos y semifinales de la copa; 4,5 s en las semifinales del Trophy; 6 s en la jornada 14, la final de la copa, las finales de casa, la final del Trophy y cada tarjeta de campeón.
- **Inicio** muestra el último paso jugado y, debajo, el detalle de la competición en curso (Liga con sus 4 niveles y los partidos del nivel elegido, Copa, Shields o Trophy). Se puede consultar cualquiera con el selector. Al terminar la temporada solo queda la lista de campeones.
- **Tarjetas de campeón:** quedan completas en una pantalla. La copa y el Trophy llevan tarjeta completa. En la liga solo el nivel 1 lleva detalle y los otros tres niveles una versión corta; los 4 Shields van todos a la vez en versión corta. Cada tarjeta muestra los títulos del equipo en ese torneo, las finales perdidas (segundos puestos en liga), su título anterior, la racha, su campaña de la temporada y su historial en el torneo.

### 10.3 Estadísticas

- **Ficha de equipo:** nivel, casa, estadísticas acumuladas (títulos por competición, finales perdidas, mejor puesto, temporadas por nivel, ascensos y descensos, récord, penales, puntos), habilidades, Potencia, Moral, curva de Inversión y la evolución temporada a temporada.
- **Gráficas de evolución:** ranking histórico (puesto entre los 32), puesto general en la liga (los 8 del nivel 1 ocupan del 1.º al 8.º, y así), ronda alcanzada en la Universal Cup, resultado en el Shield de su casa y ronda alcanzada en el Trophy. Los puntos de campeón se pintan en dorado y, en la liga, los ascensos en verde y los descensos en rojo.
- **Enfrentamientos directos en la ficha:** selector de rival, rivales más frecuentes, marcador acumulado, victorias y empates, y la lista de todos los partidos.
- **Datos:** pestañas **Ranking, Títulos, Récord, Casas, Historia, Finales, Noticias, Temporada, Marcas y Cara a cara**. **Finales** lista, temporada por temporada, las finales del 4 Seasons Trophy, la Universal Cup, los 4 Shields y la Stellar Supercup (global, ida y vuelta, penales y ganador en negrita; se puede filtrar por competencia y abrir cada partido). Todas las tablas se ordenan tocando el encabezado de una columna (otro toque invierte el orden). Los filtros van en una sola línea: Todas y las casas (abreviadas Pri, Ver, Oto, Inv), más **Sin Shields** en Títulos, Récord y Cara a cara, que quita los Shields del cálculo. El filtro Sin Shields se comparte entre esas pestañas.
- **Casas:** comparación de las cuatro casas (títulos, ranking histórico medio, puntos por equipo y temporada, victorias, goles, temporadas por nivel, ascensos y descensos) y la página de cada casa con sus 8 equipos y los campeones de su Shield.
- **Cara a cara:** se eligen dos equipos y se ven todos sus partidos de todas las temporadas y competiciones, con el marcador acumulado y los cruces eliminatorios ganados. Sin selección muestra los duelos más repetidos. Cuenta cada partido de 90 minutos, también los de ida y vuelta; los penales no suman como victoria.

- **Apariencia (confirmado).** Tres opciones en Ajustes: **Automático** (sigue el modo claro u oscuro del teléfono y cambia con él), **Claro** y **Oscuro**. Se guarda aparte de la partida y se aplica antes de dibujar la pantalla, para que no parpadee. Los colores salen de variables (`--bg`, `--ink`, `--mute`, `--line`, `--soft`, `--card`, `--page`), también en las gráficas; las bolitas de equipo llevan un borde fino que se ve en los dos modos.

- **Niveles (Estadísticas › Niveles, confirmado).** Para cada equipo, cuántas temporadas de liga ha jugado en el nivel 1, 2, 3 y 4, más el nivel de la temporada actual (HOY). Arriba muestra quién tiene más temporadas en cada nivel (con empates). Las columnas se ordenan al tocarlas y respeta el filtro de casa. La temporada 1 no cuenta porque no tiene liga.

- **Pestañas de Datos (confirmado).** Se mantienen en una fila deslizable, en el orden elegido por el usuario: Ranking, Títulos, Campeones, Casas, Niveles, Finales, Récord, Temporada, Noticias, Historia, Marcas y Cara a cara. La app recuerda la pestaña principal y la sección de Datos durante la sesión, así que una recarga (por ejemplo al actualizar) no devuelve al inicio.

### 10.4 Versiones del motor y pruebas

- **Versiones de las reglas (`src/engine/versions.ts`, confirmado).** Una versión agrupa el motor de partidos y las reglas de las competiciones (grupos de los Shields, Stellar Supercup, puntos). **La versión se aplica por temporada, no por partida:** cada partida guarda un calendario de reglas (desde qué temporada rige cada versión), así se puede cambiar una regla de un año a otro sin que la historia ya jugada se modifique: cada temporada se recalcula con la versión que tenía. En Ajustes › **Reglas de la competición** se ve el calendario ("Temporadas 1 a 4: v1 · Desde la temporada 5: v2") y se cambia con **Aplicar desde la temporada N**, siempre a partir de la temporada siguiente. **v1:** defensa 4,84, sin frenos a las goleadas, Shields sorteados sin cabezas de serie, sin Stellar Supercup, liga 55 y 48 y copa 30. **v2 (actual):** frenos a las goleadas, defensa 4,75, Shields por parejas de ranking, Stellar Supercup, puntos de la sección 8 y calendario equilibrado. Las partidas antiguas (sin calendario) se leen como v1 desde la temporada 1. Al empezar una partida nueva se elige la versión; los archivos exportados llevan el calendario. Cualquier regla nueva que cambie resultados debe ser una versión nueva (v3, ...), no un cambio de la existente. Pruebas automáticas comprueban que la v1 reproduce el motor original, que un cambio de reglas no toca las temporadas anteriores y que programar el cambio en pleno juego da lo mismo que tenerlo desde el principio.
- **Pruebas.** `npm test` prueba el motor, las competencias, la evolución y las versiones. `npm run test:ui` abre la app empaquetada en un navegador real (necesita Playwright) y revisa carga, pasos hacia delante y atrás, guardado y recarga, simulación en segundo plano, selector de temporada, las pestañas de Datos, guardar y abrir archivo, versiones del motor y que no haya desbordes a lo ancho.

### 10.5 Noticias

- **Paso final de cada temporada** ("Noticias de la temporada", antes del resumen): una tarjeta con los 6 titulares más importantes, que cabe en una sola pantalla. Los demás titulares están en **Estadísticas › Noticias**, agrupados por temporada (la más reciente arriba) y filtrables por Títulos, Niveles, Marcas y Finales. La temporada en curso no aparece en la pestaña hasta que se llega a su paso, para no adelantar nada. Tocar un titular abre la ficha del primer equipo que menciona.
- **Se calculan solos** con los resultados ya jugados, sin inventar nada (`src/app/news.ts`). Tipos: triplete y doblete (liga, copa y Trophy del mismo equipo); primer título de un equipo; títulos seguidos y "revalida"; regreso al título tras 6 o más temporadas; sorpresa de la copa (campeón de los niveles 2, 3 o 4); ascenso por primera vez al nivel 1, regreso tras 4 o más temporadas y excampeones que descienden; cambio de líder del ranking histórico; récords (mayor goleada, más goles en un partido, mejor campaña del nivel 1, mejor temporada en puntos; solo cuando ya hay historia suficiente); rachas récord del universo (12 o más partidos sin perder, 7 o más victorias) y finales definidas por penales.
- **Orden de importancia:** triplete, doblete, sorpresa de la copa de nivel 4, primer título de liga, de copa y de Trophy, regreso tras sequía, resto. En la tarjeta del paso solo caben los 6 primeros.
- **Independiente del motor:** el paso existe en las partidas v1 y v2. `npx tsx scripts/news-sample.ts [semilla] [temporadas]` muestra los titulares de un universo.

## 11. Plan de trabajo

0. **Diseño del torneo** (este documento).
1. **Motor de partido** con generador aleatorio con semilla, calibrado contra los objetivos de la sección 6.
2. **Competencias y temporada:** liga, Shields, Universal Cup, 4 Seasons Trophy y el orquestador de la temporada.
3. **Evolución de equipos:** los tres factores y las simulaciones de calibración de 100 temporadas.
4. **Datos semilla y persistencia.**
5. **Interfaz de espectador** (hecha, sección 10): panel, tablas, partido con relato, fichas de equipo, historia, rankings, estadísticas y controles de simulación.
6. **Calidad y publicación** como PWA.

## 12. Pendientes por confirmar

| Tema | Estado |
|---|---|
| Puntos de temporada y ranking histórico (sección 8) | Confirmado |
| Reparto de la moral por orden entre los 32 equipos (sección 5.2) | Confirmado. En la temporada 2 queda apretada porque la temporada 1 solo da 15 puntos |
| Clasificación inicial de la pirámide (sección 9) | Confirmado: la temporada 1 (Shields y Trophy) |
| Efectos de roja (−12 %) y penal (76 %) | Confirmado |
| Shields a ida y vuelta, con localidad | Confirmado |
| Interfaz: pantallas y estilo (sección 10) | Confirmado. Texto en español, casas en español en pantalla y competencias en inglés |
| Colores de los equipos (sección 4) | Confirmado |
| Instalación como PWA, persistencia en IndexedDB y simulación en Web Worker | Hecho. `npm run build:app` genera `dist/universal.html` (archivo único, sin instalación) y `dist/app/` (PWA: manifest, service worker, íconos). La PWA solo se instala servida por http/https. La partida se guarda en IndexedDB (migra desde `localStorage`) y la simulación corre en un Web Worker (con respaldo en el hilo principal) |
| Shields por parejas de ranking, historia de finales y versiones de las reglas por temporada | Hecho (secciones 3, 10 y 10.4). Sin partidos de promoción (confirmado) |
| Modo claro, oscuro y automático | Hecho (sección 10.3). Ajustes › Apariencia |
| Noticias automáticas al final de cada temporada | Hecho (sección 10.5): paso final de la temporada y pestaña Estadísticas › Noticias |
| Stellar Supercup al final de la temporada | Hecho (sección 3). Campeón +3 puntos, finalista 0, y para que el máximo siga en 100 el campeón del nivel 1 pasa de 55 a 54 y el de la copa de 30 a 28 (confirmado); sumada en Títulos (columna STL), ficha, Casas, Finales, Historia, Marcas y Cara a cara |
| Ver temporadas pasadas en detalle y marcas del universo | Hecho. Selector de temporada en Liga, Copas y ficha del equipo; pestaña Estadísticas › Marcas (goleadas, rachas, mejores campañas) |
