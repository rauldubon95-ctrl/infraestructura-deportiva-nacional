# CLAUDE.md · ONID

Inventario y análisis territorial de infraestructura deportiva. País piloto: El Salvador.
Aplicación única del repositorio desde el 22 de diciembre de 2026.

**Para retomar:** leer [`PLAN.md`](./PLAN.md) (alcance, calendario, reglas y bitácora) y [`METODOLOGIA.md`](./METODOLOGIA.md).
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
| `analisis/` | descarga de datos abiertos y cálculos (Python). `comun.py` tiene lo compartido |
| `analisis/paises/` | un archivo por país: niveles, territorio, censo y equivalencias de nombres. `territorio.py` genera de ahí la migración `0004`; no editarla a mano. `<pais>_sedes.csv` lista sedes con su fuente y manda sobre las reglas de nivel de `oferta.py` |
| `datos/analisis/sv/` | resultado de `analisis/presion.py`. Lo entrega `app/api/analisis` solo con sesión; no moverlo a `public/` |
| `supabase/migrations/` | `0001` a `0004`: esquema PostGIS nuevo, **no aplicado en producción**. `0005` (aportes sin cuenta) y `0006` (solicitudes de acceso, con datos personales) no dependen de las otras y **sí están aplicadas** desde el 23 dic 2026 |
| `supabase/heredado/` | cambio ya aplicado en producción sobre las tablas anteriores |
| `supabase/pruebas/` | pruebas de reglas y permisos en una base local desechable |
| `gis/` | proyectos de QGIS y QField, e importación de campo |

El mapa, las cifras y el método son estáticos. `/aportar`, `/solicitar`, `/revision`, `/solicitudes` y `/analisis` usan el servidor y las variables de `.env.example`; si faltan, la página lo dice y no
finge que guardó. La sesión es una contraseña única que **simula** la vista de una institución: no es el sistema de cuentas, que va en las migraciones `0001` a `0004`.
Las opciones de los formularios viven en `lib/aportes.ts` y `lib/solicitudes.ts`, y deben coincidir con las reglas de `0005` y `0006`.
`solicitudes_acceso` guarda nombres y correos: no llevarla a mapas, descargas, registros ni capturas.

## Comprobar antes de subir
```bash
npm run typecheck && npm run lint && npm run build && npm audit
```
```bash
bash supabase/pruebas/probar.sh
```
Después, abrir la página en navegador a 390 px y en escritorio.

## Territorio
Un código es la ruta completa: `sv.san-miguel.san-miguel-centro.quelepa`. El primer tramo es el país. Las fichas van siempre en el último nivel y las suscripciones pueden cubrir
un país o un territorio de cualquier nivel. La población de nivel 1 es del censo; la de distritos es estimada (`poblacion_tipo`). Los límites cargados son provisionales.

## Convenciones
- Qué cuenta y de qué nivel es cada espacio lo decide solo `analisis/oferta.py`. Una sede entra en nivel 3 únicamente con una fuente que se haya leído.
- Color de deporte: azul fútbol, naranja baloncesto, aqua otros, gris sin registrar. Distancia: una sola tonalidad violeta, más oscuro es más lejos.
- Toda cifra lleva unidad y sus límites a la vista: línea recta, población estimada, OpenStreetMap incompleto.
- La atribución a OpenStreetMap y Overture no se quita del mapa ni de las descargas: la licencia ODbL la exige.
- Textos de la página en español, con «usted».

## Servicios
- Vercel construye la raíz del repositorio y genera una vista previa por cada subida a una rama.
- Supabase: proyecto `iaolmlfrzjaafmklkoju`. En el plan gratuito se pausa por inactividad.

## Sitio anterior
Hasta el 22 de diciembre de 2026 la raíz tenía la página de la Asociación Deportes Sin Fronteras. Se retiró a pedido del responsable y
se recupera desde el commit `dd734c9`. Sus tablas en Supabase no se han tocado.
