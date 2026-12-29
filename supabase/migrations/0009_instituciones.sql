-- 0009 · Cuenta de institución: nace al aprobar una solicitud. Depende de 0006.
-- El equipo entrega un enlace de un solo uso y, al abrirlo, la institución recibe su clave. De los dos, aquí solo queda el sha256.
-- Igual que en 0008, nadie lee la tabla directamente. Las funciones de la institución piden el enlace o la clave;
-- las del equipo las llama el servidor de la página después de comprobar la sesión.
create table public.instituciones (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  solicitud         uuid unique references public.solicitudes_acceso on delete set null,  -- si se borran los datos de la persona, la cuenta sigue
  nombre            text not null check (char_length(nombre) between 2 and 160 and nombre !~ '[[:cntrl:]]'),
  territorio        text not null check (territorio ~ '^[a-z]{2}(\.[a-z0-9-]+)?$'),       -- un país o un departamento: lo que la página sabe limitar
  vence             date not null,
  suspendida        boolean not null default false,
  invitacion        text unique check (invitacion ~ '^[0-9a-f]{64}$'),
  invitacion_vence  timestamptz,
  clave             text unique check (clave ~ '^[0-9a-f]{64}$'),
  abierta_en        timestamptz,
  check ((invitacion is null) = (invitacion_vence is null)),
  check ((clave is null) = (abierta_en is null)),
  check (invitacion is null or clave is null)   -- o hay un enlace por abrir o hay una clave, nunca las dos cosas
);
comment on table public.instituciones is 'Sin datos personales: el contacto está en solicitudes_acceso.';

-- La única definición de quién puede entrar. El día de vencimiento cuenta completo en cualquier país (UTC-12).
create function public.institucion_estado(i public.instituciones) returns text language sql stable set search_path = '' as $$
  select case
    when i.suspendida then 'suspendida'
    when i.vence < (now() at time zone 'Etc/GMT+12')::date then 'vencida'
    when i.clave is not null then 'activa'
    when i.invitacion_vence > now() then 'sin_abrir'
    else 'enlace_vencido' end
$$;

-- ── Para el equipo ──────────────────────────────────────────────────────────
create function public.instituciones_lista() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id, 'created_at', i.created_at, 'solicitud', i.solicitud, 'nombre', i.nombre, 'territorio', i.territorio, 'vence', i.vence,
    'estado', public.institucion_estado(i), 'invitacion_vence', i.invitacion_vence, 'abierta_en', i.abierta_en,
    'contacto_nombre', s.contacto_nombre, 'contacto_correo', s.contacto_correo) order by i.created_at desc), '[]')
  from public.instituciones i left join public.solicitudes_acceso s on s.id = i.solicitud
$$;

-- Un enlace nuevo anula el anterior y también la clave que se hubiera entregado: así se corrige un envío a quien no era
create function public.institucion_invitar(p_id uuid, p_invitacion text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb;
begin
  update public.instituciones set invitacion = p_invitacion, invitacion_vence = now() + interval '7 days', clave = null, abierta_en = null
  where id = p_id and p_invitacion is not null;
  select jsonb_build_object('id', i.id, 'nombre', i.nombre, 'invitacion_vence', i.invitacion_vence, 'contacto_correo', s.contacto_correo) into v
  from public.instituciones i left join public.solicitudes_acceso s on s.id = i.solicitud where i.id = p_id;
  return v;
end $$;

create function public.institucion_aprobar(p_solicitud uuid, p_territorio text, p_vence date, p_invitacion text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_nombre text; v_id uuid;
begin
  update public.solicitudes_acceso set estado = 'aprobada', revisado_en = now()
  where id = p_solicitud and estado <> 'rechazada' returning institucion into v_nombre;
  if not found then return null; end if;
  insert into public.instituciones (solicitud, nombre, territorio, vence) values (p_solicitud, v_nombre, p_territorio, p_vence) returning id into v_id;
  return public.institucion_invitar(v_id, p_invitacion);
end $$;

create function public.institucion_ajustar(p_id uuid, p_territorio text, p_vence date, p_suspendida boolean) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.instituciones set territorio = p_territorio, vence = p_vence, suspendida = p_suspendida where id = p_id;
  return found;
end $$;

create function public.institucion_borrar(p_id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.instituciones where id = p_id;
  return found;
end $$;

-- Una solicitud con cuenta no vuelve a «por revisar»: quedaría un acceso abierto que nadie está mirando
create function public.solicitud_con_cuenta() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.instituciones where solicitud = new.id) then raise exception 'tiene_cuenta' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger solicitudes_acceso_con_cuenta before update of estado on public.solicitudes_acceso
  for each row when (new.estado <> 'aprobada') execute function public.solicitud_con_cuenta();

-- ── Para la institución ─────────────────────────────────────────────────────
-- Mirar el enlace no lo gasta: quien lo recibe ve primero para quién es
create function public.institucion_invitacion(p_invitacion text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', i.nombre, 'territorio', i.territorio, 'vence', i.vence)
  from public.instituciones i where i.invitacion = p_invitacion and public.institucion_estado(i) = 'sin_abrir'
$$;

create function public.institucion_canjear(p_invitacion text, p_clave text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.instituciones i set clave = p_clave, abierta_en = now(), invitacion = null, invitacion_vence = null
  where i.invitacion = p_invitacion and public.institucion_estado(i) = 'sin_abrir' and p_clave is not null;
  return found;
end $$;

create function public.institucion_ver(p_clave text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('nombre', i.nombre, 'territorio', i.territorio, 'vence', i.vence, 'estado', public.institucion_estado(i))
  from public.instituciones i where i.clave = p_clave
$$;

-- Cambiar la clave cierra la cuenta en todos los aparatos donde estuviera abierta
create function public.institucion_clave(p_clave text, p_nueva text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.instituciones i set clave = p_nueva where i.clave = p_clave and public.institucion_estado(i) = 'activa' and p_nueva is not null;
  return found;
end $$;

alter table public.instituciones enable row level security;  -- sin políticas: nadie pasa
revoke all on public.instituciones from public, anon, authenticated, service_role;
revoke all on function public.solicitud_con_cuenta() from public, anon, authenticated, service_role;
do $$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_catalog.pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^institucion(es)?_' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f);
    if f <> 'public.institucion_estado(public.instituciones)'::regprocedure then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
