-- 0006 · Solicitudes de acceso de instituciones. Guarda DATOS PERSONALES (nombre y correo de contacto).
-- No depende de las anteriores. Solo el servidor de la página lee y escribe, con su clave secreta.
create table public.solicitudes_acceso (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  institucion      text not null check (char_length(institucion) between 2 and 160 and institucion !~ '[[:cntrl:]]'),
  tipo             text not null check (tipo in ('gobierno_central','municipalidad','federacion','cooperacion','ong','academia','empresa','otra')),
  contacto_nombre  text not null check (char_length(contacto_nombre) between 2 and 120 and contacto_nombre !~ '[[:cntrl:]]'),
  contacto_correo  text not null check (char_length(contacto_correo) <= 254 and contacto_correo ~ '^[^[:space:]@<>",;]+@[^[:space:]@<>",;]+\.[^[:space:]@<>",;.]{2,}$'),
  territorio       text not null check (territorio in ('Todo el país','Ahuachapán','Cabañas','Chalatenango','Cuscatlán','La Libertad','La Paz','La Unión',
                     'Morazán','San Miguel','San Salvador','San Vicente','Santa Ana','Sonsonate','Usulután')),
  uso              text not null check (char_length(uso) between 10 and 1000),
  acepto_en        timestamptz not null,   -- cuándo aceptó el aviso de uso de sus datos
  estado           text not null default 'recibida' check (estado in ('recibida','aprobada','rechazada')),
  revisado_en      timestamptz,
  huella           text not null check (huella ~ '^[0-9a-f]{32}$')
);
create index solicitudes_acceso_estado_idx on public.solicitudes_acceso (estado, created_at desc);
create index solicitudes_acceso_huella_idx on public.solicitudes_acceso (huella, created_at);
comment on table public.solicitudes_acceso is 'Contiene datos personales: no exportar a capas, mapas ni descargas. Se borra a pedido de la persona.';

create function public.frenar_solicitudes() returns trigger language plpgsql set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('solicitud' || new.huella));
  if (select count(*) from public.solicitudes_acceso where huella = new.huella and created_at > now() - interval '1 day') >= 5 then
    raise exception 'limite_diario' using errcode = 'P0001';
  end if;
  new.created_at := now(); new.acepto_en := now(); new.estado := 'recibida'; new.revisado_en := null;
  return new;
end $$;
create trigger solicitudes_acceso_frenar before insert on public.solicitudes_acceso
  for each row execute function public.frenar_solicitudes();

alter table public.solicitudes_acceso enable row level security;  -- sin políticas: nadie pasa
revoke all on public.solicitudes_acceso from public, anon, authenticated, service_role;
grant select, insert, delete on public.solicitudes_acceso to service_role;
grant update (estado, revisado_en) on public.solicitudes_acceso to service_role;
revoke all on function public.frenar_solicitudes() from public, anon, authenticated;
