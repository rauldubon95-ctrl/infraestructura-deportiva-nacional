# ONID · Inventario y análisis territorial de infraestructura deportiva

Levantar, medir, validar y analizar canchas, estadios y complejos deportivos. País piloto: El Salvador.

> **Estado (22 dic 2026): en construcción.** La página muestra el mapa y el análisis con datos abiertos.
> La base geográfica y el flujo con QGIS funcionan en local. Todavía no hay cuentas ni se reciben aportes.

| Documento | Para qué |
|---|---|
| [`PLAN.md`](./PLAN.md) | alcance, calendario, reglas, licencias, decisiones pendientes y bitácora |
| [`METODOLOGIA.md`](./METODOLOGIA.md) | cómo se miden distancia, capacidad y presión, y sus límites |
| [`gis/README.md`](./gis/README.md) | uso con QGIS y QField |

## Carpetas
- `app/`, `components/`, `lib/`: página web (Next.js): mapa, departamentos y método.
- `public/datos/`: capas que lee la página, generadas desde `analisis/`.
- `supabase/migrations/`: esquema PostGIS, permisos, capas y territorio. **No se han aplicado en producción.**
- `supabase/pruebas/`: pruebas de reglas y permisos sobre una base local desechable.
- `gis/`: proyectos de QGIS/QField e importación de lo levantado en campo.
- `analisis/`: descarga de datos abiertos y cálculos territoriales.

## Comandos
Página web (no necesita variables de entorno):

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
python analisis/publicar_capas.py analisis/datos --salida public/datos
```

Datos: © colaboradores de OpenStreetMap y Overture Maps Foundation. Las capas de `public/datos/` que derivan de OpenStreetMap se comparten bajo
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Población: HRSL, de Meta y CIESIN (CC BY).
