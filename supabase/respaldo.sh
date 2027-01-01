#!/usr/bin/env bash
# Respaldo de la base y comprobación de que de verdad se puede restaurar.
#
#   PGSERVICE=onid bash supabase/respaldo.sh sacar ~/respaldos        guarda estructura, permisos y datos
#   bash supabase/respaldo.sh comprobar ~/respaldos/onid-AAAA-MM-DD-HHMM   lo restaura en una base local desechable y lo compara
#   PGSERVICE=onid-nueva bash supabase/respaldo.sh restaurar ~/respaldos/onid-AAAA-MM-DD-HHMM   lo lleva a un proyecto nuevo y vacío
#
# No restaurar con pg_restore a secas: Supabase concede todo por defecto a lo que se crea, y las tablas cerradas volverían abiertas.
# La conexión va en ~/.pg_service.conf y la contraseña en ~/.pgpass: nunca en la línea de comandos ni en el repositorio.
# El respaldo lleva nombres y correos de quienes pidieron acceso: se guarda como se guarda un archivo con datos personales.
# No incluye las cuentas de Supabase Auth; ONID no las usa mientras no se apliquen las migraciones 0001 a 0004.
# pg_dump debe ser de la misma versión que la base o más nuevo: producción es PostgreSQL 17.
set -euo pipefail
cd "$(dirname "$0")"

# Por cada tabla: cuántas filas y un resumen de su contenido. Sin datos a la vista.
huella() {
  psql -qAtX -v ON_ERROR_STOP=1 "$@" -c "select format('select %L, count(*), coalesce(md5(string_agg(md5(t::text), '''' order by md5(t::text))), ''-'') from public.%I t;', relname, relname)
    from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace order by relname collate \"C\"" | PGOPTIONS="-c timezone=UTC" psql -qAtX -v ON_ERROR_STOP=1 "$@"
}
# Permisos, reglas por fila, disparadores y funciones: un respaldo que los pierde deja la base abierta.
reglas() {
  psql -qAtX -v ON_ERROR_STOP=1 "$@" -c "
    select 'permiso', c.relname, r, p from pg_class c, unnest(array['anon','authenticated','service_role']) r, unnest(array['select','insert','update','delete']) p
      where c.relkind in ('r','v') and c.relnamespace = 'public'::regnamespace and has_table_privilege(r, c.oid, p)
    union all select 'rls', relname, relrowsecurity::text, '' from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace
    union all select 'politica', tablename, policyname, md5(concat(cmd, roles, qual, with_check)) from pg_policies where schemaname = 'public'
    union all select 'disparador', tgrelid::regclass::text, tgname, '' from pg_trigger t join pg_class c on c.oid = t.tgrelid where not tgisinternal and c.relnamespace = 'public'::regnamespace
    union all select 'funcion', proname, r, '' from pg_proc, unnest(array['anon','authenticated','service_role']) r where pronamespace = 'public'::regnamespace and has_function_privilege(r, pg_proc.oid, 'execute')
      and not exists (select 1 from pg_depend d where d.objid = pg_proc.oid and d.deptype = 'e')
    order by 1, 2, 3, 4"
}

# Restaura y compara. «public» ya existe en toda base nueva: se salta esa línea para que cualquier otro error sí detenga.
restaurar_en() {
  local origen=$1; shift
  if pg_restore --list "$origen/base.dump" | grep -q "capa_espacios"; then psql -qX "$@" -c "create extension if not exists postgis schema extensions"; fi
  for cosa in tables functions sequences; do
    psql -qX -v ON_ERROR_STOP=1 "$@" -c "alter default privileges in schema public revoke all on $cosa from anon, authenticated, service_role"
  done
  pg_restore --no-owner --file=- --use-list=<(pg_restore --list "$origen/base.dump" | grep -v " SCHEMA - public ") "$origen/base.dump" | psql -qX -v ON_ERROR_STOP=1 --single-transaction "$@" > /dev/null
  diff "$origen/filas.txt" <(huella "$@") && diff "$origen/reglas.txt" <(reglas "$@") || { echo "LO RESTAURADO NO COINCIDE CON EL RESPALDO: no lo use."; return 1; }
  echo "$(wc -l < "$origen/filas.txt") tablas iguales fila por fila y $(wc -l < "$origen/reglas.txt") permisos y reglas iguales."
}

case "${1:-}" in
sacar)
  carpeta=$(realpath -m "${2:?Diga en qué carpeta guardar el respaldo}")
  repo=$(realpath ..)
  [[ "$carpeta/" != "$repo/"* ]] || { echo "Esa carpeta está dentro del repositorio, que es público. Elija otra."; exit 1; }
  [ "$(psql -qAtX -c "select count(*) from pg_constraint where contype = 'f' and confrelid = to_regclass('auth.users') and connamespace = 'public'::regnamespace")" = 0 ] \
    || { echo "Esta base usa cuentas de Supabase Auth, que este respaldo no lleva: no se podría restaurar. Use «supabase db dump» con --data-only y los roles."; exit 1; }
  umask 077
  destino="$carpeta/onid-$(date -u +%F-%H%M)"
  mkdir -p "$carpeta"; mkdir "$destino"
  pg_dump --format=custom --schema=public --no-owner --file="$destino/base.dump"
  huella > "$destino/filas.txt"; reglas > "$destino/reglas.txt"
  echo "Respaldo en $destino: $(wc -l < "$destino/filas.txt") tablas, $(cut -d'|' -f2 "$destino/filas.txt" | paste -sd+ | bc) filas."
  echo "Falta comprobarlo: bash supabase/respaldo.sh comprobar $destino"
  ;;
comprobar)
  origen=$(realpath "${2:?Diga qué respaldo comprobar}")
  # Siempre local: sin esto, una variable olvidada apuntaría a producción.
  unset PGSERVICE PGHOSTADDR PGPORT PGDATABASE DATABASE_URL; export PGHOST=${SOCKET_LOCAL:-/var/run/postgresql}
  base=onid_restaurada
  export PGOPTIONS="--client-min-messages=warning"
  psql -qX -d postgres -c "drop database if exists $base" -c "create database $base"
  trap 'psql -qX -d postgres -c "drop database if exists $base"' EXIT
  psql -qX -v ON_ERROR_STOP=1 -d $base -f pruebas/entorno_local.sql
  restaurar_en "$origen" -d $base
  echo "RESPALDO COMPROBADO"
  ;;
restaurar)
  origen=$(realpath "${2:?Diga qué respaldo restaurar}")
  : "${PGSERVICE:?Diga a qué base, con PGSERVICE}"
  [ "$(psql -qAtX -c "select count(*) from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace")" = 0 ] \
    || { echo "Esa base ya tiene tablas. Restaurar encima las mezclaría: use un proyecto nuevo y vacío."; exit 1; }
  restaurar_en "$origen"
  echo "RESTAURADO"
  ;;
*) sed -n 2,7p "$0"; exit 1 ;;
esac
