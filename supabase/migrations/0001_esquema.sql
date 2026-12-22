-- 0001 · Capas geográficas del inventario de infraestructura deportiva
-- Geometrías en EPSG:4326. Las áreas se calculan sobre el elipsoide (geography), en m².
-- Regla general: NULL significa "no se registró". Cero es un dato.

create schema if not exists extensions;
create extension if not exists postgis with schema extensions;
set search_path = public, extensions;

-- ── Territorio ──────────────────────────────────────────────────────────────
create table departamentos (
  codigo            text primary key,
  nombre            text not null unique,
  poblacion         integer check (poblacion > 0),
  poblacion_fuente  text
);

create table municipios (
  codigo        text primary key,
  departamento  text not null references departamentos,
  nombre        text not null,
  unique (departamento, nombre)
);

create table distritos (
  codigo            text primary key,
  codigo_oficial    text unique,
  municipio         text not null references municipios,
  nombre            text not null,
  poblacion         integer check (poblacion > 0),
  poblacion_fuente  text,
  -- Sin esto no se distingue "aquí no hay canchas" de "aquí no hemos llegado".
  avance            text not null default 'sin_iniciar'
                    check (avance in ('sin_iniciar', 'en_curso', 'completo')),
  geom              geometry(MultiPolygon, 4326) check (geom is null or st_isvalid(geom)),
  geom_fuente       text,
  unique (municipio, nombre),
  check (geom is null or geom_fuente is not null)
);
create index distritos_municipio_idx on distritos (municipio);
create index distritos_geom_gix on distritos using gist (geom);

-- ── Catálogos ───────────────────────────────────────────────────────────────
create table deportes          (clave text primary key, nombre text not null unique);
create table tipos_instalacion (clave text primary key, nombre text not null unique);
create table tipos_espacio     (clave text primary key, nombre text not null unique);

insert into deportes values
  ('futbol','Fútbol'), ('baloncesto','Baloncesto'), ('voleibol','Voleibol'), ('natacion','Natación'),
  ('atletismo','Atletismo'), ('artes_marciales','Artes marciales'), ('patinaje','Patinaje'),
  ('beisbol','Béisbol'), ('softbol','Softbol'), ('otro','Otro');

insert into tipos_instalacion values
  ('estadio','Estadio'), ('complejo','Complejo o polideportivo'), ('gimnasio','Gimnasio techado'),
  ('cancha_comunitaria','Cancha comunitaria'), ('centro_escolar','Instalación en centro escolar'),
  ('espacio_publico','Parque o espacio público'), ('club','Club o centro privado'), ('otro','Otro');

insert into tipos_espacio values
  ('campo_futbol','Campo de fútbol'), ('futbol_reducido','Cancha de fútbol reducido'),
  ('baloncesto','Cancha de baloncesto'), ('voleibol','Cancha de voleibol'), ('multiuso','Cancha multiuso'),
  ('pista_atletismo','Pista de atletismo'), ('piscina','Piscina'), ('campo_beisbol','Campo de béisbol o softbol'),
  ('sala','Sala o tatami'), ('patinaje','Pista de patinaje'), ('otro','Otro');

-- ── Capa 1: instalación (el recinto) ────────────────────────────────────────
create table instalaciones (
  id               uuid primary key default gen_random_uuid(),
  nombre           text not null check (char_length(nombre) between 3 and 200 and nombre !~ '[[:cntrl:]]'),
  tipo             text not null references tipos_instalacion,
  distrito         text not null references distritos,
  referencia       text check (char_length(referencia) <= 500 and referencia !~ '[[:cntrl:]]'),
  titularidad      text check (titularidad in ('nacional','municipal','escolar_publica','comunitaria','privada','otra')),
  gestion          text check (gestion in ('gobierno_central','municipalidad','comunidad','federacion','privada','mixta')),
  acceso           text check (acceso in ('libre','con_costo','restringido')),
  punto            geometry(Point, 4326) not null,
  precision_gps_m  numeric(7,1) check (precision_gps_m >= 0),
  perimetro        geometry(MultiPolygon, 4326) check (perimetro is null or st_isvalid(perimetro)),
  estado_registro  text not null default 'pendiente'
                   check (estado_registro in ('pendiente','validada','descartada')),
  origen           text not null default 'campo' check (origen in ('campo','aporte','gabinete','migracion')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  -- Rectángulo que envuelve al país: descarta errores gruesos, no reemplaza el cruce con el distrito.
  constraint punto_en_rango check (st_x(punto) between -90.2 and -87.6 and st_y(punto) between 13.0 and 14.5)
);
create index instalaciones_punto_gix     on instalaciones using gist (punto);
create index instalaciones_punto_geo_gix on instalaciones using gist ((punto::geography));
create index instalaciones_distrito_idx  on instalaciones (distrito);
create index instalaciones_estado_idx    on instalaciones (estado_registro);

-- Datos personales: aparte, para que ninguna capa ni exportación los arrastre.
create table contactos_instalacion (
  instalacion  uuid primary key references instalaciones on delete cascade,
  nombre       text not null,
  telefono     text,
  correo       text
);

-- ── Capa 2: espacio deportivo (cada cancha, piscina o pista) ────────────────
create table espacios (
  id                 uuid primary key default gen_random_uuid(),
  instalacion        uuid not null references instalaciones on delete cascade,
  nombre             text not null check (char_length(nombre) between 2 and 200 and nombre !~ '[[:cntrl:]]'),
  tipo               text not null references tipos_espacio,
  anio_construccion  smallint check (anio_construccion between 1800 and 2100),
  geom               geometry(MultiPolygon, 4326) check (geom is null or st_isvalid(geom)),
  area_poligono_m2   numeric generated always as (round(st_area(geom::geography)::numeric, 1)) stored,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index espacios_instalacion_idx on espacios (instalacion);
create index espacios_geom_gix        on espacios using gist (geom);

create table espacio_deportes (
  espacio    uuid not null references espacios on delete cascade,
  deporte    text not null references deportes,
  principal  boolean not null default false,
  primary key (espacio, deporte)
);
create unique index espacio_un_deporte_principal on espacio_deportes (espacio) where principal;

-- ── Capa 3: levantamiento (cada visita; el historial no se sobrescribe) ─────
create table levantamientos (
  id                    uuid primary key default gen_random_uuid(),
  espacio               uuid not null references espacios on delete cascade,
  fecha                 date not null,
  levantado_por         text not null check (char_length(levantado_por) between 2 and 120),
  es_control            boolean not null default false,  -- segunda medición independiente
  instrumento           text check (instrumento in ('cinta','laser','gnss_precision','estimado')),
  largo_m               numeric(7,2) check (largo_m > 0),
  ancho_m               numeric(7,2) check (ancho_m > 0),
  area_medida_m2        numeric generated always as (round(largo_m * ancho_m, 1)) stored,
  superficie            text check (superficie in ('grama_natural','grama_sintetica','tierra','concreto','asfalto','madera','sintetico','agua','otra')),
  estado_superficie     smallint check (estado_superficie between 1 and 4),
  iluminacion           text check (iluminacion in ('no_tiene','no_funciona','parcial','completa')),
  cerramiento           text check (cerramiento in ('no_tiene','parcial','completo')),
  techado               boolean,
  graderia_plazas       integer check (graderia_plazas >= 0),
  acceso_silla_ruedas   boolean,
  sanitarios            text check (sanitarios in ('no_tiene','no_funciona','funciona','funciona_accesible')),
  agua_potable          boolean,
  horas_uso_semana      numeric(5,1) check (horas_uso_semana between 0 and 168),
  usuarias_semana       integer check (usuarias_semana >= 0),
  usuarios_semana       integer check (usuarios_semana >= 0),
  uso_fuente            text check (uso_fuente in ('conteo','registro','informante')),
  observaciones         text check (char_length(observaciones) <= 2000),
  created_at            timestamptz not null default now(),
  check ((largo_m is null and ancho_m is null) or instrumento is not null),
  check ((usuarias_semana is null and usuarios_semana is null) or uso_fuente is not null)
);
create index levantamientos_espacio_idx on levantamientos (espacio, fecha desc);
comment on column levantamientos.estado_superficie is
  '1 no se puede usar · 2 se usa con riesgo o limitación · 3 se usa con desgaste menor · 4 sin daños visibles';

create table fotos (
  id             uuid primary key default gen_random_uuid(),
  levantamiento  uuid not null references levantamientos on delete cascade,
  ruta           text not null,
  descripcion    text,
  created_at     timestamptz not null default now()
);
create index fotos_levantamiento_idx on fotos (levantamiento);

-- ── Reglas ──────────────────────────────────────────────────────────────────
create function tocar_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger instalaciones_updated before update on instalaciones for each row execute function tocar_updated_at();
create trigger espacios_updated      before update on espacios      for each row execute function tocar_updated_at();

-- Lo que impide validar una instalación. Vacío = lista para validar.
create function problemas_instalacion(p_id uuid) returns text[]
language sql stable set search_path = public, extensions as $$
  select array_remove(array[
    case when not exists (select 1 from espacios e where e.instalacion = i.id)
      then 'sin_espacios' end,
    case when exists (
        select 1 from espacios e where e.instalacion = i.id
        and not exists (select 1 from levantamientos l where l.espacio = e.id and not l.es_control))
      then 'espacio_sin_levantamiento' end,
    case when d.geom is not null and not st_intersects(d.geom, i.punto)
      then 'punto_fuera_del_distrito' end,
    -- Cinta y polígono deben contar la misma historia (tolerancia: 15 %).
    case when exists (
        select 1 from espacios e
        join lateral (
          select area_medida_m2, instrumento from levantamientos l
          where l.espacio = e.id and not l.es_control order by l.fecha desc, l.created_at desc limit 1
        ) u on true
        where e.instalacion = i.id and u.instrumento <> 'estimado' and e.area_poligono_m2 > 0
          and abs(u.area_medida_m2 - e.area_poligono_m2) > 0.15 * e.area_poligono_m2)
      then 'area_no_coincide' end
  ], null)
  from instalaciones i join distritos d on d.codigo = i.distrito
  where i.id = p_id
$$;

create function exigir_requisitos() returns trigger
language plpgsql set search_path = public, extensions as $$
declare v_problemas text[];
begin
  v_problemas := problemas_instalacion(new.id);
  if cardinality(v_problemas) > 0 then
    raise exception 'No se puede validar "%": %', new.nombre, array_to_string(v_problemas, ', ')
      using errcode = 'check_violation';
  end if;
  return null;
end $$;
-- AFTER, para que la función lea la fila ya escrita (punto y distrito nuevos incluidos).
create trigger instalaciones_validar
  after insert or update of estado_registro, punto, distrito on instalaciones
  for each row when (new.estado_registro = 'validada') execute function exigir_requisitos();
