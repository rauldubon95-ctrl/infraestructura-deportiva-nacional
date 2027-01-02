# ONID · Inventario y análisis territorial de infraestructura deportiva

Levantar, medir, validar y analizar canchas, estadios y complejos deportivos. País piloto: El Salvador.

> **Estado (2 ene 2027): en construcción.** La página muestra el mapa y el análisis con datos abiertos.
> La base geográfica y el flujo con QGIS funcionan en local. El formulario de aportes y la vista para
> instituciones están publicados y funcionan cuando el servidor tiene las variables de `.env.example`. Los colaboradores pueden
> abrir una cuenta sin dar su nombre. Las cuentas de instituciones, que ven solo su territorio, están construidas y todavía no se han puesto en producción.

| Documento | Para qué |
|---|---|
| [`PLAN.md`](./PLAN.md) | alcance, calendario, reglas, licencias, decisiones pendientes y bitácora |
| [`METODOLOGIA.md`](./METODOLOGIA.md) | cómo se miden población, distancia, traslado, capacidad y presión, y sus límites |
| [`CIERRE.md`](./CIERRE.md) | qué se pidió, en qué quedó y qué falta decidir |
| [`PRODUCCION.md`](./PRODUCCION.md) | cómo publicar, volver atrás y mantener el sitio |
| [`SEGURIDAD.md`](./SEGURIDAD.md) | qué ataques se probaron, qué pasó y qué sigue sin cubrirse |
| [`analisis/paises/LEAME.md`](./analisis/paises/LEAME.md) | cómo agregar otro país |
| [`gis/README.md`](./gis/README.md) | uso con QGIS y QField |

## Carpetas
- `app/`, `components/`, `lib/`: página web (Next.js): mapa, cifras, resultados, universidades, deportes, propósito, método, formulario de aportes, cuenta del colaborador, solicitud de acceso, cuentas de instituciones, revisión y análisis.
- `public/datos/`: capas que lee la página, generadas desde `analisis/`.
- `datos/analisis/`: resultados de presión, traslado y zonas, y la red de calles con que el servidor traza rutas. Se entregan solo con sesión.
- `datos/universidades/`: sedes de educación superior y su ubicación. `datos/indes/`: instalaciones, deportes e historia, con su fuente.
- `datos/censo/`: conteos por distrito del Censo 2024. Las bases originales no se guardan aquí.
- `supabase/migrations/`: esquema PostGIS, permisos, capas y territorio (`0001` a `0004`, **no aplicados en producción**); tablas de aportes, solicitudes de acceso y cuentas de colaborador (`0005` a `0008`, aplicadas); cuentas de instituciones e intentos de entrada (`0009` y `0010`, **no aplicadas**).
- `supabase/pruebas/`: pruebas de reglas y permisos sobre una base local desechable. `supabase/respaldo.sh`: respaldo y restauración.
- `pruebas/`: ataques contra una copia local de la página y comprobación de un sitio publicado.
- `gis/`: proyectos de QGIS/QField e importación de lo levantado en campo.
- `analisis/`: descarga de datos abiertos y cálculos territoriales. Lo propio de cada país está en `analisis/paises/`: niveles del territorio, censo y sedes con su fuente. Honduras está como demostración.

## Comandos
Página web. El mapa no necesita variables; los aportes y el análisis usan las de [`.env.example`](./.env.example):

```bash
npm ci && npm run dev
```

Pruebas de la base (requiere PostgreSQL y PostGIS locales; borra y recrea la base `onid_prueba`):

```bash
bash supabase/pruebas/probar.sh
```

Análisis (requiere GDAL):

```bash
pip install -r analisis/requirements.txt
python analisis/todo.py --descargar
```

`todo.py` ejecuta en orden la descarga, las capas públicas, la red de calles, la presión, el traslado y el tráfico. Sin `--descargar` usa lo ya descargado; con `--pais HN` hace lo mismo para Honduras.
Aparte quedan `exploracion_inicial.py`, `contraste_limites.py`, `territorio.py`, que genera la migración `0004` y los límites provisionales, y `censo.py`, que solo se repite si el BCR publica una versión nueva de las bases.

Datos: © colaboradores de OpenStreetMap y Overture Maps Foundation. Las capas de `public/datos/` y `datos/analisis/` que derivan de OpenStreetMap se comparten bajo
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Población: Censo 2024, del Banco Central de Reserva, y HRSL, de Meta y CIESIN (CC BY).
