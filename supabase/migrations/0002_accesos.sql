-- 0002 · Dos puertas de entrada
--   colaborador  → entrega aportes; solo ve los suyos. Nunca escribe en las capas.
--   institucion  → consulta lo validado, dentro del territorio y la vigencia de su suscripción.
--   analista     → equipo: procesa aportes, levanta y valida.
--   admin        → además administra usuarios, organizaciones y suscripciones.
set search_path = public, extensions;

create table organizaciones (
  id      uuid primary key default gen_random_uuid(),
  nombre  text not null unique,
  tipo    text not null check (tipo in ('gobierno_central','municipalidad','federacion','cooperacion','ong','academia','empresa','otra'))
);

create table perfiles (
  usuario       uuid primary key references auth.users on delete cascade,
  nombre        text,
  rol           text not null default 'colaborador' check (rol in ('colaborador','institucion','analista','admin')),
  organizacion  uuid references organizaciones,
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  check (rol <> 'institucion' or organizacion is not null)
);
create index perfiles_organizacion_idx on perfiles (organizacion);

create table suscripciones (
  id              uuid primary key default gen_random_uuid(),
  organizacion    uuid not null references organizaciones on delete cascade,
  -- Países o territorios de cualquier nivel: {sv} es todo el país, {sv.san-miguel} un departamento.
  territorios     text[] not null check (cardinality(territorios) > 0),
  puede_exportar  boolean not null default false,
  inicia          date not null,
  vence           date not null,
  suspendida      boolean not null default false,
  created_at      timestamptz not null default now(),
  check (vence >= inicia)
);
create index suscripciones_organizacion_idx on suscripciones (organizacion);

-- Un código mal escrito no abriría nada, pero dejaría sin servicio a quien pagó.
create function validar_suscripcion() returns trigger language plpgsql set search_path = '' as $$
declare v_malo text;
begin
  select c into v_malo from unnest(new.territorios) c
  where not exists (select 1 from public.paises where codigo = c) and not exists (select 1 from public.territorios where codigo = c) limit 1;
  if found then raise exception 'No existe el territorio «%»', v_malo using errcode = 'foreign_key_violation'; end if;
  return new;
end $$;
create trigger suscripciones_validar before insert or update of territorios on suscripciones for each row execute function validar_suscripcion();

-- Todo registro nuevo entra como colaborador. Subir de rol lo decide un admin.
create function crear_perfil() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (usuario, nombre)
  values (new.id, left(new.raw_user_meta_data ->> 'full_name', 200)) on conflict do nothing;
  return new;
end $$;
create trigger al_registrarse after insert on auth.users for each row execute function crear_perfil();

-- ── Aportes ─────────────────────────────────────────────────────────────────
create table aportes (
  id                uuid primary key default gen_random_uuid(),
  autor             uuid not null default auth.uid() references auth.users,
  clase             text not null default 'nueva' check (clase in ('nueva','correccion')),
  instalacion       uuid references instalaciones on delete set null,
  nombre            text not null check (char_length(nombre) between 3 and 200 and nombre !~ '[[:cntrl:]]'),
  tipo              text not null references tipos_instalacion,
  territorio        text not null references territorios,
  referencia        text check (char_length(referencia) <= 500 and referencia !~ '[[:cntrl:]]'),
  comentario        text check (char_length(comentario) <= 2000),
  estado_percibido  smallint check (estado_percibido between 1 and 4),
  punto             geometry(Point, 4326) not null,
  precision_gps_m   numeric(7,1) check (precision_gps_m >= 0),
  punto_origen      text not null check (punto_origen in ('gps','mapa')),
  alertas           text[] not null default '{}',
  estado            text not null default 'recibido' check (estado in ('recibido','aceptado','rechazado','duplicado')),
  nota_revision     text,
  revisado_por      uuid references auth.users,
  revisado_en       timestamptz,
  created_at        timestamptz not null default now()
);
create index aportes_autor_idx  on aportes (autor, created_at desc);
create index aportes_estado_idx on aportes (estado, created_at);
create index aportes_punto_gix  on aportes using gist (punto);

-- SECURITY DEFINER: el colaborador no ve el inventario, pero hay que comparar contra él.
create function revisar_aporte_nuevo() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if (select count(*) from aportes where autor = new.autor and created_at > now() - interval '1 day') >= 100 then
    raise exception 'Límite diario de aportes alcanzado' using errcode = 'check_violation';
  end if;
  new.estado := 'recibido';
  new.nota_revision := null; new.revisado_por := null; new.revisado_en := null; new.created_at := now();
  new.alertas := array_remove(array[
    case when new.punto_origen = 'gps' and coalesce(new.precision_gps_m, 9999) > 30 then 'gps_impreciso' end,
    case when exists (select 1 from instalaciones i where i.estado_registro <> 'descartada'
           and st_dwithin(i.punto::geography, new.punto::geography, 75)) then 'posible_duplicado' end,
    (select case when l.oficial then 'fuera_del_territorio' else 'fuera_del_limite_provisional' end
       from limites l where l.territorio = new.territorio and not st_intersects(l.geom, new.punto))
  ], null);
  return new;
end $$;
create trigger aportes_ubicacion before insert on aportes for each row execute function validar_ubicacion();
create trigger aportes_revisar before insert on aportes for each row execute function revisar_aporte_nuevo();

-- ── Quién es quién ──────────────────────────────────────────────────────────
create function mi_rol() returns text language sql stable security definer set search_path = '' as $$
  select rol from public.perfiles where usuario = auth.uid() and activo
$$;
create function es_equipo() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.mi_rol() in ('analista','admin'), false)
$$;
create function es_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(public.mi_rol() = 'admin', false)
$$;
-- ¿Mi organización tiene una suscripción vigente que cubra este territorio, por sí mismo o por uno mayor que lo contiene?
create function suscripcion_cubre(p_territorio text, p_exportar boolean default false) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.perfiles p
    join public.suscripciones s on s.organizacion = p.organizacion
    where p.usuario = auth.uid() and p.activo and p.rol = 'institucion'
      and not s.suspendida and current_date between s.inicia and s.vence
      and s.territorios && public.ancestros(p_territorio)
      and (s.puede_exportar or not p_exportar))
$$;

-- El equipo decide qué hacer con un aporte. Aceptar crea una ficha PENDIENTE: falta ir a medir.
create function resolver_aporte(p_aporte uuid, p_decision text, p_nota text default null) returns uuid
language plpgsql set search_path = public, extensions as $$
declare a aportes; v_instalacion uuid;
begin
  if not es_equipo() then raise exception 'Solo el equipo puede resolver aportes' using errcode = 'insufficient_privilege'; end if;
  if p_decision not in ('aceptado','rechazado','duplicado') then raise exception 'Decisión no válida: %', p_decision; end if;
  select * into a from aportes where id = p_aporte for update;
  if not found then raise exception 'Aporte no encontrado'; end if;
  if a.estado <> 'recibido' then raise exception 'El aporte ya fue resuelto (%)', a.estado; end if;
  v_instalacion := a.instalacion;
  if p_decision = 'aceptado' and a.clase = 'nueva' then
    insert into instalaciones (nombre, tipo, territorio, referencia, punto, precision_gps_m, origen)
    values (a.nombre, a.tipo, a.territorio, a.referencia, a.punto, a.precision_gps_m, 'aporte')
    returning id into v_instalacion;
  end if;
  update aportes set estado = p_decision, nota_revision = p_nota, instalacion = v_instalacion,
         revisado_por = auth.uid(), revisado_en = now() where id = p_aporte;
  return v_instalacion;
end $$;

-- ── Permisos y RLS ──────────────────────────────────────────────────────────
create table descargas (
  id          bigint generated always as identity primary key,
  usuario     uuid not null default auth.uid() references auth.users,
  capa        text not null,
  formato     text not null,
  registros   integer not null,
  created_at  timestamptz not null default now()
);

-- Rol para QGIS de escritorio. Sin contraseña ni LOGIN: el usuario real se crea aparte y hereda de este.
do $$ begin create role gis_equipo nologin; exception when duplicate_object then null; end $$;
grant usage on schema public, extensions to gis_equipo;

do $$
declare t text;
begin
  -- Todas las tablas: RLS activa y sin permisos heredados.
  foreach t in array array['paises','territorios','limites','deportes','tipos_instalacion','tipos_espacio',
    'instalaciones','contactos_instalacion','espacios','espacio_deportes','levantamientos','fotos',
    'organizaciones','perfiles','suscripciones','aportes','descargas'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
  -- Catálogos: lectura abierta, escribe el equipo.
  foreach t in array array['paises','territorios','limites','deportes','tipos_instalacion','tipos_espacio'] loop
    execute format('grant select on %I to anon, authenticated', t);
    execute format('grant insert, update on %I to authenticated', t);
    execute format('create policy leer on %I for select to anon, authenticated using (true)', t);
    execute format('create policy equipo_inserta on %I for insert to authenticated with check ((select es_equipo()))', t);
    execute format('create policy equipo_actualiza on %I for update to authenticated using ((select es_equipo())) with check ((select es_equipo()))', t);
  end loop;
  -- Capas: escribe el equipo, borra solo admin.
  foreach t in array array['instalaciones','contactos_instalacion','espacios','espacio_deportes','levantamientos','fotos'] loop
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('create policy equipo_lee on %I for select to authenticated using ((select es_equipo()))', t);
    execute format('create policy equipo_inserta on %I for insert to authenticated with check ((select es_equipo()))', t);
    execute format('create policy equipo_actualiza on %I for update to authenticated using ((select es_equipo())) with check ((select es_equipo()))', t);
    execute format('create policy admin_borra on %I for delete to authenticated using ((select es_admin()))', t);
  end loop;
  -- QGIS de escritorio: capas y catálogos, nunca usuarios ni suscripciones.
  foreach t in array array['paises','territorios','limites','deportes','tipos_instalacion','tipos_espacio',
    'instalaciones','contactos_instalacion','espacios','espacio_deportes','levantamientos','fotos'] loop
    execute format('grant select, insert, update on %I to gis_equipo', t);
    execute format('create policy qgis on %I to gis_equipo using (true) with check (true)', t);
  end loop;
end $$;

create policy institucion_lee on instalaciones for select to authenticated
  using (estado_registro = 'validada' and suscripcion_cubre(territorio));
-- Las capas hijas heredan la visibilidad de la instalación.
create policy institucion_lee on espacios for select to authenticated
  using (exists (select 1 from instalaciones i where i.id = espacios.instalacion));
create policy institucion_lee on espacio_deportes for select to authenticated
  using (exists (select 1 from espacios e where e.id = espacio_deportes.espacio));
create policy institucion_lee on levantamientos for select to authenticated
  using (exists (select 1 from espacios e where e.id = levantamientos.espacio));
-- Quién midió y sus notas se ven solo desde QGIS, con el rol del equipo: son datos de personas y las fichas las leen instituciones.
revoke select on levantamientos from authenticated;
grant select (id, espacio, fecha, es_control, instrumento, largo_m, ancho_m, area_medida_m2, superficie, estado_superficie, iluminacion, cerramiento, techado,
  graderia_plazas, acceso_silla_ruedas, sanitarios, agua_potable, horas_uso_semana, usuarias_semana, usuarios_semana, uso_fuente, created_at) on levantamientos to authenticated;

grant select, insert on aportes to authenticated;
grant update (estado, nota_revision, instalacion, revisado_por, revisado_en) on aportes to authenticated;
create policy leer_propios on aportes for select to authenticated using (autor = (select auth.uid()) or (select es_equipo()));
create policy aportar on aportes for insert to authenticated
  with check (autor = (select auth.uid()) and (select mi_rol()) is not null);
create policy equipo_resuelve on aportes for update to authenticated
  using ((select es_equipo())) with check ((select es_equipo()));

grant select, insert, update on organizaciones, perfiles, suscripciones to authenticated;
create policy leer_propio on perfiles for select to authenticated using (usuario = (select auth.uid()) or (select es_equipo()));
create policy admin_escribe on perfiles for update to authenticated using ((select es_admin())) with check ((select es_admin()));
create policy leer_propia on organizaciones for select to authenticated
  using ((select es_equipo()) or id = (select organizacion from perfiles where usuario = (select auth.uid())));
create policy admin_inserta on organizaciones for insert to authenticated with check ((select es_admin()));
create policy admin_actualiza on organizaciones for update to authenticated using ((select es_admin())) with check ((select es_admin()));
create policy leer_propia on suscripciones for select to authenticated
  using ((select es_equipo()) or organizacion = (select organizacion from perfiles where usuario = (select auth.uid())));
create policy admin_inserta on suscripciones for insert to authenticated with check ((select es_admin()));
create policy admin_actualiza on suscripciones for update to authenticated using ((select es_admin())) with check ((select es_admin()));

grant select, insert on descargas to authenticated;
create policy leer on descargas for select to authenticated using (usuario = (select auth.uid()) or (select es_admin()));
create policy registrar on descargas for insert to authenticated with check (usuario = (select auth.uid()));

revoke execute on function resolver_aporte(uuid, text, text), problemas_instalacion(uuid) from public, anon;
grant  execute on function resolver_aporte(uuid, text, text), problemas_instalacion(uuid) to authenticated;
grant  execute on function problemas_instalacion(uuid) to gis_equipo;
