-- 0005 · Formulario permanente de aportes, sin cuenta y sin datos personales.
-- No depende de 0001-0004: se puede aplicar sola. Nadie entra por la API pública: escribe y lee
-- únicamente el servidor de la página, con su clave secreta.
create table public.aportes_publicos (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  -- Dónde
  espacio_mapa      text check (char_length(espacio_mapa) between 1 and 80),   -- id del espacio en el mapa, si ya estaba
  lat               numeric(8,6) not null check (lat between 13.0 and 14.5),
  lng               numeric(9,6) not null check (lng between -90.2 and -87.6),
  punto_origen      text not null check (punto_origen in ('gps','mapa','espacio')),
  precision_gps_m   numeric(7,1) check (precision_gps_m >= 0),
  nombre_lugar      text check (char_length(nombre_lugar) between 2 and 120 and nombre_lugar !~ '[[:cntrl:]]'),
  -- Qué
  deportes          text[] not null check (cardinality(deportes) between 1 and 6 and array_position(deportes, null) is null
                      and deportes <@ array['futbol','futsal','baloncesto','voleibol','beisbol','softbol','atletismo','natacion',
                                            'tenis','patinaje','artes_marciales','ciclismo','calistenia','otro']),
  infraestructura   text not null check (infraestructura in ('cancha','estadio','complejo','gimnasio','piscina','pista','parque','escuela','calle','otro')),
  -- Cuánta gente. Cero es un dato: «nadie la usa».
  personas_dia      integer not null check (personas_dia between 0 and 20000),
  dias_semana       smallint not null check (dias_semana between 0 and 7),
  mujeres           text check (mujeres in ('ninguna','pocas','mitad','mayoria')),
  horarios          text[] check (horarios <@ array['manana','tarde','noche'] and cardinality(horarios) between 1 and 3 and array_position(horarios, null) is null),
  -- En qué condiciones
  estado_percibido  smallint check (estado_percibido between 1 and 4),
  acceso            text check (acceso in ('libre','con_costo','restringido')),
  barreras          text[] check (cardinality(barreras) between 1 and 8 and array_position(barreras, null) is null
                      and barreras <@ array['lejos','costo','inseguridad','mal_estado','sin_luz','saturada','cerrada','sin_accesibilidad']),
  comentario        text check (char_length(comentario) between 1 and 600),
  -- Revisión del equipo
  estado            text not null default 'recibido' check (estado in ('recibido','aceptado','rechazado','duplicado')),
  revisado_en       timestamptz,
  -- Código que cambia cada día y no permite saber quién fue; solo frena envíos masivos
  huella            text not null check (huella ~ '^[0-9a-f]{32}$'),
  check ((personas_dia = 0) = (dias_semana = 0)),
  check (punto_origen <> 'espacio' or espacio_mapa is not null)
);
create index aportes_publicos_estado_idx on public.aportes_publicos (estado, created_at desc);
create index aportes_publicos_huella_idx on public.aportes_publicos (huella, created_at);
comment on table public.aportes_publicos is 'Aportes sin cuenta. No guardar aquí nombres, teléfonos, correos ni direcciones IP.';

create function public.frenar_aportes() returns trigger language plpgsql set search_path = '' as $$
begin
  -- Un candado por huella: sin él, varios envíos simultáneos se saltan el límite
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(new.huella));
  if (select count(*) from public.aportes_publicos where huella = new.huella and created_at > now() - interval '1 day') >= 20 then
    raise exception 'limite_diario' using errcode = 'P0001';
  end if;
  new.created_at := now(); new.estado := 'recibido'; new.revisado_en := null;
  return new;
end $$;
create trigger aportes_publicos_frenar before insert on public.aportes_publicos
  for each row execute function public.frenar_aportes();

alter table public.aportes_publicos enable row level security;  -- sin políticas: nadie pasa
revoke all on public.aportes_publicos from public, anon, authenticated, service_role;
grant select, insert on public.aportes_publicos to service_role;
grant update (estado, revisado_en) on public.aportes_publicos to service_role;
revoke all on function public.frenar_aportes() from public, anon, authenticated;
