# Metodología · versión 1
Del 27 de diciembre de 2026.

## Punto de partida
No encontramos un inventario público y georreferenciado de la infraestructura deportiva de El Salvador. La ley encarga al INDES un listado cada año; lo único que hallamos publicado es una
lista de 2019 con 37 instalaciones. Por eso esta nota **describe lo que está dibujado en los mapas abiertos, no todo lo que existe**. La población es la del Censo 2024. Los radios, las velocidades
y la capacidad son supuestos, y cada sección dice cuáles.

## Qué se puede concluir hoy
«Más» y «menos» comparan con el país. Un territorio se señala solo si queda del mismo lado, y por más de 5 %, en todas las formas de medir. El 5 % es un **supuesto nuestro**.

| Pregunta | Resultado | ¿Resiste? |
|---|---|---|
| ¿Hay un espacio al que se llegue a pie? | El 38.8 % de la gente, unos 2,296,000 habitantes, no tiene ninguno mapeado a 2 km por calle. Con 1 km es 57.6 % y con 3 km, 28.3 % | El porcentaje depende del radio. La comparación entre departamentos sí resiste en 13 de 14 |
| ¿Cuánta gente hay por sede municipal? | Una sede municipal o mayor por cada 57,500 personas | Resiste en 10 de 14 departamentos |
| ¿Y por sede nacional o departamental? | Una por cada 131,600 personas | **No resiste en ninguno.** No conviene comparar departamentos con esta cifra |
| ¿La oferta de cada deporte está donde vive la gente? | La Libertad y San Salvador tienen el 63.0 % de la capacidad de baloncesto y el 39.3 % de la gente. En fútbol, el 29.9 % | Sí, aun en el caso menos favorable (52.0 % y 32.5 %) |
| ¿Cuánto ayudaría construir? | 15 canchas en los mejores puntos darían un espacio a 2 km a 138,820 personas, el 6.0 % de quienes no lo tienen | El número es del modelo. Cuáles puntos cambia según cómo se mida |

**Son dos carencias distintas, y casi no coinciden en el mapa:**

| Lo que resiste | Departamentos |
|---|---|
| Más gente sin espacio a pie, y menos gente por sede municipal | Cabañas, Chalatenango, La Unión, San Miguel y San Vicente |
| Menos gente sin espacio a pie, y más gente por sede municipal | La Libertad y San Salvador |
| Más en las dos | Ahuachapán y Santa Ana |
| Solo una de las dos se puede afirmar | Cuscatlán, La Paz y Usulután: más gente sin espacio a pie. Sonsonate: menos. Morazán: menos gente por sede municipal |

- En Ahuachapán el mapa está claramente más incompleto que en el resto: parte de lo que falta puede ser dibujo y no canchas.
- Menos gente por sede no quiere decir que la sede quede cerca. Vea «En carro, sedes municipales y nacionales».
- Nada de esto dice en qué estado está cada lugar, si abre al público ni cuánta gente practica.

### Cómo comprobar las cifras
```bash
python analisis/comprobar_nota.py
```
Compara las cifras de esta nota con los resultados guardados en el repositorio y falla si alguna no coincide. Al final dice qué números no puede comprobar: los de fuentes externas, los supuestos y las pruebas que se
hicieron una sola vez. Con `--datos analisis/datos` repite también los tres contrastes sueltos. `python analisis/todo.py` rehace los resultados desde los datos.

## Por qué no basta «m² por habitante»
Primer cálculo, en línea recta y con lo que hay en OpenStreetMap (`analisis/exploracion_inicial.py`):

| Lugar | Habitantes a 5 km | Espacios mapeados | m² por habitante |
|---|---:|---:|---:|
| Estadio Mágico González (San Salvador) | 396,370 | 279 | 1.53 |
| Estadio Ana Mercedes Campos (Sonsonate) | 139,203 | 132 | 2.02 |
| Garita Palmera (Ahuachapán) | 7,839 | 5 | 3.17 |

Esta tabla es de aquel primer cálculo, con la población de HRSL sin ajustar. La página usa la del censo, así que sus cifras son distintas.

Garita Palmera saldría como la **mejor** dotada. El indicador no distingue una cancha de tierra de un estadio, ni ve que
el resto de la oferta queda lejos. Comparar los tres lugares con una sola vara produce una conclusión equivocada.

## Tres niveles que no se comparan entre sí
| Nivel | Qué es | Radio supuesto (bajo · medio · alto) |
|---|---|---|
| 1 Comunitario | cancha de barrio o cantón; se llega a pie | 1 · 2 · 3 km |
| 2 Municipal | estadio o complejo local, liga y entrenamiento | 5 · 10 · 15 km |
| 3 Nacional o departamental | sede de alto rendimiento o gran aforo | 25 · 50 · 75 km |

A Garita Palmera no se le pregunta por qué no tiene un estadio nacional, sino si tiene su nivel 1 y a qué distancia
quedan el 2 y el 3. Separar niveles, con radios y medios de transporte distintos, viene del 2SFCA jerárquico [1]; no lo seguimos completo. Ese método suma los niveles en un solo puntaje y agrega una penalización
por distancia absoluta. Aquí los niveles no se suman, porque una cancha de barrio no reemplaza a un estadio, y la distancia se da aparte.

Cada espacio lleva su nivel: vea «Nivel de cada espacio». **Es una aproximación**: ninguna fuente dice el aforo ni el uso real. La distancia y la presión de población se calculan para los tres.

## Qué se cuenta (`marcar`, en `analisis/comun.py`)
Una sola regla para el mapa, las cifras y el análisis. De los 2,264 espacios dibujados se cuentan **2,063**.

| No se cuenta | Cuántos | Por qué |
|---|---:|---|
| Uso | 91 | parques, juegos infantiles, campos recreativos y golf |
| Acceso | 58 | marcados privados, de clientes o cerrados |
| Doble dibujo | 34 | el predio que ya trae sus canchas dibujadas adentro: cuentan ellas. También la cancha repetida, y la pista trazada como anillo y otra vez como relleno o como línea: cuenta el anillo |
| Pieza | 18 | círculos de lanzamiento y carriles de menos de 200 m² (o 150 m si es línea). Antes cada uno contaba como 20 deportistas |

**Estadios: 102.** Los que OpenStreetMap marca así y los que se llaman «Estadio» aunque estén como cancha o pista. Una marca sola no basta si mide menos de 1,000 m²: había canchas de tenis de 264 m². Si el estadio
ya trae sus canchas adentro, cede el puesto y el nombre a la principal, para contar una vez. Dos pistas del mismo deporte son la misma si sus bordes de afuera no se separan más de 15 m. Ese límite y los tres de tamaño son **supuestos nuestros**.

## Nivel de cada espacio (`analisis/nivel.py`)
OpenStreetMap no trae el nivel ni el aforo, y su etiqueta de estadio falla en los dos sentidos. Lo ponemos con reglas escritas, y la ficha de cada espacio dice cuál se le aplicó. No cambia qué se cuenta.

| Nivel | Espacios | Cómo se asigna |
|---|---:|---|
| 3 Nacional o departamental | 73 | están dentro de una de las 45 sedes de `analisis/paises/sv_sedes.csv`. 37 están dibujadas; las otras 8 solo tienen su punto |
| 2 Municipal | 63 | su nombre dice estadio, polideportivo, complejo deportivo, parque de pelota o municipal, y no dice que sea de una colonia, un cantón o una comunidad |
| 1 Comunitario | 1,878 | las demás canchas |
| Sin clasificar | 49 | 17 pistas sin más señas, 22 estadios que nada más confirma y 10 lugares donde el nombre y el tamaño se contradicen |

- **Tres motivos para el nivel 3**, y se guarda cuál: 19 sedes de competencia nacional con una fuente que se leyó, 7 que solo están en Prodeporte II (un programa de obras, no una competencia) y 19
  que solo están en la lista del INDES de 2019. Dos canchas sueltas de esa lista quedan en nivel 2.
- Un espacio dentro de una sede toma el nivel de la sede. Por eso hay más espacios que sedes.
- **Supuestos:** que el nombre refleja la función, que lo que administra el INDES sirve a más de un municipio, y que un lugar de menos de 4,000 m² no es sede municipal de fútbol.
- 192 espacios están dentro de una escuela y 24 dentro de una universidad. Cuentan, pero no se sabe si abren al público.

## Instalaciones del INDES (`datos/indes/`)
Lista oficial de noviembre de 2019: 37 instalaciones con dirección, sin coordenadas. Se ubicaron 35 en mapas abiertos, tres como «probable». No dice el estado de cada una, no trae ninguna en Morazán y no es un
inventario de lo público. No se suman a los espacios, porque muchas ya están dibujadas. Las dos sin ubicar y las dudas están en `datos/indes/LEAME.md`.

## Universidades (`analisis/universidades.py`)
La lista de sedes es la de la matrícula de 2018 del Ministerio de Educación, la más reciente que se encontró con detalle por sede: 41 instituciones y 64 sedes, dos de ellas agregadas porque están en el mapa y no en la lista. No trae
direcciones; se buscaron por nombre en mapas abiertos (`datos/universidades/LEAME.md`). Una instalación es del campus si su punto interior cae dentro del contorno.

| Qué se sabe | Sedes | Estudiantes en 2018 |
|---|---|---|
| Con instalaciones dibujadas | 16 | 102,701 |
| Campus dibujado, sin instalaciones | 24 | 70,777 |
| Ubicada, sin contorno: no se puede saber | 14 | 13,748 |
| Sin ubicar | 10 | 3,293 |

Son 39 instalaciones; 8 están marcadas como privadas. De ellas, 2 son piscinas y 5 son edificios con nombre deportivo, que en Overture vienen en otras capas y se buscan por nombre: un gimnasio sin nombre no aparece, así que **el vacío no
prueba que falten**. Otras 4 son puntos de Overture Places: se muestran como «por verificar» y no se cuentan.

**Escenario.** A 2 km a pie de una instalación universitaria viven unas 323,163 personas, pero casi todas tienen otro espacio cerca: si las que hoy se cuentan cerraran al público, 4,608 más quedarían sin ninguno, y si abrieran las
privadas, 10,062 pasarían a tener uno. Mide cobertura, no calidad ni saturación; solo usa canchas, estadios y pistas, como el resto del análisis; y supone que las que no dicen su acceso están abiertas.

## Deportes según el INDES (`analisis/deportes.py`)
Son 50 deportes con nombre propio en las tablas de presupuesto de tres memorias de labores. Solo 13 se pueden contar en el mapa, los que se juegan en cancha o pista con etiqueta propia. Fútbol y baloncesto tienen espacios en los 14 departamentos; de
balonmano, hockey y rugby no hay ninguno dibujado, y eso no prueba que no se jueguen en otra cancha. De los demás no se da cifra. En qué tipo de lugar se practica cada uno es clasificación nuestra.

Hay 487 piscinas dibujadas y 121 miden 24.5 metros o más de largo, pero solo 8 dicen que son para nadar. No se distingue una deportiva de la de un hotel, y por eso natación queda sin dato.

Estos conteos usan la etiqueta original de OpenStreetMap y pueden diferir de los grupos del mapa: ahí «tenis» incluye pádel y «fútbol» incluye futsal.

## Presión de población
Para cada instalación *j*, dentro de su nivel y deporte, con el 2SFCA invertido [2, 3]:

    presión_j = Σ_i  P_i · f(d_ij) / Σ_k S_k · f(d_ik)

*P* población que podría practicar, *S* capacidad, *d* distancia, *f* decaimiento con la distancia. Se lee como personas por
unidad de capacidad. La gente se reparte entre todas las opciones a su alcance, así que un estadio rodeado de canchas recibe
menos presión que uno solitario con la misma población alrededor.

**Capacidad semanal (supuesta):** jugadores simultáneos según reglamento × horas útiles ÷ duración de la sesión. Horas útiles y
duración son supuestos por escenario. Cuando haya levantamiento se reemplazan por horas, estado e iluminación medidos.

**Dónde está probado y dónde no.** En los hospitales de Florida, lo que estima el 2SFCA invertido se comparó con los pacientes que de verdad tuvo cada uno: R² de 0.62 [3]. El 2SFCA ya se ha usado con instalaciones
deportivas, por ejemplo en Gales [10] y en Dongguan, China [11]. De los 19 trabajos que dio una búsqueda en OpenAlex leímos el título y, cuando lo había, el resumen: no vimos uno que lo compare con cuánta gente llega a
cada cancha. Aquí tampoco hay con qué hacerlo. Hasta entonces, *personas que dependen* es un reparto posible, no un conteo.

**El radio y la curva pesan.** A escala de un barrio, lo más crítico es el tamaño del área; a la de un estado, pesa más la forma de la curva de distancia [4]. Y con un solo radio para todos las afueras de las ciudades
salen peor de lo que están [5]. Por eso todo se calcula con tres radios, y además:
- **sin decaimiento**: dentro del radio, cerca y lejos pesan igual;
- **con radio variable**: cada persona usa el menor de los tres radios que le da al menos una opción. Es una **regla nuestra**, más simple que las de [5].

A pie, ninguna de las dos cambia el orden de los departamentos: la concordancia (Spearman) es de 1.0 en jugadores por persona. En las sedes sí cuentan, y entran en las formas de medir de abajo.

### A pie, todos los espacios (`analisis/presion.py`)
Nivel comunitario. Entran también las sedes mayores, porque a quien las tiene a pie le sirven. **Por la red de calles**, con radios de 1, 2 y 3 km y decaimiento gaussiano. La misma cuenta en línea recta se guarda al lado, como piso.

- **Personas que dependen** de cada espacio: la población se reparte según cercanía y jugadores simultáneos. La suma de los espacios es igual a la
  población con al menos una opción; el programa lo comprueba en cada corrida, junto con un caso resuelto a mano.
- **Turnos por semana** = jugadores simultáneos × horas de uso ÷ 1.5 h por sesión.
- **De cada 100 personas, cuántas podrían practicar una vez por semana** = 100 × turnos ÷ personas que dependen, con tope en 100.

| Supuesto | Valor |
|---|---|
| Jugadores simultáneos | fútbol 22, 14 o 10 según área (4,000 y 1,500 m²); futsal, playa y baloncesto 10; voleibol 12; béisbol 18; tenis 4; atletismo 20; patinaje 15; otros y sin dato 10 |
| Horas de uso | 42 por semana; la página permite moverlas de 14 a 84. El [manual del INDES](https://transparencia.gob.sv/descarga_archivo.php?id=NjczNzYz&inst=673763) pide no pasar de 12 en grama natural: 42 puede ser demasiado para esas canchas, y casi nunca se sabe de qué es el piso |
| Acceso | sin dato se cuenta como abierto: 1,934 de los 2,063 espacios |

| Población sin ningún espacio mapeado a su alcance, por calle (en línea recta) | 1 km | 2 km | 3 km |
|---|---:|---:|---:|
| Cualquier deporte | 57.6 % (45.0) | 38.8 % (27.6) | 28.3 % (17.4) |
| Fútbol y futsal | 62.8 % (48.3) | 41.4 % (29.1) | 29.9 % (18.3) |
| Baloncesto | 80.1 % (70.6) | 65.4 % (57.1) | 56.6 % (49.1) |

El porcentaje depende mucho del radio y de cómo se mida la distancia. El orden entre departamentos es más estable: su concordancia (Spearman) va de 0.86 a 0.98
entre radios y de 0.95 a 1.0 entre calle y línea recta. Ese orden también puede reflejar dónde hay menos mapeo: vea «Qué tan firme es la falta».

**Qué resiste.** Se compara cada departamento con el país de 6 formas: los tres radios, por calle y en línea recta. Tienen más gente sin espacio en las 6 Ahuachapán, Cabañas, Chalatenango, Cuscatlán, La Paz, La Unión,
San Miguel, San Vicente, Santa Ana y Usulután; menos en las 6, La Libertad, San Salvador y Sonsonate. Morazán depende de cómo se mida. De los 44 municipios resisten 32.

### En carro, sedes municipales y nacionales (`analisis/presion_sedes.py`)
El mismo modelo con otra oferta: cada **sede entera** cuenta como una, y el recorrido es en carro, respetando el sentido de las calles. Los radios son los de la tabla de niveles. No se sabe el aforo, las horas
ni si la sede se presta; por eso el resultado son **personas por sede** y no turnos.

| Sedes | Cuántas | Personas por sede en el país | Gente sin ninguna a su alcance, con radio bajo · medio · alto |
|---|---:|---:|---|
| Municipal o mayor | 103 | 57,500 | 57.5 · 31.1 · 15.1 % |
| Nacional o departamental | 45 | 131,600 | 12.3 · 1.2 · 0.2 % |

El promedio del país es población entre sedes y no cambia con el radio; lo que cambia es cómo se reparte entre territorios.

**Qué resiste.** Se calcula de 32 formas: cuatro alcances (los tres radios y el variable), con y sin decaimiento, dos maneras de contar (cada sede igual, o según los jugadores que caben en lo dibujado) y dos
criterios de qué es una sede (la regla y la contraria, la misma de «Cuánto depende de la clasificación»). Hasta el 26 de diciembre eran 12, sin el radio variable ni la curva plana.

| Nivel | Más gente por sede en las 32 | Menos en las 32 | Depende de cómo se mida |
|---|---|---|---|
| Municipal | Ahuachapán, La Libertad, San Salvador y Santa Ana: de 70,000 a 108,000 | Cabañas, Chalatenango, La Unión, Morazán, San Miguel y San Vicente: de 24,000 a 37,000 | 4 departamentos y 20 de 44 municipios |
| Nacional | ninguno | ninguno | los 14 departamentos y los 44 municipios |

- Las cifras de la tabla son de la forma principal: la regla, y cada sede contada igual, con los tres radios.
- **La comparación municipal resiste; la nacional, no.** Con 12 formas parecían firmes Ahuachapán y La Paz en lo nacional; con 32 dejan de serlo. El orden entre departamentos concuerda de 0.97 a 1.0 (Spearman) entre radios en lo municipal, y de 0.55 a 0.88 en lo nacional. Al cambiar el
  criterio de sede baja a 0.91 en lo municipal y a 0.45 en lo nacional. Mientras no se decida qué es una sede nacional, no conviene comparar departamentos con esa cifra.
- **Menos gente por sede no es estar cerca.** Este método compara una sede con las demás que alcanza la gente; no ve si todas quedan lejos, un sesgo que ya está descrito [1]. Chalatenango tiene menos gente por sede
  municipal que el país, y es donde más lejos queda la nacional. Se leen juntas la presión y la distancia.
- Las 32 formas usan los mismos datos. Que coincidan dice que la conclusión no depende de esas decisiones, no que el mapa esté completo: una sede municipal que nadie nombró no cuenta.
- De 10 sedes no hay cancha dibujada. Al contar por tamaño toman la mediana de las demás: es un supuesto.
- Comprobado aparte en 25 casas al azar, con otro cálculo del recorrido, y rehaciendo la presión municipal a 10 km sin el modelo: mismas sedes y mismas cifras.

## Población: Censo 2024
`analisis/censo.py` resume las bases públicas del Banco Central de Reserva a conteos por distrito (`datos/censo/`). Los 262 distritos coinciden con el tabulado oficial en
total, hombres y mujeres; si uno no coincide, el programa se detiene. Las bases traen un registro por persona y **no se copian al repositorio**; los flujos de trabajo de
menos de 10 personas se juntan en «otros».

- **Dónde vive la gente dentro del municipio** sale de la cuadrícula HRSL, ajustada para que cada uno de los 44 municipios sume lo que dice el censo. Se ajusta por municipio y
  no por distrito porque los límites distritales abiertos no son confiables: 57 de 241 distritos comparables habrían pedido un factor fuera de 0.67 a 1.5. Por municipio el
  factor va de 0.73 a 1.57. Donde se aleja de 1, la cuadrícula o el límite describen mal el lugar.
- **Corrección con edificios.** La cuadrícula ponía a unas 23,800 personas en una zona rural de Chalatenango Sur con 575 edificios: 41 por edificio, cuando el promedio del país es
  2.3. Ahora cada bloque de 1 km queda a medio camino (media geométrica) entre la cuadrícula y los edificios vistos desde satélite (Overture: 2,644,577), y después se ajusta al censo.
  Examen con 63 distritos cuyo límite coincide en dos fuentes y que no se usan en el cálculo (`analisis/contraste_poblacion.py`): el error mediano baja de 14.7 % a 9.2 %. Eligiendo el
  peso con la mitad de los distritos y midiendo en la otra, de 13.8 % a 9.8 %. Mejora 38 de 63, no todos. En esa zona quedan unas 5,200 personas, que todavía parecen muchas.
- **Las 107,055 personas de diferencia, resueltas.** Los departamentos suman 5,922,921 y el total nacional es 6,029,976. La diferencia es el grupo «No especificado» del
  censo, que no tiene departamento. En la base de viviendas esas personas aparecen en 14 viviendas codificadas como «Centro penal o readaptación de menores»; 94,112 son
  hombres. No se reparten: quedan fuera del análisis.
- La tabla `cod-ps-slv` de HDX, que antes se tomaba como población 2024, es una **proyección** del censo de 2007 según su nota técnica. Ya no se usa como base.

## Derecho a practicar deporte
La Ley General de los Deportes [8] dice que «todos los habitantes tienen el derecho a la práctica del deporte y la actividad física sin discriminación alguna» (artículo 2, letra j) y obliga al Órgano Ejecutivo a
garantizar «el derecho fundamental de acceder al deporte» (artículo 3). La carta de la UNESCO [9] también lo reconoce, en su artículo 1.

La misma ley encarga al INDES «realizar anualmente un listado de las instalaciones deportivas», con las alcaldías y los sectores público y privado (artículo 8, letra i). El 27 de diciembre lo buscamos en las secciones
del INDES en el portal de transparencia y no apareció. **Eso no prueba que no exista**: puede estar sin publicar o con otro nombre. Sería la mejor fuente para reemplazar buena parte de estos supuestos.

Aquí se miden dos condiciones mínimas para ejercer el derecho: que haya un espacio cerca y que alcance. Seguridad, costo, horarios y participación de mujeres no salen del mapa; los pregunta
el formulario. Un porcentaje bajo señala una limitación probable, no prueba una violación del derecho.

## Aportes de quienes practican
`/aportar` recoge lugar, deporte, instalación, personas en un día normal y días por semana. **Asistencias por semana** = personas × días. Se comparan con:
- los turnos posibles del espacio, cuando el aporte señala uno que ya está en el mapa;
- la población que vive dentro del radio, en todos los casos.

También pregunta, sin obligar, cómo es la instalación: cuántas canchas, piso, techo, luz y medida. **Lo que hace más exacto un registro:**
- **Ubicación.** El teléfono se escucha hasta 20 segundos y se toma la lectura con menor error, sin promediar: las lecturas seguidas arrastran el mismo error. La persona puede arrastrar la marca, y se guarda a cuántos metros
  quedó del teléfono y con qué precisión.
- **Repetidos.** Si hay un espacio dibujado a 60 m o menos, pregunta si es el mismo. Los 60 m son un supuesto.
- **Medida.** Con cinta, a ojo o contando pasos. Cada paso se toma como 0.75 m, **un supuesto**; se guarda cómo se midió para no mezclar una cinta con un cálculo a ojo.
- **Quién lo cuenta.** Si practica ahí, si ha estado o si se lo contaron.

Una asistencia no es una persona distinta. Quien responde lo hace por voluntad propia, así que los aportes **no son una muestra** y no se extrapolan. Un lugar
aportado que no está en el mapa todavía no cambia el modelo: primero se verifica y se incorpora a la capa.

**Qué ve cada quien.** El equipo revisa los aportes uno por uno. A una institución le llega el promedio de asistencias de cada lugar, y solo si lo describieron 3 personas o más; el 3 es **un supuesto**. Del resto se
dice cuántos aportes hay, no de dónde son. Varios aportes de una misma cuenta son una persona; sin cuenta, quien aporta en días distintos puede contarse más de una vez.

### Perfil deportivo de quien abre una cuenta
La cuenta es opcional y no pide nombre, correo ni teléfono. El perfil pregunta qué deportes practica la persona, **cuáles quisiera practicar y hoy no puede**, qué se lo impide, cuántos días a la
semana practica y, por rangos, edad, sexo y municipio. Todo es opcional. La segunda pregunta es la que interesa: el mapa dice qué hay, no qué falta según la gente.

Todavía **no entra en ninguna cifra**. Cuando entre, tendrá los límites de cualquier registro voluntario: contesta quien se entera, tiene teléfono y quiere, y solo mayores de 18, así que deja fuera a buena parte de
quienes practican. Sirve para saber qué preguntar en una encuesta con muestra, no para decir «tal porcentaje del país». Se publica solo sumado, nunca persona por persona; falta decidir el
mínimo de respuestas para publicar un grupo.

## Distancias y traslado
Por la red de calles de OpenStreetMap (`analisis/red.py`): 40,207 km de vías y 412,681 tramos. Se descartan 190 km de pedazos sueltos. `analisis/traslado.py` calcula, desde cada
celda habitada, el recorrido hasta el espacio más cercano; el servidor traza con la misma red el camino desde cualquier punto (`lib/red.ts`), sin enviar la ubicación a nadie.
En 90 puntos de prueba, el servidor y Python coinciden con diferencias de hasta 2 metros a pie y 0.06 minutos en carro.

| Supuesto | Valor |
|---|---|
| A pie | 4.5 km por hora, por toda vía que no sea autopista; incluye orillas de carretera, así que el camino puede no ser seguro |
| En carro | de 12 a 75 km por hora según el tipo de vía, **sin tráfico** |
| Entrada al espacio | desde cualquier calle a 30 m de su orilla; si no hay ninguna, el punto más cercano de la red. No se sabe dónde está el portón |

El supuesto de la entrada pesa poco: entre aceptar solo la esquina más cercana y aceptar calles a 100 m, la población sin espacio a 2 km va de 39.5 % a 38.0 %.

| Recorrido por calle | Promedio | Mediana | 1 de cada 10 recorre más de |
|---|---:|---:|---:|
| A pie, a cualquier espacio | 2.5 km | 1.3 km | 6.5 km |
| A pie, a fútbol | 2.7 km | 1.5 km | 6.7 km |
| A pie, a baloncesto | 7.4 km | 4.2 km | 18.8 km |
| En carro, a una sede municipal o mayor | 8.3 km · 15 min | 6.2 km · 11 min | 18.1 km · 31 min |
| En carro, a una sede nacional o departamental | 12.3 km · 20 min | 9.6 km · 15 min | 26.6 km · 42 min |
| En carro, a una instalación del INDES | 13.5 km · 21 min | 10.4 km · 17 min | 28.8 km · 46 min |

«Municipal o mayor» incluye las nacionales: a quien tiene cerca un estadio nacional no le falta una sede municipal. Se entra por la orilla del predio cuando está dibujado, y por su punto cuando no.

**Cuánto depende de la clasificación.** La distancia municipal resiste: si todos los estadios dudosos fueran municipales, bajaría de 8.3 a 7.6 km. La nacional **depende del criterio**: sin las 19 sedes que solo están
en la lista del INDES subiría de 12.3 a 15.9 km. Se dice siempre qué se está contando.

En línea recta el primer promedio de la tabla sería 1.6 km; a una sede municipal o mayor, 5.6 km, y a una nacional, 8.7. El camino por calle es 1.5 y 1.4 veces más largo. A pie, 6,317 personas viven donde no hay ruta mapeada: se muestran como sin ruta y no entran al promedio. El 59.5 % de los hogares que respondieron no tiene carro ni moto (censo); ese dato es del municipio completo.

Los minutos en bus de la página son un **escenario** con velocidad y espera que la persona mueve. Las 897 paradas mapeadas en OpenStreetMap son una referencia incompleta.

## Viajes al trabajo, en todo el país
`analisis/viajes.py` usa el censo: 790,944 personas trabajan en un distrito distinto al suyo. De ellas, 761,894 tienen un destino publicado; las demás van juntas en «otros»:
trayectos de menos de 10 personas o destinos que el censo no identifica con un distrito. El recorrido promedio es 22.9 km (mediana 15.6) y 29 minutos en carro sin tráfico.

Verlos solo por tamaño engaña: los 8 trayectos con más gente son todos del área metropolitana, y ninguno que toque Chalatenango o Morazán entra entre los 200 mayores. Por eso la
página muestra primero el **destino con más gente de cada distrito**, que da el mismo lugar a uno de 500 habitantes que a uno de 100,000:

| Destino | Distritos que lo tienen primero | Personas que llegan |
|---|---:|---:|
| San Salvador | 82 | 312,178 |
| San Miguel | 38 | 21,208 |
| Chalatenango | 21 | 3,222 |
| San Francisco Gotera | 15 | 3,368 |
| Santa Ana | 9 | 19,998 |

- El área metropolitana recibe el 64 % de los viajes; el 32 % ni sale de ella ni llega a ella.
- «Primero» no quiere decir mayoría: en la mitad de los distritos ese destino reúne el 34 % o menos de quienes salen. En 31, el segundo lugar queda a menos de 10 personas.
- Se mide de centro a centro de población. En 18 distritos el límite abierto no cuadra con el censo (contiene menos de la mitad o más del doble de su gente) y se usa la
  cabecera. En los demás, los dos puntos están a 1 km de distancia mediana.
- Los kilómetros son de la ruta más corta y los minutos de la más rápida. Meanguera del Golfo es una isla: sin ruta en carro.
- El censo dice dónde trabaja la gente, no en qué viaja ni cada cuánto.

## Tráfico y buses
`analisis/movilidad.py` usa dos fuentes oficiales. Lo que no cubren queda como «Sin dato».

**Hora pico en el área metropolitana.** La OPAMSS publica en su [geoportal](https://geovisor.opamss.org.sv/server/rest/services/Transporte_y_Movilidad/MapServer), con datos del
Ministerio de Obras Públicas y **sin indicar la fecha**, las calles que van a 20 km/h en hora pico (250 km) y cuántas rutas de bus pasan por cada eje principal (195 km).
Los trazos no indican licencia: no se copian al repositorio y la página los muestra desde el servidor de la OPAMSS.

| En carro y solo donde llega el mapa | Sin tráfico | Hora pico | A quién cubre |
|---|---:|---:|---|
| A la sede municipal o mayor más cercana, promedio | 5.7 min | 8.2 min | 61.3 % de la gente de los 14 distritos |
| Al trabajo en otro distrito metropolitano, promedio | 10.5 min | 19.1 min | 148,457 de 288,691 personas |

- Una calle de la red se toma como lenta si está a 20 m o menos de una línea del mapa y lleva su rumbo. La demora media hasta la sede es 2.5 min; con 10 m sería 2.1 y con 30 m, 2.6.
- Solo se calcula para quien vive a 1 km o menos de una calle del mapa. Nejapa, Apopa, San Martín y Tonacatepeque quedan fuera. Un municipio con menos de la cuarta parte de su
  gente cubierta no lleva cifra.
- Las demás calles conservan su velocidad sin tráfico, así que la demora real es probablemente mayor.
- Al menos el 43.2 % de la gente y 327 de 612 espacios deportivos están a 500 m o menos, caminando por calle, de un eje con buses. Es un mínimo: el mapa trae solo las calles principales.
  Se supone que el bus se puede tomar en cualquier punto del eje, porque no hay paradas publicadas.

**Rutas del área metropolitana.** Dos respuestas del VMT a solicitudes de información, transcritas en `datos/vmt/`:
- [septiembre de 2019](https://transparencia.gob.sv/descarga_archivo.php?id=MzU2NDA5&inst=356409): 217 rutas con su código, por dónde pasan y sus unidades, 3,967 en total;
- [marzo de 2026](https://transparencia.gob.sv/descarga_archivo.php?id=NjU3MzM2&inst=657336): 3,481 unidades en circulación, 12.3 % menos, y la frecuencia de 193 rutas urbanas. La mitad pasa cada 6 minutos o menos.

La frecuencia es la del registro, no una medición en la calle. 42 rutas de 2019 no salen en la lista de 2026, pero **eso no prueba que se cerraran**: la de 2026 trae solo las
principales rutas urbanas. Los totales pueden no cubrir exactamente la misma zona. El VMT cuenta 28 distritos al estimar usuarios; el análisis de tráfico usa los 14 de la OPAMSS.

**Buses por departamento.** Hay dos cuentas distintas y no se mezclan:
- *Inscritos*, según el padrón: 10,514 autobuses y microbuses en octubre de 2015 y 9,510 en abril de 2026, 9.5 % menos. Bajaron en 10 de 14 departamentos; San Salvador perdió 600.
  Dice dónde está inscrito el vehículo, no dónde trabaja.
- *Permisos de línea vigentes* en enero de 2026: 9,092 ([respuesta 04-2026](https://transparencia.gob.sv/descarga_archivo.php?id=NjU3MzMw&inst=657330)). Se acercan más al servicio:
  Cuscatlán tiene 226 unidades inscritas y 417 con permiso. No hay la misma cuenta por departamento para años anteriores.

**Sin dato todavía:** recorridos y paradas en mapa (en 2019 el VMT confirmó por escrito que no los tenía,
[resolución 207-2019](https://transparencia.gob.sv/descarga_archivo.php?id=MzUzMzA2&inst=353306)); velocidades y tiempos medidos (en marzo de 2026 las direcciones consultadas
respondieron que no los tienen; el GPS de las unidades está en instalación); unidades por ruta después de 2019; y frecuencias fuera del área metropolitana.

## Dónde rendiría más una cancha
Cobertura máxima paso a paso: se elige el punto que daría un espacio, dentro del radio y por calle, a más personas que hoy no lo tienen; se apartan y se repite. A 2 km y para
cualquier deporte, 15 zonas alcanzarían a 138,820 personas. No garantiza la mejor combinación posible, no considera terreno, dueño ni costo, y no dice si la cancha alcanzaría para
todos. Cada zona avisa si hay espacios privados cerca, porque abrirlos puede ser más rápido que construir.

**Qué tan firme es cada zona.** Se vuelve a calcular de 9 formas: tres radios (1, 2 y 3 km) y tres grupos de gente (toda la población, jóvenes de 15 a 24 años y personas de hogares sin
carro ni moto). La página dice en cuántas sale una zona a 2 km o menos de la propuesta. No se hizo un índice que sume criterios con pesos: los pesos serían inventados. La página
también pide confirmar la población si una zona tiene más del triple de personas por edificio que el promedio del país. Hoy pasa en dos lugares, con radios de 1 y 3 km: uno en
Chalatenango Sur, donde la estimación no es confiable, y otro en San Salvador Centro, donde puede ser densidad real.

**Cercanía no es práctica.** En Alemania, tener un gimnasio cerca se asoció con más deporte bajo techo solo en chicas adolescentes de zonas rurales; no en varones, ni en chicas de ciudad, ni con canchas de tenis o
piscinas [6]. En Róterdam y sus alrededores, tener instalaciones o parques cerca no se asoció con la práctica de los adolescentes, y la cohesión del vecindario sí [7]. Los dos estudios son de un solo momento: muestran
asociación, no causa. No encontramos uno de El Salvador. **La distancia mide oportunidad, no práctica.**

## Hasta dónde se llega a pie
Desde cualquier punto, el servidor recorre las calles y dibuja las que se alcanzan en 15, 30 y 45 minutos, con cuánta gente vive ahí y cuántos espacios hay (`lib/red.ts`). No usa círculos ni
envolventes, que saltan ríos y barrancos. Misma velocidad que el resto: 4.5 km por hora, sin contar cuestas. En 6 puntos de prueba, un cálculo aparte en Python dio los mismos espacios y una
cantidad de personas con diferencias de hasta 3 %, porque el servidor junta por cruce a quienes viven cerca.

## Qué tan firme es la falta (`analisis/patrones.py`)
**¿Cuánto le falta al mapa?** Se compara con Overture Places, que según su documentación no toma datos de OpenStreetMap. De 168 canchas, estadios y polideportivos con nombre de instalación, el
66.1 % tiene un espacio dibujado a 150 m o menos (intervalo de 95 %: 58.6 a 72.8; por casualidad sería 9.8 %). En Ahuachapán son 2 de 14, claramente menos que en el resto; ahí la falta puede ser del
mapa. En los demás no se ve diferencia, pero hay pocos casos: de 0 a 44 por departamento.
- Los 57 que no coinciden son **lugares por verificar**. Pueden estar cerrados, mal ubicados o no ser canchas. No cuentan en ninguna cifra; si todos existieran, el 38.8 % a 2 km bajaría a 37.7 %.
- Si al mapa le faltara un tercio de los sitios en todo el país y estuvieran donde vive más gente, el 38.8 % bajaría a cerca de 30 %. **Es un supuesto**, no una medición.
- Se probó antes si la proporción de edificios dibujados a mano servía para saber dónde falta mapear. No sirve: no predice si las canchas están dibujadas.

**¿Es un patrón o es azar?** Los mismos sitios se reparten 1,998 veces al azar, en proporción a la gente, y se mide lo mismo. Se corrige por hacer muchas comparaciones a la vez (Benjamini-Hochberg, 5 %).
- **En el país, pesa más cuántas canchas hay que dónde están.** Al azar quedaría sin espacio a 2 km entre 32.1 % y 38.7 % de la gente; hoy es el 38.8 %. El rango es amplio porque depende de si las canchas a
  50, 100 o 250 m se cuentan como un solo sitio. Con 100 m la diferencia parecía clara; con 250 m desaparece. Por eso solo se señala lo que sale igual en los tres casos. La página toma como igual una diferencia nacional menor de 1 punto.
- **Por municipio sí hay diferencias.** A 2 km falta más de lo esperable en 4 (Ahuachapán Centro, Santa Ana Centro, San Salvador Centro y Cuscatlán Norte) y menos en 7 (los tres de Sonsonate con centro, este y
  oeste, Chalatenango Sur, San Miguel Norte y los dos de Morazán). Chalatenango Sur está en el borde: con la regla de conteo anterior no salía. «Más de lo esperable» no es «peor»: en San Salvador Centro falta al 8.8 % y al azar sería 1.6 %.
- Se probó por bloques de 5 km y ninguno se distinguió: son 867 comparaciones con muy pocos sitios en cada una.
- No se usa el índice de Moran sobre las distancias: dos vecinos comparten la cancha más cercana, así que siempre saldría agrupado.

## Concentración por deporte
¿La oferta de cada deporte está donde vive la gente? Se suman los jugadores que caben a la vez en lo mapeado. La Libertad y San Salvador, con el 39.3 % de la población, reúnen el 63.0 % de la capacidad de baloncesto y
el 29.9 % de la de fútbol y futsal.

- 163 espacios no dicen de qué deporte son. Si todos los de afuera fueran de baloncesto, los dos departamentos todavía tendrían el 52.0 %; y si todos los de adentro fueran de fútbol, tendrían el 32.5 %. La conclusión no cambia.
- Queda una duda que no podemos resolver: que en las ciudades se dibujen más las canchas de baloncesto, por ejemplo las de escuelas. Con lo que hay no se puede saber.
- El otro deporte con más espacios registrados es tenis, con 78. Con tan pocos no se comparan departamentos.

## Límites que hay que decir siempre
- **OSM está incompleto**: «sin cancha en el mapa» no es «sin cancha». En Ahuachapán falta claramente más que en el resto; que lo rural esté menos mapeado es posible, pero nuestros datos no alcanzan para afirmarlo.
- La población de cada municipio es la del censo; dónde vive dentro del municipio es una estimación, con un error mediano cercano al 10 % por distrito.
- Las cifras públicas por departamento siguen en línea recta. Son un piso: el camino real es igual o más largo.
- Las calles y veredas sin mapear alargan el recorrido calculado, sobre todo en lo rural.
- **Los límites distritales abiertos no son confiables.** Entre los 231 distritos comparables, las dos fuentes
  coinciden en 0.53 de mediana (intersección sobre unión; 1 sería idéntico) y en 109 no llegan a 0.5 (`analisis/contraste_limites.py`). Presión y distancia se calculan por celda; se presentan por municipio y departamento, con límites provisionales, y no por distrito.
- «Estadio» es lo que alguien etiquetó o nombró así en OpenStreetMap. No dice aforo ni graderías.
- El nivel municipal sale sobre todo del nombre: una sede que nadie nombró en el mapa aparece como comunitaria, y eso alarga la distancia.
- La lista del INDES es de 2019: puede haber cierres, aperturas o cambios de nombre.
- Tener un polígono no dice si la cancha está abierta, en buen estado o es gratuita.
- Las tasas por habitante del inventario solo se publican cuando un departamento está completo.

## Referencias
| | Fuente | Qué leímos |
|---|---|---|
| 1 | Tao, Cheng y Liu (2020). Hierarchical two-step floating catchment area (2SFCA) method. *International Journal for Equity in Health*. [10.1186/s12939-020-01280-7](https://doi.org/10.1186/s12939-020-01280-7) | Completo |
| 2 | Wang (2018). Inverted two-step floating catchment area method for measuring facility crowdedness. *The Professional Geographer*. [10.1080/00330124.2017.1365308](https://doi.org/10.1080/00330124.2017.1365308) | Solo el resumen: es de pago |
| 3 | Wang (2021). From 2SFCA to i2SFCA: integration, derivation and validation. *International Journal of Geographical Information Science*. [10.1080/13658816.2020.1811868](https://doi.org/10.1080/13658816.2020.1811868) | Completo. Trae la fórmula de [2], y es la misma que usamos |
| 4 | Chen y Jia (2019). A comparative analysis of accessibility measures by the two-step floating catchment area (2SFCA) method. *International Journal of Geographical Information Science*. [10.1080/13658816.2019.1591415](https://doi.org/10.1080/13658816.2019.1591415) | Resumen y extractos. Compara 24 modelos con tiendas de alimentos en Arkansas |
| 5 | McGrail (2012). Spatial accessibility of primary health care utilising the two step floating catchment area method. *International Journal of Health Geographics*. [10.1186/1476-072X-11-50](https://doi.org/10.1186/1476-072X-11-50) | Completo |
| 6 | Reimers y otros (2014). Proximity to sports facilities and sports participation for adolescents in Germany. *PLOS ONE*. [10.1371/journal.pone.0093059](https://doi.org/10.1371/journal.pone.0093059) | Completo |
| 7 | Prins y otros (2012). Are neighbourhood social capital and availability of sports facilities related to sports participation among Dutch adolescents? *International Journal of Behavioral Nutrition and Physical Activity*. [10.1186/1479-5868-9-90](https://doi.org/10.1186/1479-5868-9-90) | Completo |
| 8 | Ley General de los Deportes de El Salvador, Decreto 491, Diario Oficial 32, tomo 426, 17 de febrero de 2020. [Texto](https://transparencia.gob.sv/descarga_archivo.php?id=NTMwNjY4) | Los artículos citados. Las [reformas de 2025](https://transparencia.gob.sv/descarga_archivo.php?id=NjE5NzMw) (Decreto 244) no los cambian. Deroga la ley de 2007 |
| 9 | UNESCO (2015). [Carta Internacional de la Educación Física, la Actividad Física y el Deporte](https://webarchive.unesco.org/web/20160808125225/http://unesdoc.unesco.org/images/0023/002354/235409s.pdf) | Solo lo que muestra el buscador del artículo 1 |
| 10 | Langford, Higgs y Radcliffe (2017). The application of network-based GIS tools to investigate spatial variations in the provision of sporting facilities. *Annals of Leisure Research*. [10.1080/11745398.2016.1272059](https://doi.org/10.1080/11745398.2016.1272059) | Solo el resumen |
| 11 | Xiao y otros (2022). Spatial accessibility to sports facilities in Dongguan, China: a multi-preference Gaussian two-step floating catchment area method. *Applied Spatial Analysis and Policy*. [10.1007/s12061-022-09436-4](https://doi.org/10.1007/s12061-022-09436-4) | Solo el resumen |

Los artículos se consultaron en PubMed Central, OpenAlex y SciSpace. Los textos de [1], [3] y [5] son de hospitales y atención médica: sus parámetros no se copian, solo la forma de calcular.
