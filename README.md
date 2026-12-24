# ONID · Inventario y análisis territorial de infraestructura deportiva

Levantar, medir, validar y analizar canchas, estadios y complejos deportivos. País piloto: El Salvador.

> **Estado (24 dic 2026): en construcción.** La página muestra el mapa y el análisis con datos abiertos.
> La base geográfica y el flujo con QGIS funcionan en local. El formulario de aportes y la vista para
> instituciones están publicados y funcionan cuando el servidor tiene las variables de `.env.example`. Todavía no hay cuentas.

| Documento | Para qué |
|---|---|
| [`PLAN.md`](./PLAN.md) | alcance, calendario, reglas, licencias, decisiones pendientes y bitácora |
| [`METODOLOGIA.md`](./METODOLOGIA.md) | cómo se miden distancia, capacidad y presión, y sus límites |
| [`gis/README.md`](./gis/README.md) | uso con QGIS y QField |

## Carpetas
- `app/`, `components/`, `lib/`: página web (Next.js): mapa, cifras, método, formulario de aportes, solicitud de acceso, revisión y análisis para instituciones.
- `public/datos/`: capas que lee la página, generadas desde `analisis/`.
- `datos/analisis/`: resultados del modelo de presión. Los entrega el servidor solo con sesión.
- `supabase/migrations/`: esquema PostGIS, permisos, capas y territorio (`0001` a `0004`, **no aplicados en producción**) y las tablas de aportes sin cuenta y de solicitudes de acceso (`0005` y `0006`, aplicadas).
- `supabase/pruebas/`: pruebas de reglas y permisos sobre una base local desechable.
- `gis/`: proyectos de QGIS/QField e importación de lo levantado en campo.
- `analisis/`: descarga de datos abiertos y cálculos territoriales. `analisis/paises/` tiene un archivo por país: niveles, territorio, censo y equivalencias de nombres; y una lista de sedes con su fuente (`sv_sedes.csv`).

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
python analisis/obtener_datos.py --pais SV --salida analisis/datos
python analisis/territorio.py analisis/datos --pais SV
python analisis/exploracion_inicial.py analisis/datos
python analisis/contraste_limites.py analisis/datos
python analisis/oferta.py analisis/datos --pais SV
python analisis/publicar_capas.py analisis/datos --salida public/datos
python analisis/presion.py analisis/datos
```

`territorio.py` escribe la migración `0004` y, sin versionar, los límites provisionales. En una base con el esquema se cargan así:

```bash
psql "service=onid" -c "set search_path = public, extensions" -f analisis/datos/sv_limites.sql
```

Datos: © colaboradores de OpenStreetMap y Overture Maps Foundation. Las capas de `public/datos/` y `datos/analisis/` que derivan de OpenStreetMap se comparten bajo
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Canchas por verificar: Meta, vía Overture Maps ([CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/)). Población: HRSL, de Meta y CIESIN (CC BY); proyección 2024 de UNFPA y DIGESTYC,
vía HDX (CC BY-IGO), modificada; Censo 2024 del BCR.
