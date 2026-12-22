#!/usr/bin/env bash
# Crea una base local desechable, aplica las migraciones y corre las pruebas.
# Requiere PostgreSQL + PostGIS. Conexión por variables estándar (PGHOST, PGUSER, ...).
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${BASE_PRUEBA:-onid_prueba}"
export PGOPTIONS='--client-min-messages=warning'
dropdb --if-exists "$BASE" && createdb "$BASE"
psql -qd "$BASE" -v ON_ERROR_STOP=1 -c "alter database \"$BASE\" set search_path = public, extensions" 
for f in pruebas/entorno_local.sql migrations/*.sql; do psql -qd "$BASE" -v ON_ERROR_STOP=1 -1 -f "$f"; done
psql -qtd "$BASE" -f pruebas/pruebas.sql | grep -v '^\s*$'
