# CLAUDE.md · ONID

Inventario y análisis territorial de infraestructura deportiva. País piloto: El Salvador.
Aplicación única del repositorio desde el 22 de diciembre de 2026.

**Para retomar:** leer [`PLAN.md`](./PLAN.md) (alcance, calendario, reglas y bitácora), [`METODOLOGIA.md`](./METODOLOGIA.md) y [`SEGURIDAD.md`](./SEGURIDAD.md). En qué quedó cada cosa y qué falta decidir: [`CIERRE.md`](./CIERRE.md). Cómo publicar y volver atrás: [`PRODUCCION.md`](./PRODUCCION.md).
El plan manda; al terminar cada sesión se actualiza su bitácora.

## Reglas que no se negocian
- El repositorio es **público**: aquí no van precios, estrategia comercial, datos personales ni claves.
- No fusionar a `main` sin permiso: eso publica en la dirección principal.
- No tocar Supabase en producción sin autorización expresa para esa acción.
- Nada inventado. Un supuesto se rotula como supuesto; un dato que falta se muestra como «Sin dato», nunca como cero.
- `service_role` solo en servidor. Los permisos viven en la base (RLS), no en la página.

## Cómo está armado
| Carpeta | Qué hay |
|---|---|
| `app/`, `components/`, `lib/` | página web: Next.js, TypeScript estricto, Tailwind v4, Leaflet directo (sin `react-leaflet`) |
| `public/datos/sv/` | capas públicas que lee la página. **Se generan** con `analisis/publicar_capas.py`; no se editan a mano |
| `analisis/` | descarga de datos abiertos y cálculos (Python). `todo.py` los repite en orden, con `--pais` para otro país; lo común está en `comun.py` |
| `analisis/paises/` | un archivo por país: niveles del territorio, censo, equivalencias de nombres (`limites.alias`) e insumos propios. Nada de un país se escribe en los programas; cómo agregar otro está en su `LEAME.md`. `hn.json` es una demostración: no se publica. `territorio.py` genera de ahí la migración `0004`; no editarla a mano. `<pais>_sedes.csv` lista las sedes con su fuente y manda sobre las reglas de `nivel.py` |
| `datos/analisis/sv/` | resultado de `presion.py`, `presion_sedes.py`, `patrones.py`, `traslado.py`, `viajes.py`, `movilidad.py` y `red.py`. Lo entrega `app/api/analisis` solo con sesión; no moverlo a `public/`. `red.bin.br` es el grafo que lee `lib/red.ts` |
| `datos/censo/` | Censo 2024 en conteos por distrito, hechos con `analisis/censo.py`. Las bases originales traen un registro por persona: nunca al repositorio |
| `datos/indes/` | instalaciones de la lista del INDES de 2019, transcritas a mano; las coordenadas se buscaron en mapas abiertos. `deportes.csv` e `historia.csv`, de sus memorias y de prensa, los lee `deportes.py`. Dudas en su `LEAME.md` |
| `datos/universidades/` | sedes de educación superior (matrícula de 2018 del Ministerio de Educación), ubicadas en mapas abiertos. Las lee `universidades.py`; dudas en su `LEAME.md` |
| `datos/vmt/` | buses por departamento y rutas del área metropolitana, transcritos a mano de documentos del VMT; las sumas se comprueban en `movilidad.py` |
| `supabase/migrations/` | `0001` a `0004`: esquema PostGIS nuevo, para varios países, **no aplicado en producción**. `0005` (aportes sin cuenta) y `0006` (solicitudes de acceso, con datos personales) no dependen de las otras y **sí están aplicadas** desde el 23 dic 2026. `0007` (aportes más exactos) agrega columnas opcionales a `0005` y **está aplicada** desde el 27 dic 2026. `0008` (cuenta del colaborador) depende de `0005` y **está aplicada** desde el 28 dic 2026; sin ella `/cuenta` dice que no está habilitada y `/aportar` funciona igual. `0009` (cuentas de instituciones) depende de `0006` y **no está aplicada**; sin ella, aprobar una solicitud solo cambia su estado. `0010` (intentos de entrar) no depende de ninguna y **no está aplicada**; sin ella el tope vive en la memoria del servidor |
| `supabase/heredado/` | cambio ya aplicado en producción sobre las tablas anteriores |
| `supabase/pruebas/` | pruebas de reglas y permisos en una base local desechable. `aflojar.py` quita cada regla y exige que alguna prueba falle: una regla nueva necesita su prueba |
| `supabase/respaldo.sh` | sacar, comprobar y restaurar un respaldo. Nunca dentro del repositorio |
| `pruebas/` | ataques contra una copia local de la página: por la red (`ataques.mjs`) y con código en los nombres (`codigo_en_nombres.mjs`). `en_vivo.mjs` comprueba un sitio publicado, sin enviar nada: correrlo después de publicar |
| `gis/` | proyectos de QGIS y QField, e importación de campo |

El mapa, las cifras y el método son estáticos. `/aportar`, `/cuenta`, `/solicitar`, `/institucion`, `/revision`, `/solicitudes`, `/instituciones` y `/analisis` usan el servidor y las variables de `.env.example`; si faltan, la página lo dice y no
finge que guardó. Hay dos sesiones y las dos entran por `/acceso`: la del equipo, con una contraseña única (`lib/sesion.ts`, `haySesion`), y la de cada institución, con su clave (`lib/institucion.ts`, `institucionAbierta`). Las bandejas son del equipo. `/analisis` sirve a los dos: `lib/mirada.ts` dice quién mira y qué departamento cubre, y toda ruta de `app/api/analisis` empieza por `permitir`; el territorio nunca se toma de lo que pide la página. Abrir una sesión cierra la otra.
De los aportes, una institución recibe solo promedios por lugar con `VOCES_MINIMAS` personas o más (`lib/reportes.ts`): así se le prometió a quien aporta. Si eso cambia, cambian los avisos de `/aportar` y `/cuenta`.
La vista `/analisis` se arma en `components/Analisis.tsx` con las piezas de `components/analisis/`; las capas del mapa se definen en `lib/capas.ts`.
Velocidades y permisos de las calles están en `analisis/red.py` y en `lib/red.ts`: si cambia uno, cambia el otro.
Los números de `BIT` en `lib/traslado.ts` deben coincidir con los que escribe `analisis/traslado.py` en `accesos.json`.
Un código de territorio es la ruta completa: `sv.san-miguel.san-miguel-centro.quelepa`. Las fichas van en el último nivel; una suscripción puede cubrir un país o un territorio de cualquier nivel. Los límites cargados son provisionales.
Las opciones de los formularios viven en `lib/aportes.ts`, `lib/perfil.ts` y `lib/solicitudes.ts`, y deben coincidir con las reglas de `0005` a `0009`. Las medidas y el GPS, en `lib/medidas.ts`.
Las páginas públicas se listan en `lib/paginas.ts`: de ahí salen el menú, el pie y el `sitemap.xml`.
La cuenta del colaborador se abre con una clave de 20 caracteres; la base guarda solo su sha256. `colaboradores` no la lee nadie, ni `service_role`: se usa con las funciones `cuenta_*`, que piden la clave. No darle permisos de lectura.
`instituciones` sigue la misma regla, con las funciones `institucion_*`. El enlace de activación y la clave se muestran una vez y no se guardan ni se registran. El código del enlace va después de `#`: no pasarlo a la dirección ni a un `GET`.
El correo (`lib/correo.ts`, Resend) está apagado mientras falte `RESEND_API_KEY` o `CORREO_REMITENTE`. No usar dominios ni claves de otros proyectos.
Si cambia el texto de `CONSENTIMIENTO` en `lib/perfil.ts`, cambia también `VERSION_CONSENTIMIENTO`: queda guardada con cada cuenta.
`solicitudes_acceso` guarda nombres y correos: no llevarla a mapas, descargas, registros ni capturas.

## Comprobar antes de subir
```bash
npm run typecheck && npm run lint && npm run build && npm audit
```
```bash
python analisis/comprobar_nota.py
```
```bash
bash supabase/pruebas/probar.sh
```
Si se tocó una ruta del servidor, la sesión o el mapa, también `pruebas/ataques.mjs` y `pruebas/codigo_en_nombres.mjs`. Después, abrir la página en navegador a 390 px y en escritorio.

## Convenciones
- Qué se cuenta: solo `marcar`, en `analisis/comun.py`, lo decide y lo deja en `fuera` y `estadio` de cada espacio. La página y los cálculos lo leen; no se vuelve a filtrar en otro lado.
- Nivel de cada espacio: solo `analisis/nivel.py`. Una sede entra en nivel 3 únicamente con una fuente que se haya leído, y se guarda el motivo. «Municipal» en distancias incluye las sedes de nivel mayor, y así se rotula.
- Instalaciones del INDES: siempre con «lista de 2019». Ubicación probable va en blanco. No se suman a los espacios.
- Universidades: sin contorno del campus se dice «no se sabe», nunca cero. Sus piscinas y gimnasios se listan, pero no entran en distancias, escenarios ni cifras del país.
- Deportes: la lista es la del INDES; el tipo de lugar donde se practican es clasificación nuestra y así se rotula. Historia: solo hechos leídos, con enlace.
- Color de deporte: azul fútbol, naranja baloncesto, aqua otros, gris sin registrar. Distancia: una sola tonalidad violeta, más oscuro es más lejos.
- Hexágonos: el color es el dato y el tamaño es cuánta gente vive ahí.
- Sedes municipales y nacionales: se dan personas por sede, nunca turnos ni «de cada 100», porque no se sabe aforo ni horas. Un territorio se señala solo si resiste las 32 formas de `presion_sedes.py`; en el nivel comunitario, las 6 de `presion.py`.
- `/resultados` es pública y lee de `lib/resultados.ts` solo el país y los departamentos; el detalle por municipio se queda en `/analisis`. Sus cifras no se escriben a mano.
- `METODOLOGIA.md` se compara con los resultados (`analisis/comprobar_nota.py`): si cambia un cálculo, se corrige la nota. «Firme» lo decide `firme`, en `presion.py`.
- Lo que «falta más de lo esperable» solo se señala si sale igual con las tres formas de contar sitios (`patrones.py`). Los lugares por verificar no cuentan en ninguna cifra.
- Viajes al trabajo: por defecto, el destino principal de cada distrito. Los «más numerosos» son casi todos metropolitanos y esconden al resto del país. Lo que solo cubre el área metropolitana se rotula así.
- Google Maps y Google Earth: solo enlaces para mirar. No se copia nada de ahí, ni a OpenStreetMap. La imagen satelital es la de EOX de 2016; las de 2018 en adelante no permiten uso comercial.
- Buses: los minutos en bus son un escenario y se rotulan así. Hay dato oficial de inscritos y permisos por departamento (VMT) y, solo en el área metropolitana, de rutas (VMT) y tráfico (OPAMSS). Que una ruta no salga en una lista no prueba que se cerró.
- Los trazos de la OPAMSS no indican licencia: no van al repositorio ni a las descargas; el mapa los pide a su servidor. Donde ese mapa no llega, «Sin dato».
- Toda cifra lleva unidad y sus límites a la vista: línea recta o por calle, dónde vive la gente es estimado, OpenStreetMap incompleto.
- La atribución a OpenStreetMap y Overture no se quita del mapa ni de las descargas: la licencia ODbL la exige.
- Textos de la página en español, con «usted».
- Los nombres que vienen de fuera se muestran como texto. En el mapa lo asegura `lib/mapa.ts`, que cambia `setContent` de Leaflet: no crear letreros sin pasar por ahí, ni usar `dangerouslySetInnerHTML`.

## Servicios
- Vercel construye la raíz del repositorio y genera una vista previa por cada subida a una rama.
- Supabase: proyecto `iaolmlfrzjaafmklkoju`. En el plan gratuito se pausa por inactividad.

## Sitio anterior
Hasta el 22 de diciembre de 2026 la raíz tenía la página de la Asociación Deportes Sin Fronteras. Se retiró a pedido del responsable y
se recupera desde el commit `dd734c9`. Sus tablas en Supabase no se han tocado.
