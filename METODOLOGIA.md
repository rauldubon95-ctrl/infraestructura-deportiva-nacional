# Metodología · versión 0 (escenarios hipotéticos)

## Punto de partida
No se conoce un inventario público y georreferenciado de la infraestructura deportiva de El Salvador
(no apareció en la búsqueda; puede existir uno interno). Por eso esta versión **no describe la realidad: propone
cómo medirla** y muestra qué se podría concluir. Sus parámetros son supuestos declarados, no hallazgos.

## Por qué no basta «m² por habitante»
Primer cálculo, en línea recta y con lo que hay en OpenStreetMap (`analisis/exploracion_inicial.py`):

| Lugar | Habitantes a 5 km | Espacios mapeados | m² por habitante |
|---|---:|---:|---:|
| Estadio Mágico González (San Salvador) | 396,370 | 279 | 1.53 |
| Estadio Ana Mercedes Campos (Sonsonate) | 139,203 | 132 | 2.02 |
| Garita Palmera (Ahuachapán) | 7,839 | 5 | 3.17 |

La página da cifras hasta 2 % distintas porque agrupa la población en celdas de 500 metros para que cargue rápido.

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
Nivel comunitario, en línea recta, con radios de 1, 2 y 3 km y decaimiento gaussiano. La población se ajusta por departamento a los totales del censo 2024.

- **Personas que dependen** de cada espacio: la población se reparte según cercanía y jugadores simultáneos. La suma de los espacios es igual a la
  población con al menos una opción; el programa lo comprueba en cada corrida, junto con un caso resuelto a mano.
- **Turnos por semana** = jugadores simultáneos × horas de uso ÷ 1.5 h por sesión.
- **De cada 100 personas, cuántas podrían practicar una vez por semana** = 100 × turnos ÷ personas que dependen, con tope en 100.

| Supuesto | Valor |
|---|---|
| Jugadores simultáneos | fútbol 22, 14 o 10 según área (4,000 y 1,500 m²); futsal, playa y baloncesto 10; voleibol 12; béisbol 18; tenis 4; atletismo 20; patinaje 15; otros y sin dato 10 |
| Horas de uso | 42 por semana; la página permite moverlas de 14 a 84 |
| Acceso | sin dato se cuenta como abierto (1,965 de 2,173 espacios); los marcados privados, de clientes o cerrados salen (58) |
| Doble dibujo | sale el polígono que contiene canchas (22) |

| Población sin ningún espacio mapeado a su alcance | 1 km | 2 km | 3 km |
|---|---:|---:|---:|
| Cualquier deporte | 45.7 % | 28.1 % | 17.5 % |
| Fútbol y futsal | 48.8 % | 29.7 % | 18.5 % |
| Baloncesto | 71.0 % | 57.3 % | 49.0 % |

El porcentaje depende mucho del radio. El orden entre departamentos es más estable: su concordancia (Spearman) entre radios va de 0.85 a 1.0.
Ese orden también puede reflejar dónde hay menos mapeo; con estos datos no se pueden separar las dos cosas.

**Base censal sin resolver.** Los totales por departamento suman 5,922,921 y el total nacional publicado es 6,029,976. No se encontró la explicación de las
107,055 personas de diferencia. Se usan los departamentales sin repartir la diferencia.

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
- **OSM está incompleto y no por igual**: lo rural suele estar menos mapeado. «Sin cancha en el mapa» no es «sin cancha».
- La cuadrícula de población es un modelo y suma 6.49 millones, contra 6.03 del censo 2024. El análisis de presión la ajusta por departamento; el mapa público todavía no.
- **Los límites distritales abiertos no son confiables.** Entre los 231 distritos comparables, las dos fuentes
  coinciden en 0.53 de mediana (intersección sobre unión; 1 sería idéntico) y en 109 no llegan a 0.5 (`analisis/contraste_limites.py`). Presión y distancia se calculan por celda y por lugar poblado; sumar por distrito es provisional.
- El 4.3 % de los espacios está dibujado dentro de otro (la cancha dentro del estadio). El mapa público cuenta ambos y sus metros cuadrados salen inflados un 5.1 %; el análisis de presión quita los exteriores que contienen canchas.
- La etiqueta «estadio» de OSM no es confiable: hay 70 marcados y otros 43 espacios llamados «Estadio» marcados como cancha o pista. La distancia a estadio es un máximo, no el dato final.
- Tener un polígono no dice si la cancha está abierta, en buen estado o es gratuita.
- Las tasas por habitante del inventario solo se publican cuando un departamento está completo.

## Referencias
1. Tao et al. (2020), *Int. J. for Equity in Health*. [2SFCA jerárquico](https://scispace.com/papers/hierarchical-two-step-floating-catchment-area-2sfca-method-1bwyi42ar9)
2. Wang (2018), *The Professional Geographer*. [2SFCA invertido](https://scispace.com/papers/inverted-two-step-floating-catchment-area-method-for-3yt9hn87lg)
3. Chen y Jia (2019), *IJGIS*. [Comparación de 24 modelos](https://scispace.com/papers/a-comparative-analysis-of-accessibility-measures-by-the-two-2wtlr7olyk)
4. McGrail (2012), *Int. J. of Health Geographics*. [Mejoras recientes al 2SFCA](https://scispace.com/papers/spatial-accessibility-of-primary-health-care-utilising-the-3gvqfx9rd7)
5. Reimers et al. (2014), *PLOS ONE*. [Cercanía y práctica en Alemania](https://scispace.com/papers/proximity-to-sports-facilities-and-sports-participation-for-5ekb7v1ed9)
6. Prins et al. (2012), *IJBNPA*. [Disponibilidad y práctica en Países Bajos](https://scispace.com/papers/are-neighbourhood-social-capital-and-availability-of-sports-4ceha9zoe0)

7. UNESCO (2015). [Carta Internacional de la Educación Física, la Actividad Física y el Deporte](https://webarchive.unesco.org/web/20160808125225/http://unesdoc.unesco.org/images/0023/002354/235409s.pdf)

Consultadas por resumen o por buscador, no a texto completo. Leerlas completas es tarea del 27 de diciembre, antes de citar detalles.
