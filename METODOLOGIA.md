# Metodología · versión 0 (escenarios hipotéticos)

## Punto de partida
No se conoce un inventario público y georreferenciado de la infraestructura deportiva de El Salvador
(no apareció en la búsqueda; puede existir uno interno). Por eso esta versión **no describe la realidad: propone
cómo medirla** y muestra qué se podría concluir. Sus parámetros son supuestos declarados, no hallazgos.

## Por qué no basta «m² por habitante»
En línea recta y con lo que hay en OpenStreetMap, como lo muestra la página:

| Lugar | Habitantes a 5 km | Espacios mapeados | m² por habitante |
|---|---:|---:|---:|
| Estadio Mágico González (San Salvador) | 347,524 | 249 | 1.16 |
| Estadio Ana Mercedes Campos (Sonsonate) | 128,379 | 129 | 1.72 |
| Garita Palmera (Ahuachapán) | 7,437 | 5 | 3.33 |

El primer cálculo (`analisis/exploracion_inicial.py`) daba 1.71, 2.21 y 3.36. Bajó al ajustar la población al censo y al dejar de contar dos veces un estadio y su cancha.

Garita Palmera saldría como la **mejor** dotada. El indicador no distingue una cancha de tierra de un estadio, ni ve que
el resto de la oferta queda lejos. Comparar los tres lugares con una sola vara produce una conclusión equivocada.

## Tres niveles que no se comparan entre sí
| Nivel | Qué es | Radio supuesto (bajo · medio · alto) |
|---|---|---|
| 1 Comunitario | cancha de barrio o cantón; se llega a pie | 1 · 2 · 3 km |
| 2 Municipal | estadio o complejo local, liga y entrenamiento | 5 · 10 · 15 km |
| 3 Nacional o departamental | sede de alto rendimiento o gran aforo | 25 · 50 · 75 km |

A Garita Palmera no se le pregunta por qué no tiene un estadio nacional, sino si tiene su nivel 1 y a qué distancia
quedan el 2 y el 3. La separación por niveles sigue el 2SFCA jerárquico [1].

## Oferta: qué cuenta y de qué nivel es (`analisis/oferta.py`)
OpenStreetMap no trae nivel ni aforo, y su etiqueta «stadium» falla en los dos sentidos: marca así dos canchas de tenis y deja como simple cancha a 42 llamadas «Estadio».
Por eso el nivel sale de reglas escritas, y cada espacio guarda cuál se le aplicó.

**Qué cuenta.** De 2,173 canchas, estadios y pistas dibujados quedan 2,115. Salen 25 predios con sus canchas dibujadas adentro, 11 dibujos repetidos (más de 90 % de superficie común)
y 22 piezas de menos de 100 m², como un foso de salto. Una pista y la cancha que rodea son dos espacios. En los metros cuadrados la diferencia es de 9.3 %.

| Nivel | Regla | Espacios |
|---|---|---:|
| 3 Nacional o departamental | está en `analisis/paises/sv_sedes.csv`, con su fuente | 33 |
| 2 Municipal | su nombre dice estadio, polideportivo, complejo o centro deportivo, parque de pelota o municipal, y no es de cantón, colonia o similar; o comparte sitio con uno así | 74 |
| 1 Comunitario | las demás canchas, por descarte | 1,956 |
| Sin clasificar | «estadio» sin nombre que lo confirme (22), pista suelta (19), nombre de sede con tamaño menor a fútbol 11 (9), en la lista pero sin fuente (2) | 52 |

- **Son supuestos** que el nombre refleje la función y que 4,000 m² sea el mínimo de una cancha de fútbol 11 (90 × 45 m).
- La lista de nivel 3 es **parcial**: sale de notas de prensa sobre primera división, los Juegos de 2023 y Prodeporte II. No se encontró el inventario del INDES. Esa lista manda sobre
  las reglas, así que ahí se corrige a mano cualquier espacio. Siete de sus sedes no están dibujadas o no se pudieron ubicar.
- De los 43 llamados «Estadio» y marcados como otra cosa, 33 quedan en nivel 2, 7 en nivel 3, 1 en nivel 1 (es un «mini estadio») y 2 sin clasificar.
- La mitad de la población vive a menos de 4.9 km de una sede de nivel 2 o 3. Con la etiqueta de OpenStreetMap salían 8.0 km.
- 203 espacios están dentro de escuelas y 31 dentro de universidades. No se sabe si abren al público. Si no abrieran, la población sin ningún espacio a 1 km pasaría de 45.7 % a 45.8 %, y sin
  cancha de baloncesto, de 71.0 % a 72.1 %.

## Cuánto le falta al mapa
Se comparan 140 canchas y estadios publicados por Meta (Overture `places`, que no los copia de OpenStreetMap) con lo dibujado. **El 65 % tiene un espacio a menos de 50 m**
(intervalo de Wilson al 95 %: 57 a 72 %). Los mismos lugares, corridos al azar entre 400 y 1,000 m, coinciden el 3 %. A 200 m coincide el 71 %, pero ahí el azar ya aporta cerca de 19 %.

- Por población a 1 km, el resultado es 64 % en el tercio menos poblado, 67 % en el intermedio y 64 % en el más poblado, con menos de 50 lugares por grupo. **Esta muestra no confirma que lo rural
  esté menos mapeado**; tampoco lo descarta.
- No es un conteo de canchas faltantes: la otra fuente favorece lugares con página en redes, y su ubicación puede fallar. No alcanza para una cifra por departamento.
- Los 41 lugares sin ningún dibujo a 200 m se muestran en el mapa como «canchas por verificar».
- Se descartó otra señal, la proporción de edificios dibujados a mano: San Salvador sale con la más baja (9 %) y es donde más canchas hay.

## Presión de población
Para cada instalación *j*, dentro de su nivel y deporte, con el 2SFCA invertido [2]:

    presión_j = Σ_i  P_i · f(d_ij) / Σ_k S_k · f(d_ik)

*P* población que podría practicar, *S* capacidad, *d* distancia, *f* decaimiento con la distancia. Se lee como personas por
unidad de capacidad. La gente se reparte entre todas las opciones a su alcance, así que un estadio rodeado de canchas recibe
menos presión que uno solitario con la misma población alrededor.

**Capacidad semanal (supuesta):** jugadores simultáneos según reglamento × horas útiles ÷ duración de la sesión. Horas útiles y
duración son supuestos por escenario. Cuando haya levantamiento se reemplazan por horas, estado e iluminación medidos.

**El radio pesa.** En comparaciones de variantes del método, el tamaño del área de captación es el componente más crítico a escala
pequeña [3], y lo urbano y lo rural requieren radios distintos [4]. Por eso todo se calcula con los tres radios.

### Lo que ya se calcula (`analisis/presion.py`)
Nivel comunitario, en línea recta, con radios de 1, 2 y 3 km y decaimiento gaussiano. La población se ajusta por departamento a los totales del censo 2024,
con la misma función que usa el mapa público (`analisis/comun.py`).

- **Personas que dependen** de cada espacio: la población se reparte según cercanía y jugadores simultáneos. La suma de los espacios es igual a la
  población con al menos una opción; el programa lo comprueba en cada corrida, junto con un caso resuelto a mano.
- **Turnos por semana** = jugadores simultáneos × horas de uso ÷ 1.5 h por sesión.
- **De cada 100 personas, cuántas podrían practicar una vez por semana** = 100 × turnos ÷ personas que dependen, con tope en 100.

| Supuesto | Valor |
|---|---|
| Jugadores simultáneos | fútbol 22, 14 o 10 según área (4,000 y 1,500 m²); futsal, playa y baloncesto 10; voleibol 12; béisbol 18; tenis 4; atletismo 20; patinaje 15; otros y sin dato 10 |
| Horas de uso | 42 por semana; la página permite moverlas de 14 a 84 |
| Acceso | sin dato se cuenta como abierto (1,929 de los 2,058 espacios usados); los marcados privados, de clientes o cerrados salen (57) |
| Doble dibujo | salen predios, repetidos y piezas (58), según `analisis/oferta.py` |

| Población sin ningún espacio mapeado a su alcance | 1 km | 2 km | 3 km |
|---|---:|---:|---:|
| Cualquier deporte | 45.7 % | 28.1 % | 17.5 % |
| Fútbol y futsal | 48.8 % | 29.7 % | 18.5 % |
| Baloncesto | 71.0 % | 57.3 % | 49.0 % |

El porcentaje depende mucho del radio. El orden entre departamentos es más estable: su concordancia (Spearman) entre radios va de 0.85 a 1.0.
Ese orden también puede reflejar dónde hay menos mapeo; con estos datos no se pueden separar las dos cosas.

**Base censal sin resolver.** Los totales por departamento suman 5,922,921 y el total nacional publicado es 6,029,976: faltan 107,055 personas.
Explicación probable, **sin confirmar**: población que el censo no ubicó en un departamento. Lo sugieren un [artículo de la revista ECA](https://revistas.uca.edu.sv/index.php/eca/article/download/10394/10725/25949)
y Wikipedia, que habla de personas privadas de libertad; ambos se vieron solo en resumen del buscador. Se usan los totales departamentales sin repartir la diferencia.

## Población por distrito y límites (`analisis/territorio.py`)
**Es una estimación, no el dato censal.** La proyección 2024 de UNFPA y DIGESTYC da el peso de cada distrito dentro de su departamento, y el censo da el total:

    distrito = proyección del distrito × censo del departamento ÷ proyección del departamento

- Supone que los pesos de la proyección siguen vigentes. Se reparte sin perder personas: cada departamento suma exactamente lo que dice el censo.
- **Homónimos.** La tabla trae 8 distritos con nombre repetido puestos en el lugar equivocado. Hay 384 maneras de ubicarlos y solo una cuadra con los totales
  departamentales de la misma publicación; el programa las prueba todas y se detiene si no queda exactamente una.
- **Error.** Contra siete cifras del censo que aparecieron en el buscador (fuente secundaria, no es una muestra), seis difieren entre 2 % y 9 %. La séptima, San Isidro
  Labrador, tiene 586 habitantes y la estimación da 1,292. **En distritos pequeños no sirve para tasas por habitante.**
- El censo sí publicó población por distrito, pero no se consiguió la tabla. Al guardarla como `analisis/paises/sv_censo.csv` (`codigo,poblacion`) reemplaza a la estimación
  y el dato pasa a marcarse «censo».

**Límites.** 261 de 262 distritos tienen un límite provisional de Overture; Sonzacate no aparece en la fuente. Se emparejaron por nombre y 21 a mano, por errores de escritura o de
departamento. Quedan 10 polígonos sin nombre (531 km², el mayor en Sonsonate) que no se asignan. La base los guarda aparte, con su fuente y su licencia: avisan si un punto cae
fuera, pero solo un límite oficial impide validar una ficha.

## Derecho a practicar deporte
La Carta Internacional de la Educación Física, la Actividad Física y el Deporte (UNESCO, revisada en 2015) lo reconoce en su artículo 1. Aquí se miden dos
condiciones mínimas para ejercerlo: que haya un espacio cerca y que alcance. Seguridad, costo, horarios y participación de mujeres no salen del mapa; los pregunta
el formulario. Un porcentaje bajo señala una limitación probable, no prueba una violación del derecho. Falta leer la Ley General de los Deportes antes de citarla.

## Aportes de quienes practican
`/aportar` recoge lugar, deporte, instalación, personas en un día normal y días por semana. **Asistencias por semana** = personas × días. Se comparan con:
- los turnos posibles del espacio, cuando el aporte señala uno que ya está en el mapa;
- la población que vive dentro del radio, en todos los casos.

Una asistencia no es una persona distinta. Quien responde lo hace por voluntad propia, así que los aportes **no son una muestra** y no se extrapolan. Un lugar
aportado que no está en el mapa todavía no cambia el modelo: primero se verifica y se incorpora a la capa.

## Distancias
Por la red vial, no en línea recta, desde cada lugar poblado hasta el espacio más cercano de cada nivel y deporte.
No hay una capa oficial de cantones a mano: se usan los lugares poblados de Overture y se dice así.

La relación entre cercanía y práctica no es uniforme: en adolescentes alemanas, vivir más lejos del gimnasio se asoció con menos
deporte bajo techo [5]; en adolescentes de Países Bajos, la disponibilidad no se asoció con la práctica [6]. **La distancia mide oportunidad, no práctica.**

## Escenarios
- **A. Mínimo comunitario:** ¿a quién le falta un nivel 1 dentro del radio?
- **B. Concentración:** ¿qué parte de la capacidad de cada deporte está en qué parte de la población?
- **C. Intervención:** si se agregan *n* canchas de un deporte, ¿dónde baja más la presión?

Una conclusión se reporta solo si se mantiene en los tres radios. Si cambia, se reporta que cambia.

## Límites que hay que decir siempre
- **OSM está incompleto**: de las canchas que menciona otra fuente, aparece el 65 %. «Sin cancha en el mapa» no es «sin cancha».
- La cuadrícula de población es un modelo. Sin ajustar suma 6.50 millones; se ajusta por departamento al censo 2024, con factores de 0.78 (Chalatenango) a 1.02 (La Unión).
  Dentro del departamento, dónde vive la gente sigue siendo una estimación. El ajuste supone que el error es igual en todas las edades.
- **Los límites distritales abiertos no son confiables.** Entre los 231 distritos comparables, las dos fuentes
  coinciden en 0.53 de mediana (intersección sobre unión; 1 sería idéntico) y en 109 no llegan a 0.5 (`analisis/contraste_limites.py`). Presión y distancia se calculan por celda y por lugar poblado; sumar por distrito es provisional.
- El nivel de cada espacio se deduce de su nombre, su tamaño y una lista parcial. «Comunitario» quiere decir que nada indica un nivel mayor, no que alguien lo haya comprobado.
- Pueden faltar gimnasios techados: se leen terrenos deportivos dibujados, no edificios.
- Tener un polígono no dice si la cancha está abierta, en buen estado o es gratuita.
- Las tasas por habitante del inventario solo se publican cuando todos los distritos de un territorio están completos.

## Referencias
1. Tao et al. (2020), *Int. J. for Equity in Health*. [2SFCA jerárquico](https://scispace.com/papers/hierarchical-two-step-floating-catchment-area-2sfca-method-1bwyi42ar9)
2. Wang (2018), *The Professional Geographer*. [2SFCA invertido](https://scispace.com/papers/inverted-two-step-floating-catchment-area-method-for-3yt9hn87lg)
3. Chen y Jia (2019), *IJGIS*. [Comparación de 24 modelos](https://scispace.com/papers/a-comparative-analysis-of-accessibility-measures-by-the-two-2wtlr7olyk)
4. McGrail (2012), *Int. J. of Health Geographics*. [Mejoras recientes al 2SFCA](https://scispace.com/papers/spatial-accessibility-of-primary-health-care-utilising-the-3gvqfx9rd7)
5. Reimers et al. (2014), *PLOS ONE*. [Cercanía y práctica en Alemania](https://scispace.com/papers/proximity-to-sports-facilities-and-sports-participation-for-5ekb7v1ed9)
6. Prins et al. (2012), *IJBNPA*. [Disponibilidad y práctica en Países Bajos](https://scispace.com/papers/are-neighbourhood-social-capital-and-availability-of-sports-4ceha9zoe0)

7. UNESCO (2015). [Carta Internacional de la Educación Física, la Actividad Física y el Deporte](https://webarchive.unesco.org/web/20160808125225/http://unesdoc.unesco.org/images/0023/002354/235409s.pdf)

Consultadas por resumen o por buscador, no a texto completo. Leerlas completas es tarea del 27 de diciembre, antes de citar detalles.
