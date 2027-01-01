#!/usr/bin/env python3
"""Afloja las reglas de la base una por una y corre las pruebas: si ninguna falla, esa regla no la vigila nadie.

  python supabase/pruebas/aflojar.py            todas
  python supabase/pruebas/aflojar.py politica   solo las que llevan esa palabra

La lista sale de la propia base: una regla nueva entra sola. Usa bases locales desechables; NUNCA apuntarla a Supabase.
"""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

AQUI = Path(__file__).parent
MOLDE = "onid_aflojar"
ENTORNO = dict(os.environ, PGOPTIONS="--client-min-messages=error")
CERRADOS = "('anon','authenticated','gis_equipo','service_role')"

# Cada consulta devuelve: nombre de la regla y la instrucción que la afloja
REGLAS = f"""
select 'política ' || tablename || '.' || policyname,
       format('alter policy %I on public.%I', policyname, tablename) || case when cmd <> 'INSERT' then ' using (true)' else '' end
       || case when cmd in ('INSERT','UPDATE','ALL') then ' with check (true)' else '' end
  from pg_policies where schemaname = 'public' and coalesce(nullif(qual, 'true'), nullif(with_check, 'true')) is not null
union all
select 'RLS apagada en ' || relname, format('alter table public.%I disable row level security', relname)
  from pg_class where relkind = 'r' and relrowsecurity and relnamespace = 'public'::regnamespace
union all
select 'disparador ' || c.relname || '.' || tgname, format('drop trigger %I on public.%I', tgname, c.relname)
  from pg_trigger t join pg_class c on c.oid = t.tgrelid where not tgisinternal and c.relnamespace = 'public'::regnamespace
union all
select 'vista con permisos de su dueño: ' || relname, format('alter view public.%I set (security_invoker = false)', relname)
  from pg_class where relkind = 'v' and relnamespace = 'public'::regnamespace
union all
select 'permiso ' || p || ' en ' || c.relname || ' para ' || r.rolname, format('grant %s on public.%I to %I', p, c.relname, r.rolname)
  from pg_class c, pg_roles r, unnest(array['select','insert','update','delete']) p
  where c.relkind in ('r','v') and c.relnamespace = 'public'::regnamespace and r.rolname in {CERRADOS} and not has_table_privilege(r.rolname, c.oid, p)
    and (c.relkind = 'r' or p = 'select')
union all
select 'permiso de usar ' || f.proname || ' para ' || r.rolname, format('grant execute on function %s to %I', f.oid::regprocedure, r.rolname)
  from pg_proc f, pg_roles r
  where f.pronamespace = 'public'::regnamespace and f.prorettype <> 'trigger'::regtype and r.rolname in {CERRADOS} and not has_function_privilege(r.rolname, f.oid, 'execute')
union all
select 'dato ' || conrelid::regclass || '.' || conname, format('alter table %s drop constraint %I', conrelid::regclass, conname)
  from pg_constraint where contype = 'c' and connamespace = 'public'::regnamespace and conrelid <> 0
order by 1
"""


def psql(base, *args, entrada=None):
    return subprocess.run(["psql", "-qAtX", "-v", "ON_ERROR_STOP=1", "-d", base, *args], input=entrada, capture_output=True, text=True, env=ENTORNO)


def bien(r):
    if r.returncode:
        sys.exit(r.stderr[-800:])
    return r.stdout


def una(regla):
    i, nombre, sql = regla
    base = f"{MOLDE}_{i}"
    bien(psql("postgres", "-c", f"drop database if exists {base}", "-c", f"create database {base} template {MOLDE}"))
    try:
        bien(psql(base, "-c", sql))
        r = psql(base, "-f", "-", entrada=PRUEBAS)
        return nombre, (r.stderr.strip().splitlines() or ["falló sin mensaje"])[0] if r.returncode else None
    finally:
        psql("postgres", "-c", f"drop database if exists {base}")


PRUEBAS = (AQUI / "pruebas.sql").read_text(encoding="utf-8")
if __name__ == "__main__":
    bien(psql("postgres", "-c", f"drop database if exists {MOLDE}", "-c", f"create database {MOLDE}", "-c", f"alter database {MOLDE} set search_path = public, extensions"))
    for f in [AQUI / "entorno_local.sql", *sorted((AQUI.parent / "migrations").glob("*.sql"))]:
        bien(psql(MOLDE, "-1", "-f", "-", entrada=f.read_text(encoding="utf-8")))
    reglas = [(i, *l.split("|", 1)) for i, l in enumerate(bien(psql(MOLDE, "-c", REGLAS)).splitlines())]
    reglas = [r for r in reglas if all(p.lower() in r[1].lower() for p in sys.argv[1:])]
    _, fallo = una((99999, "sin cambios", "select 1"))
    if fallo:
        sys.exit("Las pruebas fallan sin aflojar nada: " + fallo)
    with ThreadPoolExecutor(os.cpu_count() or 2) as grupo:
        res = list(grupo.map(una, reglas))
    psql("postgres", "-c", f"drop database if exists {MOLDE}")
    sin = [n for n, fallo in res if not fallo]
    print(f"{len(res) - len(sin)} de {len(res)} reglas aflojadas las detectan las pruebas.")
    print(*(f"  SIN VIGILAR  {n}" for n in sin), sep="\n")
    sys.exit(bool(sin))
