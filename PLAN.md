# ONID · Plan de trabajo al 2 de enero de 2027

Inventario y análisis territorial de infraestructura deportiva. País piloto: El Salvador.
**Este archivo manda.** Cada sesión empieza leyéndolo y termina actualizando la bitácora.
El método está en [`METODOLOGIA.md`](./METODOLOGIA.md).

## Qué debe poder hacer
1. **Recibir** aportes de personas que practican deporte: dónde está la cancha, cómo está, para qué se usa.
2. **Procesar** esos aportes: el equipo revisa, mide en campo con QGIS/QField y valida.
3. **Analizar**: distancias, presión de población, capacidad y vacíos por deporte y por territorio.
4. **Entregar** mapas y datos (GeoJSON, KML, CSV) a instituciones con suscripción aprobada.
5. **Cambiar de país** sin reescribir el sistema.

## Quién entra y qué ve
| Perfil | Entra | Hace | No puede |
|---|---|---|---|
| Público | sin cuenta | ve el mapa, las distancias y las descargas hechas con datos abiertos; cuenta dónde practica y cuánta gente llega | ver el inventario levantado ni los aportes |
| Colaborador (practica deporte) | registro propio | aporta y sigue sus aportes | ver el inventario ni aportes ajenos |
| Institución | solicita, el equipo aprueba | consulta su territorio y, si su plan lo incluye, descarga | ver datos personales, editar |
| Analista | lo nombra un admin | procesa, mide, valida | borrar, administrar cuentas |
| Admin | — | cuentas, organizaciones, suscripciones | — |

## Calendario
| Día | Entregable | Se da por hecho cuando |
|---|---|---|
| 22 dic ✅ | Base PostGIS, permisos, exportación, QGIS/QField, extracción de datos abiertos | pruebas locales en verde |
| 22 dic ✅ | Web nueva en la raíz: mapa, comparación de lugares, medición, descargas, departamentos y método | probada en navegador a 390 px y escritorio |
| 23 dic ✅ | Territorio genérico multi-país; población por distrito con los 8 homónimos corregidos y calibrada al censo; límites provisionales | 262 de 262 con población; cada límite marcado como provisional |
| 24 dic ✅ | Capa de oferta: espacios clasificados por nivel, sin contar dos veces los dibujados uno dentro de otro; reclasificar los 43 «Estadio» marcados como cancha o pista; universidades; señal de cobertura | cada espacio con nivel o marcado «sin clasificar» |
| 25 dic | Red vial y distancias reales a cada nivel, por lugar poblado | contraste red contra línea recta en una muestra |
| 23 dic ✅ | Adelantado: presión de población a nivel comunitario, formulario permanente de aportes, acceso con contraseña y vista institucional simulada | probado de punta a punta en local; tabla creada en producción |
| 23 dic ✅ | Adelantado: solicitud de acceso de instituciones, con lista para aprobar, rechazar o borrar | una solicitud se envía, se aprueba y se borra de punta a punta |
| 26 dic | Presión en los niveles municipal y nacional, sobre la red vial | sensibilidad calculada; se reporta qué conclusión resiste |
| 27 dic | Nota metodológica con resultados, límites y referencias; resultados del modelo en la página | toda cifra se reproduce con un comando |
| 28 dic | Cuenta del colaborador, para quien quiera seguir sus aportes: registro, perfil deportivo, consentimiento | aporte de punta a punta en navegador |
| 29 dic | Flujo institucional 1: aprobar una solicitud crea la cuenta de la institución | una solicitud aprobada termina en una cuenta que puede entrar |
| 30 dic | Flujo institucional 2: la vista simulada pasa a cuentas reales, limitada a su territorio | una institución de prueba ve solo lo suyo |
| 31 dic | Seguridad: revisión de permisos, cabeceras, límites de uso, dependencias, respaldo | lista de ataques probados y su resultado; permisos heredados de la base en producción revisados |
| 1 ene | Integración y prueba completa; segundo país de demostración | mismo comando, otro país |
| 2 ene | Cierre: informe, guía de puesta en producción, decisiones para publicar | — |

Si un día se atrasa, se recorta alcance del siguiente y se anota; no se salta la verificación.

## Reglas de trabajo
- Rama `claude/beautiful-lamport-2sd8ka`. No fusionar a `main` ni abrir PR sin que se pida.
- **No tocar producción** sin autorización para esa acción: ni Supabase, ni Vercel, ni crear cuentas o gastos. Todo se prueba en local.
- El repositorio es **público**: aquí no van precios, estrategia comercial, datos personales ni claves.
- Nada inventado: los supuestos se rotulan como supuestos y los datos de prueba llevan «FICTICIO» o «PRUEBA».
- Los datos descargados no se versionan; se regeneran con `analisis/obtener_datos.py`. La excepción es `public/datos/`, que la página necesita y que
  se genera con `analisis/publicar_capas.py`. Ahí solo va lo derivado de datos abiertos, nunca el inventario propio.
  Lo mismo vale para `datos/analisis/`, que genera `analisis/presion.py` y solo entrega el servidor a quien tiene sesión.

## Seguridad: qué se promete y qué no
Ningún sitio puede garantizar que jamás será vulnerado. Lo que sí se puede es que un fallo en la web no abra los datos:
- Los permisos viven en la base (RLS), no en la página. Las reglas principales tienen prueba; se comprobó aflojando cuatro
  (suscripción vencida, registro sin validar, territorio ajeno y subirse de rol). Falta hacerlo con todas: 31 de diciembre.
- Sin SQL armado con texto del usuario; las capas exportables son una lista cerrada.
- Nadie se sube de rol solo; toda cuenta nace como colaborador.
- Datos de contacto en tabla aparte, fuera de toda capa y descarga.
- Descargas registradas: quién, qué y cuándo.
- Pendiente: segundo factor para equipo, límite de peticiones persistente, respaldo automático, alertas.

## Datos y licencias
| Fuente | Uso | Condición |
|---|---|---|
| Overture `base` y `divisions` (derivan de OpenStreetMap) | canchas, límites, lugares | ODbL: atribuir y compartir igual una base derivada que se publique. **No se mezcla** con el inventario propio |
| Overture `places` | señal de cobertura y canchas por verificar | cada registro trae su origen y su licencia. Los 140 usados son de Meta, CDLA-Permissive-2.0: se indica la fuente y la licencia |
| HRSL (Meta/CIESIN) | población en cuadrícula | CC BY según HDX: atribuir |
| HDX `cod-ps-slv` (UNFPA y DIGESTYC) | población 2024 por distrito, sexo y edad | CC BY-IGO: atribuir. Trae 8 distritos homónimos mal ubicados; `analisis/territorio.py` los corrige |
| HDX `cod-ab-slv` | **solo contraste interno** | HDX lo publica como CC BY-IGO, pero viene de GADM, que prohíbe uso comercial y redistribución sin permiso. No entra al producto |
| Google Maps | ninguno | sus términos restringen guardar y reutilizar su contenido |

## Decisiones pendientes del responsable
Los cambios manuales (repositorio, licencia, CNR, planes de pago) los hace el responsable; las sesiones no los tocan.

1. ¿Hacer privado el repositorio? Hoy es público y sin licencia: cualquiera lo lee, aunque sin licencia nadie recibe permiso de reutilizarlo.
2. Licencia del código, una vez decidido lo anterior.
3. ✅ 22 dic: Supabase reactivado y `academias` respaldada. Falta decidir cuándo se aplica el esquema nuevo.
4. Edad mínima para colaborar y texto de consentimiento. Revisar con alguien de derecho el aviso de `/solicitar`: guarda nombre y correo. Definir cuánto tiempo se conservan.
5. ✅ 23 dic: acceso a `/analisis`, `/revision` y `/solicitudes` activo con la variable `ADMIN_ADMIN` de Vercel. Cada cambio de contraseña pide volver a desplegar.
6. **Pedir al CNR los límites oficiales de los 262 distritos.** Es lo que más limita el análisis: las dos fuentes abiertas no coinciden entre sí.
   Al cargarlos con `oficial = true` reemplazan a los provisionales y pasan a impedir que se valide una ficha en el distrito equivocado.
7. **Conseguir la tabla del censo 2024 por distrito** (BCR/ONEC). Hoy esa población es estimada y falla en los distritos pequeños. Sirve el Excel o PDF oficial, o permitir en la red de
   las sesiones `es.wikipedia.org` y `diario.elmundo.sv`, donde el buscador indica que aparece. Con el informe oficial se confirmaría también la diferencia de 107,055 personas.

8. **Revisar la lista de sedes de nivel 3** en `analisis/paises/sv_sedes.csv` y conseguir el inventario de escenarios del INDES. Hoy sale de notas de prensa y es parcial.
   Para seguir buscando harían falta en la red de las sesiones `web.indes.gob.sv`, `sgas.indes.gob.sv` y `www.bcie.org`.
9. Juicio por confirmar: Chapeltique y los estadios de cabecera departamental quedaron en nivel 3 por estar en Prodeporte II o recibir primera división. Si para usted el nivel 3 es solo
   alto rendimiento nacional, se cambian en esa misma lista.

## Bitácora
- **22 dic.** Esquema, permisos y exportación probados (4 fallos provocados, 4 detectados). Flujo QField → base → validación probado con QGIS 3.34.
  Extraídos 2,264 espacios deportivos (2,252 polígonos y 12 líneas), 4,963 lugares poblados y población a 30 m. Los límites de Overture coinciden por nombre con 240 de 262 distritos;
  los otros 22 tienen otra escritura, vienen sin nombre o aparecen en otro departamento, y hay que emparejarlos a mano. La cuadrícula suma 6.49 millones contra 6.03 del censo: hay que calibrarla.
  QGIS se usa dentro del contenedor; no hay acceso a equipos de escritorio desde las sesiones en la nube.
- **22 dic (tarde).** HDX aporta población 2024 de los 262 distritos por sexo y edad. Contraste de límites (`analisis/contraste_limites.py`): Overture y
  HDX/GADM difieren mucho y ninguno es confiable a escala de distrito. El análisis se hará sobre la cuadrícula y los lugares poblados, que no dependen de
  límites; el distrito queda solo para presentar resultados, marcado como provisional.
- **22 dic (noche).** Supabase reactivado, sin cambiar nada más: no se aplicaron migraciones. `academias` tenía 1 registro; el respaldo se entregó al
  responsable fuera del repositorio y se probó restaurándolo en local. La ubicación de ese registro no cae en el distrito que declara: revisarla antes de
  migrarlo. En el plan gratuito el proyecto se vuelve a pausar si pasa cerca de una semana sin uso. Se corrigieron afirmaciones inexactas de la documentación.
- **22 dic (noche), con autorización del responsable.** Único cambio en producción: `005_allowed_users_solo_propio` (hoy en `supabase/heredado/`).
  Cada cuenta ve solo su propio correo en la lista de autorizados. Ensayado en local y verificado en Supabase con una cuenta autorizada y una ajena simuladas.
  Pendiente: recuperar en el repo la migración `004_reply_columns` y corregir la 003, que usa una sintaxis que PostgreSQL no acepta y no coincide con lo aplicado.
- **22 dic (cierre).** A pedido del responsable se retiró el sitio de la Asociación Deportes Sin Fronteras y ONID pasó a la raíz (recuperable en `dd734c9`).
  Con eso ya no aplican los pendientes de las migraciones 003 y 004 de ese sitio; sus tablas en Supabase siguen ahí, sin tocar.
  Página nueva sobre datos abiertos, sin cuentas ni base de datos. Se retiró el formulario anterior: guardaba una ubicación fija si la persona no marcaba ninguna.
  Dependencias actualizadas: de 19 avisos a 0. Pruebas de base y QField repetidas tras la mudanza, en verde.
  Hallazgo: 94 de 2,161 polígonos (4.3 %) están dibujados dentro de otro, como la cancha dentro del estadio; eso infla los metros cuadrados un 5.1 %. Se corrige el 24.
- **22 dic (publicación), con autorización del responsable.** ONID publicada en https://infraestructura-deportiva-nacional.vercel.app: `main` avanzó de `c4e6042` a `7d4102a`,
  sin reescribir historia. Prueba de navegador completa contra el sitio en vivo, en verde; las rutas del sitio anterior (`/admin`, `/api/contact`) responden 404.
  La autorización fue para esta publicación: lo que se trabaje después queda en la rama hasta que se autorice de nuevo.
  Para volver atrás: en Vercel, promover el despliegue anterior de producción, o revertir en `main`.
- **23 dic.** A pedido del responsable se adelantó la presión de población, el formulario y la vista institucional.
  `analisis/presion.py` calcula cuántas personas dependen de cada espacio y para cuántas alcanza, por deporte y con tres radios. A 2 km, el 28.1 % de la población no tiene
  ningún espacio mapeado; a 1 km es 45.7 % y a 3 km, 17.5 %: la cifra no se publica sin sus tres radios.
  `/aportar` recibe aportes sin cuenta y sin datos personales; `/revision` los acepta o rechaza; `/analisis` muestra lo que vería una institución suscrita, por departamento.
  La migración 0005 no depende de las anteriores. Probado en local contra PostgreSQL y PostgREST: permisos, topes, aportes simultáneos, sesión alterada y recorrido en navegador.
  La contraseña única sirve para mostrar la experiencia. Las capas de análisis salen de datos abiertos y están en este repositorio; mientras sea público, no son exclusivas.
  Pendiente: la suma departamental del censo (5,922,921) no coincide con el total nacional (6,029,976) y no se encontró por qué.
- **23 dic (publicación), con autorización del responsable.** Aplicada en Supabase la migración `0005_aportes_publicos`, sola; las tablas anteriores no se tocaron.
  Ensayo en la base real, deshecho al terminar: sin cuenta y con cuenta no se lee ni se escribe, el servidor guarda siempre como «recibido» y no puede borrar.
  La rama se publicó en la dirección principal. La autorización fue para esta publicación. Comprobado en vivo: páginas en 200, análisis y revisión cerrados sin sesión,
  formulario conectado a la base (rechaza un aporte inválido; no se envió ninguno válido para no meter datos falsos). El acceso con contraseña todavía no está habilitado.
- **23 dic (solicitudes), con autorización del responsable.** `/solicitar` recibe solicitudes de instituciones y `/solicitudes` las muestra al equipo. Aplicada en Supabase la
  migración `0006_solicitudes_acceso`, sola. Guarda nombre y correo: exige aceptar el aviso, no se lee sin sesión y se puede borrar. Aprobar todavía no crea cuenta ni avisa por
  correo; el responsable escribe a la persona. Las pantallas de aportes y solicitudes comparten `lib/bandeja.ts` y `components/Bandeja.tsx`.
- **23 dic (acceso), con autorización del responsable.** Publicado `607ad58`: la página lee la contraseña de `ADMIN_ADMIN`. Comprobado en vivo que rechaza una equivocada;
  la entrada con la correcta la prueba el responsable, que es quien la conoce.
- **23 dic (territorio).** Entregable del día cerrado, solo en la rama; en producción no se tocó nada.
  El esquema `0001` a `0004` ya no está atado a El Salvador: `paises`, `territorios` y `limites` reemplazan a departamentos, municipios y distritos. Se probó con un país FICTICIO de dos niveles.
  Una suscripción puede cubrir un país, un departamento, un municipio o un distrito, y siempre se escribe qué cubre: antes, dejarlo vacío daba todo el país.
  Corregido: los indicadores mostraban ceros en los territorios que la suscripción no cubre, y parecía que no tenían canchas. Ahora no aparecen.
  Población en 262 de 262 distritos, marcada «estimada»; los 14 departamentos son dato del censo. Límites en 261 de 262, todos provisionales: Sonzacate no está en la fuente.
  El mapa público también quedó ajustado al censo: pasó de 6,502,585 a 5,922,921 habitantes. Los porcentajes por departamento no cambian; el nacional pasa de 27.7 % a 27.8 %.
  Verificado: pruebas de la base en verde y 9 reglas aflojadas a propósito, 9 detectadas; ida y vuelta con QGIS; proyecto de escritorio; `presion.py` da los mismos resultados;
  página en navegador a 390 px y escritorio.
- **24 dic (oferta y cobertura).** Entregable del día cerrado, solo en la rama; en producción no se tocó nada.
  `analisis/oferta.py` marca qué cuenta y de qué nivel es cada espacio, con la regla usada a la vista: 33 nacionales o departamentales, 74 municipales, 1,956 comunitarios y 52 sin clasificar.
  Los espacios contados pasan de 2,173 a 2,115 y los metros cuadrados bajan 9.3 %. Los porcentajes de población sin espacio a 1, 2 y 3 km no cambian.
  La distancia mediana a un estadio, 8.0 km, estaba inflada por estadios mal etiquetados: a una sede municipal o mayor son 4.9 km.
  Cobertura: el 65 % de 140 canchas que menciona otra fuente está dibujado. La página decía que lo rural suele estar menos mapeado; esta muestra no lo confirma y se corrigió el texto.
  La página tiene filtro por nivel, ficha con el motivo y la fuente, canchas por verificar y las cifras de nivel y cobertura. Las descargas incluyen nivel, sede y entorno.
  Se corrigió antes de publicar: el Estadio Simeón Magaña figuraba como sede actual de primera división y la fuente dice que ya no.
  Verificado: casos a mano de la clasificación, pruebas de la base, ida y vuelta con QGIS, tipos, lint, construcción, dependencias y navegador a 390 px y escritorio.
