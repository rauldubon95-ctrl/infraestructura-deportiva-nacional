# ONID · Informe de cierre

Del 22 de diciembre de 2026 al 2 de enero de 2027. El detalle de cada día está en la bitácora de [`PLAN.md`](./PLAN.md).

**En una frase:** el sitio está publicado y el análisis de El Salvador está hecho y se puede repetir; las cuentas de instituciones están terminadas y probadas, pero todavía no en producción; y nadie de fuera lo ha usado aún.

## Qué se pidió y en qué quedó
| Objetivo | Estado | Falta |
|---|---|---|
| **Recibir** aportes de quienes practican deporte | publicado, con cuenta opcional sin nombre ni correo | que lleguen: no se ha difundido |
| **Procesar**: revisar, medir en campo, validar | la revisión está publicada. La medición con QGIS y QField funciona en local | una salida de campo real; la base del inventario no está en producción |
| **Analizar** distancias, presión, capacidad y vacíos por deporte | publicado. Las cifras se repiten con un comando | límites oficiales e inventario actual del INDES |
| **Entregar** a instituciones | terminado y probado: cada una ve solo su territorio | ponerlo en producción (decisiones 1 a 3) |
| **Cambiar de país** | el cálculo y la base, demostrado con Honduras | la página solo muestra El Salvador |

También quedó hecho: 64 sedes de educación superior (54 ubicadas) y sus instalaciones, deportes e historia según el INDES, buses y tráfico donde hay dato oficial, viajes al trabajo, y el trazado de rutas desde cualquier punto.

## Qué dice el análisis
Con sus condiciones, en [`METODOLOGIA.md`](./METODOLOGIA.md):
- El **38.8 %** de la gente, unos 2,296,000 habitantes, no tiene ningún espacio deportivo **mapeado** a 2 km por calle. Con 1 km es 57.6 % y con 3 km, 28.3 %.
- **Son dos carencias distintas.** En Cabañas, Chalatenango, La Unión, San Miguel y San Vicente falta cercanía. En La Libertad y San Salvador hay cercanía, pero mucha gente por cada sede municipal. En Ahuachapán y Santa Ana, las dos cosas.
- El baloncesto está concentrado: La Libertad y San Salvador tienen el 63.0 % de la capacidad y el 39.3 % de la gente.
- Quince canchas en los mejores puntos alcanzarían al 6.0 % de quienes hoy no tienen ninguna cerca. Construir unas pocas no cierra la brecha.

**Lo que no se puede afirmar:**
- que donde no hay cancha en el mapa no exista. En Ahuachapán el mapa está claramente más incompleto;
- en qué estado está cada lugar, si abre al público o cuánta gente practica;
- qué departamento está mejor en sedes nacionales: ninguna comparación resistió;
- nada por cantón ni con certeza por distrito: no hay límites abiertos confiables.

## Qué se probó
| Qué | Resultado |
|---|---|
| Reglas de la base, quitadas una por una | 455 de 455 detectadas |
| Ataques contra la página | 502 de 502 rechazados |
| Cálculos repetidos con los mismos datos descargados | iguales, byte por byte |
| Publicar y volver atrás | ensayado completo en una copia local |
| Ida y vuelta con QGIS | correcta, con datos ficticios |
| Navegador a 390 px y en escritorio | en verde |

**No se probó:** con usuarios reales, con teléfonos físicos de varias marcas, con muchas personas a la vez ni por alguien externo al proyecto.

## Decisiones para publicar
En orden. Entre paréntesis, su número en [`PLAN.md`](./PLAN.md), donde está el detalle. Las recomendaciones son nuestra opinión.

### Para publicar esta versión
| | Decisión | Recomendación |
|---|---|---|
| 1 | Crear en Supabase las tablas de cuentas de instituciones y de intentos (17 y 20) | sí, las dos |
| 2 | Qué hacer con las tablas del sitio anterior (21) | aplicar el cambio ya entregado al responsable, si ningún otro sitio las usa |
| 3 | Publicar esta versión en la dirección principal (17) | sí, aunque se dejen 1 y 2 para después: trae correcciones de seguridad |

### Antes de invitar a la primera institución
| | Decisión | Recomendación |
|---|---|---|
| 4 | Revisión legal de los avisos de datos personales (4) | es la que más pesa: `/solicitar` ya está publicada y guarda el nombre y el correo de quien la llene |
| 5 | Qué ven las instituciones de los aportes: promedios con 3 personas o más (19) | confirmarlo; 5 protege más y deja menos lugares a la vista |
| 6 | Enlace de 7 días y vencimiento escrito a mano (18) | dejarlo así |
| 7 | Quién respalda y cada cuánto (22) | cada mes, y antes de cada cambio en la base |
| 8 | Dominio propio y correo (16) | puede esperar: el enlace a mano funciona |

### Antes de ofrecerlo como servicio
| | Decisión | Recomendación |
|---|---|---|
| 9 | Repositorio privado (1) | sí: los resultados del análisis se pueden leer aquí sin cuenta. Lo ya publicado pudo copiarse. **Cuidado:** según [Vercel](https://vercel.com/docs/git), en el plan gratuito un repositorio privado solo se publica si quien firma el cambio es el dueño de la cuenta, y casi todos los cambios los firma la sesión de trabajo. Cambiar antes de plan, o probarlo con una vista previa |
| 10 | Licencia del código (2) | después de la 9 |
| 11 | Revisar que los planes contratados y las licencias de los datos permitan el uso previsto (8) | hacerlo antes de firmar nada. OpenStreetMap obliga a atribuir y a compartir igual las bases que deriven de él; los archivos del censo no indican licencia y hay que confirmarla con el BCR |
| 12 | Auditoría de seguridad externa | antes de cargar el inventario propio o de abrir muchas cuentas |

### Para mejorar los datos
Lo que más cambiaría los resultados, en orden: límites oficiales del CNR (6), inventario actual del INDES y qué cuenta como sede nacional (12 y 10), los 57 lugares por verificar (9), universidades (14), rutas y velocidades de buses (7). Fotos en los aportes (13), solo junto con la revisión legal.

Cómo publicar, paso a paso: [`PRODUCCION.md`](./PRODUCCION.md).
