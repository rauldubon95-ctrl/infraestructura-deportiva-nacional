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
- La cuadrícula de población es un modelo; suma 6.49 millones contra 6.03 del censo 2024 y se calibrará por departamento.
- **Los límites distritales abiertos no son confiables.** Entre los 231 distritos comparables, las dos fuentes
  coinciden en 0.53 de mediana (intersección sobre unión; 1 sería idéntico) y en 109 no llegan a 0.5 (`analisis/contraste_limites.py`). Presión y distancia se calculan por celda y por lugar poblado; sumar por distrito es provisional.
- El 4.3 % de los espacios está dibujado dentro de otro (la cancha dentro del estadio). Hoy se cuentan ambos: los metros cuadrados salen inflados un 5.1 %.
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

Consultadas por resumen, no a texto completo. Leerlas completas es tarea del 28 de diciembre, antes de citar detalles.
