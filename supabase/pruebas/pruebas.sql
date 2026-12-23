-- Pruebas de reglas y permisos. Todos los datos son FICTICIOS y solo viven en la base de prueba.
\set ON_ERROR_STOP on
set search_path = public, extensions;

create schema prueba;
create function prueba.como(p_usuario uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(p_usuario::text, ''), false); end $$;
create function prueba.espera_error(p_sql text, p_contiene text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then
    if sqlerrm ilike '%' || p_contiene || '%' then return; end if;
    raise exception 'Se esperaba "%" y salió "%"', p_contiene, sqlerrm;
  end;
  raise exception 'Debió fallar y no falló: %', p_sql;
end $$;
grant usage on schema prueba to authenticated, anon, gis_equipo;

-- Personas y suscripciones
insert into auth.users (id) values
 ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003'),
 ('00000000-0000-0000-0000-000000000004'),('00000000-0000-0000-0000-000000000005'),('00000000-0000-0000-0000-000000000006');
do $$ begin assert (select count(*) from perfiles where rol = 'colaborador') = 6, 'todo usuario nuevo es colaborador'; end $$;
insert into organizaciones (id, nombre, tipo) values
 ('10000000-0000-0000-0000-000000000001','PRUEBA San Miguel','municipalidad'),
 ('10000000-0000-0000-0000-000000000002','PRUEBA vencida','ong'),
 ('10000000-0000-0000-0000-000000000003','PRUEBA nacional sin descarga','cooperacion');
insert into suscripciones (organizacion, departamentos, puede_exportar, inicia, vence) values
 ('10000000-0000-0000-0000-000000000001', array['san-miguel'], true,  current_date - 1, current_date + 30),
 ('10000000-0000-0000-0000-000000000002', null,                true,  current_date - 60, current_date - 1),
 ('10000000-0000-0000-0000-000000000003', null,                false, current_date - 1, current_date + 30);
update perfiles set rol = 'admin'    where usuario = '00000000-0000-0000-0000-000000000001';
update perfiles set rol = 'analista' where usuario = '00000000-0000-0000-0000-000000000002';
update perfiles set rol = 'institucion', organizacion = '10000000-0000-0000-0000-000000000001' where usuario = '00000000-0000-0000-0000-000000000004';
update perfiles set rol = 'institucion', organizacion = '10000000-0000-0000-0000-000000000002' where usuario = '00000000-0000-0000-0000-000000000005';
update perfiles set rol = 'institucion', organizacion = '10000000-0000-0000-0000-000000000003' where usuario = '00000000-0000-0000-0000-000000000006';

-- 1. Colaborador: aporta, ve lo suyo y nada más
select prueba.como('00000000-0000-0000-0000-000000000003'); set role authenticated;
insert into aportes (id, nombre, tipo, distrito, punto, precision_gps_m, punto_origen, estado) values
 ('20000000-0000-0000-0000-000000000001','PRUEBA Cancha A','cancha_comunitaria','san-miguel-centro.san-miguel','SRID=4326;POINT(-88.18 13.48)', 8,'gps','aceptado');
do $$ begin
  assert (select estado = 'recibido' and alertas = '{}' from aportes), 'no puede auto-aceptarse';
  assert (select count(*) from instalaciones) = 0;
end $$;
select prueba.espera_error($q$insert into aportes (nombre,tipo,distrito,punto,punto_origen) values ('En Madrid','otro','san-miguel-centro.san-miguel','SRID=4326;POINT(-3.70 40.41)','mapa')$q$, 'aporte_en_rango');
select prueba.espera_error($q$insert into instalaciones (nombre,tipo,distrito,punto) values ('Directo','otro','san-miguel-centro.san-miguel','SRID=4326;POINT(-88.18 13.48)')$q$, 'row-level security');
select prueba.espera_error($q$insert into aportes (autor,nombre,tipo,distrito,punto,punto_origen) values ('00000000-0000-0000-0000-000000000002','Suplantado','otro','san-miguel-centro.san-miguel','SRID=4326;POINT(-88.18 13.48)','mapa')$q$, 'row-level security');
select prueba.espera_error($q$select resolver_aporte('20000000-0000-0000-0000-000000000001','aceptado')$q$, 'Solo el equipo');
select prueba.espera_error($q$select exportar_capa('instalaciones','csv')$q$, 'descarga');
do $$ begin
  update perfiles set rol = 'admin' where usuario = auth.uid();
  assert (select mi_rol()) = 'colaborador', 'no puede subirse de rol';
end $$;
reset role;

-- 2. Equipo: procesa el aporte, mide, y no puede validar a medias
select prueba.como('00000000-0000-0000-0000-000000000002'); set role authenticated;
select resolver_aporte('20000000-0000-0000-0000-000000000001','aceptado','ok') as inst \gset
select prueba.espera_error(format('update instalaciones set estado_registro = ''validada'' where id = %L', :'inst'), 'sin_espacios');
insert into espacios (id, instalacion, nombre, tipo, geom) values ('30000000-0000-0000-0000-000000000001', :'inst', 'PRUEBA Baloncesto', 'baloncesto',
  -- rectángulo de 28 × 15 m trazado en UTM 16N
  st_multi(st_transform(st_makeenvelope(371900, 1490500, 371928, 1490515, 32616), 4326)));
do $$ begin assert (select abs(area_poligono_m2 - 420) < 2 from espacios), 'área elipsoidal ≈ 28×15'; end $$;
insert into espacio_deportes values ('30000000-0000-0000-0000-000000000001','baloncesto',true),('30000000-0000-0000-0000-000000000001','voleibol',false);
select prueba.espera_error(format('update instalaciones set estado_registro = ''validada'' where id = %L', :'inst'), 'espacio_sin_levantamiento');
insert into levantamientos (id, espacio, fecha, levantado_por, instrumento, largo_m, ancho_m, estado_superficie, acceso_silla_ruedas)
 values ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001', current_date, 'PRUEBA', 'cinta', 50, 15, 3, null);
select prueba.espera_error(format('update instalaciones set estado_registro = ''validada'' where id = %L', :'inst'), 'area_no_coincide');
update levantamientos set largo_m = 28;
update instalaciones set estado_registro = 'validada' where id = :'inst';
select prueba.espera_error('insert into levantamientos (espacio,fecha,levantado_por,largo_m,ancho_m) select id, current_date, ''PRUEBA'', 28, 15 from espacios', 'check');
insert into contactos_instalacion values (:'inst', 'PRUEBA Persona', '0000-0000', null);
-- Segunda instalación, en otro departamento y con nombre hostil para CSV/KML
insert into instalaciones (id, nombre, tipo, distrito, punto) values ('50000000-0000-0000-0000-000000000001','=1+1 "X" <b> & Ñ, PRUEBA','estadio','san-salvador-centro.san-salvador','SRID=4326;POINT(-89.2 13.7)');
insert into espacios (id, instalacion, nombre, tipo) values ('30000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001','PRUEBA Campo','campo_futbol');
insert into levantamientos (espacio, fecha, levantado_por) values ('30000000-0000-0000-0000-000000000002', current_date, 'PRUEBA');
update instalaciones set estado_registro = 'validada' where id = '50000000-0000-0000-0000-000000000001';
do $$ begin
  delete from instalaciones; assert (select count(*) from instalaciones) = 2, 'analista no borra';
  assert (select pct_accesible is null and espacios_con_dato_acceso = 0 from indicadores_departamento where codigo = 'san-miguel'), 'sin dato no es 0 %';
  assert (select m2_por_habitante is null from indicadores_departamento where codigo = 'san-miguel'), 'sin tasa si falta territorio';
  assert (select count(*) from indicadores_deporte where departamento_codigo = 'san-miguel') = 2;
end $$;
-- Punto fuera de su distrito, cuando hay límite cargado
begin;
update distritos set geom = st_multi(st_makeenvelope(-88.0,13.4,-87.9,13.5,4326)), geom_fuente = 'PRUEBA' where codigo = 'san-miguel-centro.san-miguel';
select prueba.espera_error(format('update instalaciones set estado_registro = ''validada'' where id = %L', :'inst'), 'punto_fuera_del_distrito');
rollback;
-- Departamento completo: ahora sí hay tasa
begin;
update distritos set avance = 'completo' where municipio like 'san-miguel-%';
do $$ begin assert (select m2_por_habitante is not null and instalaciones_por_10mil > 0 from indicadores_departamento where codigo = 'san-miguel'); end $$;
rollback;
reset role;

-- 3. Institución de San Miguel: solo su territorio, sin datos personales, con descarga
select prueba.como('00000000-0000-0000-0000-000000000004'); set role authenticated;
do $$ begin
  assert (select array_agg(departamento) from capa_instalaciones) = array['San Miguel'], 'solo su departamento';
  assert (select count(*) from capa_espacios) = 1;
  assert (select count(*) from contactos_instalacion) = 0, 'sin contactos';
  assert (select count(*) from aportes) = 0, 'sin aportes ajenos';
  assert (select count(*) from suscripciones) = 1, 'solo su suscripción';
  assert exportar_capa('espacios','geojson')::jsonb #>> '{features,0,properties,departamento}' = 'San Miguel';
  assert jsonb_array_length(exportar_capa('espacios','geojson')::jsonb -> 'features') = 1;
  assert exportar_capa('instalaciones','kml') not like '%0000-0000%', 'la exportación no lleva teléfonos';
end $$;
select prueba.espera_error($q$select exportar_capa('aportes','csv')$q$, 'Capa no disponible');
do $$ begin
  update suscripciones set vence = current_date + 9999; assert (select max(vence) from suscripciones) = current_date + 30, 'no se renueva sola';
end $$;
reset role;
-- Vencida: no ve nada. Nacional sin descarga: ve todo, no exporta.
select prueba.como('00000000-0000-0000-0000-000000000005'); set role authenticated;
do $$ begin assert (select count(*) from capa_instalaciones) = 0, 'vencida no ve'; end $$;
select prueba.espera_error($q$select exportar_capa('espacios','kml')$q$, 'no incluye descarga');
reset role;
select prueba.como('00000000-0000-0000-0000-000000000006'); set role authenticated;
do $$ begin assert (select count(*) from capa_instalaciones) = 2; end $$;
select prueba.espera_error($q$select exportar_capa('espacios','kml')$q$, 'no incluye descarga');
reset role;

-- 4. Público sin cuenta: solo conteos
select prueba.como(null); set role anon;
do $$ begin assert (select sum(instalaciones_validadas) from resumen_publico()) = 2; assert (select count(*) from resumen_publico()) = 14; end $$;
select prueba.espera_error('select * from instalaciones', 'permission denied');
select prueba.espera_error('select * from capa_espacios', 'permission denied');
select prueba.espera_error('select * from perfiles', 'permission denied');
select prueba.espera_error($q$select exportar_capa('espacios','csv')$q$, 'permission denied');
reset role;

-- 5. QGIS de escritorio: edita capas, no toca usuarios ni suscripciones
set role gis_equipo;
do $$ begin assert (select count(*) from capa_espacios) = 2; end $$;
update instalaciones set referencia = 'editado en QGIS' where nombre like 'PRUEBA%';
select prueba.espera_error('select * from suscripciones', 'permission denied');
select prueba.espera_error('select * from perfiles', 'permission denied');
reset role;
-- 6. Duplicado e imprecisión se marcan solos
select prueba.como('00000000-0000-0000-0000-000000000003'); set role authenticated;
insert into aportes (nombre, tipo, distrito, punto, precision_gps_m, punto_origen) values ('PRUEBA Cancha A bis','otro','san-miguel-centro.san-miguel','SRID=4326;POINT(-88.1802 13.4801)', 120,'gps');
do $$ begin assert (select alertas from aportes where nombre like '%bis') = array['gps_impreciso','posible_duplicado']; end $$;
reset role;

-- 7. Aportes sin cuenta: solo el servidor escribe y lee; las reglas viven en la base
create function prueba.aporte(p jsonb default '{}') returns void language sql set search_path = public as $f$
  insert into aportes_publicos (lat, lng, punto_origen, deportes, infraestructura, personas_dia, dias_semana, huella, estado, comentario)
  select coalesce((v->>'lat')::numeric, 13.48), -88.18, 'mapa', array(select jsonb_array_elements_text(v->'deportes')), 'cancha',
         (v->>'personas')::int, (v->>'dias')::smallint, v->>'huella', coalesce(v->>'estado','recibido'), v->>'comentario'
  from (select '{"deportes":["futbol"],"personas":40,"dias":3,"huella":"00000000000000000000000000000001"}'::jsonb || p as v) x
$f$;
grant usage on schema prueba to service_role; grant execute on all functions in schema prueba to anon, authenticated, service_role;
set role anon;
select prueba.espera_error('select prueba.aporte()', 'permission denied');
select prueba.espera_error('select * from aportes_publicos', 'permission denied');
reset role; select prueba.como('00000000-0000-0000-0000-000000000003'); set role authenticated;
select prueba.espera_error('select prueba.aporte()', 'permission denied');
select prueba.espera_error('select * from aportes_publicos', 'permission denied');
reset role; set role service_role;
select prueba.aporte('{"estado":"aceptado"}');
do $$ begin assert (select estado from aportes_publicos) = 'recibido', 'nadie se aprueba solo'; end $$;
select prueba.aporte('{"personas":0,"dias":0}');
select prueba.espera_error($q$select prueba.aporte('{"personas":0}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.aporte('{"lat":40.4}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.aporte('{"personas":-5}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.aporte('{"deportes":["inventado"]}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.aporte('{"deportes":[]}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.aporte('{"huella":"190.86.1.1"}')$q$, 'check constraint');
select prueba.espera_error('update aportes_publicos set personas_dia = 9999', 'permission denied');
select prueba.espera_error('delete from aportes_publicos', 'permission denied');
update aportes_publicos set estado = 'aceptado', revisado_en = now();
select prueba.aporte() from generate_series(1, 18);
select prueba.espera_error('select prueba.aporte()', 'limite_diario');
select prueba.aporte('{"huella":"00000000000000000000000000000002"}');
reset role;

-- 8. Solicitudes de acceso: datos personales, cerradas a toda cuenta
create function prueba.solicitud(p jsonb default '{}') returns void language sql set search_path = public as $f$
  insert into solicitudes_acceso (institucion, tipo, contacto_nombre, contacto_correo, territorio, uso, acepto_en, huella, estado)
  select v->>'institucion', v->>'tipo', 'PRUEBA Persona', v->>'correo', v->>'territorio', v->>'uso', now(), v->>'huella', coalesce(v->>'estado','recibida')
  from (select '{"institucion":"PRUEBA Alcaldía","tipo":"municipalidad","correo":"prueba@example.org","territorio":"San Miguel","uso":"PRUEBA de solicitud","huella":"00000000000000000000000000000001"}'::jsonb || p as v) x
$f$;
grant execute on function prueba.solicitud to anon, authenticated, service_role;
set role anon;
select prueba.espera_error('select prueba.solicitud()', 'permission denied');
select prueba.espera_error('select * from solicitudes_acceso', 'permission denied');
reset role; set role authenticated;
select prueba.espera_error('select prueba.solicitud()', 'permission denied');
select prueba.espera_error('select * from solicitudes_acceso', 'permission denied');
reset role; set role gis_equipo;
select prueba.espera_error('select * from public.solicitudes_acceso', 'permission denied');
reset role; set role service_role;
select prueba.solicitud('{"estado":"aprobada"}');
do $$ begin assert (select estado from solicitudes_acceso) = 'recibida', 'nadie se aprueba solo'; end $$;
select prueba.espera_error($q$select prueba.solicitud('{"correo":"sin-arroba"}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.solicitud('{"correo":"a@b.org, c@d.org"}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.solicitud('{"territorio":"Madrid"}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.solicitud('{"uso":"corto"}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.solicitud('{"tipo":null}')$q$, 'null value');
select prueba.espera_error($q$update solicitudes_acceso set contacto_correo = 'x@y.org'$q$, 'permission denied');
update solicitudes_acceso set estado = 'aprobada', revisado_en = now();
select prueba.solicitud() from generate_series(1, 4);
select prueba.espera_error('select prueba.solicitud()', 'limite_diario');
delete from solicitudes_acceso;
reset role;
\echo TODAS LAS PRUEBAS PASARON
