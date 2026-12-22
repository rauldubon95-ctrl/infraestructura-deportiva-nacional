# ONID · Inventario y análisis territorial de infraestructura deportiva

Levantar, medir, validar y analizar canchas, estadios y complejos deportivos. País piloto: El Salvador.

> **Estado (22 dic 2026): en construcción.** La base geográfica y el flujo con QGIS funcionan en local.
> La página web todavía es la versión anterior: usa la tabla `academias`, no el esquema nuevo, y tiene fallas
> conocidas de estilos y de ubicación. No está lista para recibir datos reales.

| Documento | Para qué |
|---|---|
| [`PLAN.md`](./PLAN.md) | alcance, calendario, reglas, licencias, decisiones pendientes y bitácora |
| [`METODOLOGIA.md`](./METODOLOGIA.md) | cómo se miden distancia, capacidad y presión, y sus límites |
| [`gis/README.md`](./gis/README.md) | uso con QGIS y QField |

## Carpetas
- `app/`, `components/`, `lib/`: página web (Next.js).
- `supabase/migrations/`: esquema PostGIS, permisos, capas y territorio. **No se han aplicado en producción.**
- `supabase/pruebas/`: pruebas de reglas y permisos sobre una base local desechable.
- `gis/`: proyectos de QGIS/QField e importación de lo levantado en campo.
- `analisis/`: descarga de datos abiertos y cálculos territoriales.

## Comandos
Página web, con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` en `.env.local`:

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
python analisis/exploracion_inicial.py analisis/datos
python analisis/contraste_limites.py analisis/datos
```

Datos de mapas: © colaboradores de OpenStreetMap (ODbL) y Overture Maps Foundation.
