-- 0008 · Cuenta del colaborador, sin nombre, correo ni teléfono. Depende de 0005.
-- Se entra con una clave que la persona guarda; aquí solo queda su sha256, que no permite recuperarla.
-- Nadie lee la tabla directamente, ni el servidor de la página: cada función pide la clave y responde
-- únicamente por esa cuenta. Así, un error en la página no puede mostrar la cuenta de otra persona.
create table public.colaboradores (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  clave           text not null unique check (clave ~ '^[0-9a-f]{64}$'),
  -- Perfil deportivo: todo es opcional
  deportes        text[] check (cardinality(deportes) between 1 and 6),
  quisiera        text[] check (cardinality(quisiera) between 1 and 6),       -- lo que querría practicar y hoy no puede
  barreras        text[] check (cardinality(barreras) between 1 and 8 and array_position(barreras, null) is null
                    and barreras <@ array['lejos','costo','inseguridad','mal_estado','sin_luz','saturada','cerrada','sin_accesibilidad']),
  dias_semana     smallint check (dias_semana between 0 and 7),
  edad            text check (edad in ('18-24','25-34','35-44','45-59','60+')),
  sexo            text check (sexo in ('mujer','hombre','otro')),
  municipio       text check (municipio ~ '^[a-z]{2}(\.[a-z0-9-]+){2}$'),     -- nunca el distrito: hay algunos con muy poca gente
  -- Qué texto aceptó y cuándo
  consentimiento  text not null check (consentimiento ~ '^\d{4}-\d{2}-\d{2}$'),
  consentido_en   timestamptz not null default now(),
  huella          text not null check (huella ~ '^[0-9a-f]{32}$'),
  check (array_position(deportes || quisiera, null) is null and coalesce(deportes, '{}') || coalesce(quisiera, '{}')
         <@ array['futbol','futsal','baloncesto','voleibol','beisbol','softbol','atletismo','natacion',
                  'tenis','patinaje','artes_marciales','ciclismo','calistenia','otro'])
);
create index colaboradores_huella_idx on public.colaboradores (huella, created_at);
comment on table public.colaboradores is 'Perfiles sin nombre. Se publican solo sumados, nunca persona por persona.';

alter table public.aportes_publicos add column colaborador uuid references public.colaboradores on delete set null;
create index aportes_publicos_colaborador_idx on public.aportes_publicos (colaborador, created_at desc) where colaborador is not null;
comment on table public.aportes_publicos is 'Aportes con o sin cuenta. No guardar aquí nombres, teléfonos, correos ni direcciones IP.';

create function public.cuenta_id(p_clave text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.colaboradores where clave = p_clave
$$;

-- Un aporte recién enviado sin cuenta se puede sumar a ella el mismo día. El servidor comprueba antes que sea de quien lo pide.
create function public.cuenta_vincular(p_clave text, p_aportes uuid[]) returns integer language plpgsql security definer set search_path = '' as $$
declare v_id uuid := public.cuenta_id(p_clave); v_n integer;
begin
  if v_id is null then return 0; end if;
  update public.aportes_publicos set colaborador = v_id
  where id = any (p_aportes) and colaborador is null and created_at > now() - interval '1 day';
  get diagnostics v_n = row_count;
  return v_n;
end $$;

create function public.cuenta_crear(p_clave text, p_version text, p_huella text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('cuenta' || p_huella));
  -- Holgado a propósito: en una escuela o con datos móviles, mucha gente comparte la misma conexión
  if (select count(*) from public.colaboradores where huella = p_huella and created_at > now() - interval '1 day') >= 20 then
    raise exception 'limite_diario' using errcode = 'P0001';
  end if;
  insert into public.colaboradores (clave, consentimiento, huella) values (p_clave, p_version, p_huella);
end $$;

create function public.cuenta_ver(p_clave text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'desde', c.created_at, 'consentimiento', c.consentimiento,
    'perfil', jsonb_build_object('deportes', c.deportes, 'quisiera', c.quisiera, 'barreras', c.barreras, 'dias_semana', c.dias_semana,
                                 'edad', c.edad, 'sexo', c.sexo, 'municipio', c.municipio),
    'aportes', coalesce((
      select jsonb_agg(to_jsonb(a) - array['huella','colaborador'] order by a.created_at desc)
      from public.aportes_publicos a where a.colaborador = c.id), '[]'))
  from public.colaboradores c where c.clave = p_clave
$$;

create function public.cuenta_perfil(p_clave text, p_perfil jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare n public.colaboradores := jsonb_populate_record(null::public.colaboradores, p_perfil);
begin
  update public.colaboradores
  set (deportes, quisiera, barreras, dias_semana, edad, sexo, municipio) = (n.deportes, n.quisiera, n.barreras, n.dias_semana, n.edad, n.sexo, n.municipio)
  where clave = p_clave;
  return found;
end $$;

-- Cambiar la clave cierra la cuenta en todos los aparatos donde estuviera abierta
create function public.cuenta_clave(p_clave text, p_nueva text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.colaboradores set clave = p_nueva where clave = p_clave;
  return found;
end $$;

-- Solo lo que nadie ha revisado: después ya es parte del trabajo del equipo
create function public.cuenta_retirar(p_clave text, p_aporte uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.aportes_publicos where id = p_aporte and estado = 'recibido' and colaborador = public.cuenta_id(p_clave);
  return found;
end $$;

-- Los aportes se quedan, ya sin relación con la persona
create function public.cuenta_borrar(p_clave text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.colaboradores where clave = p_clave;
  return found;
end $$;

alter table public.colaboradores enable row level security;  -- sin políticas: nadie pasa
revoke all on public.colaboradores from public, anon, authenticated, service_role;
do $$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_catalog.pg_proc where pronamespace = 'public'::regnamespace and proname like 'cuenta\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
