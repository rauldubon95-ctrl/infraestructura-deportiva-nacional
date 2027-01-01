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
insert into suscripciones (organizacion, territorios, puede_exportar, inicia, vence) values
 ('10000000-0000-0000-0000-000000000001', array['sv.san-miguel'], true,  current_date - 1, current_date + 30),
 ('10000000-0000-0000-0000-000000000002', array['sv'],         true,  current_date - 60, current_date - 1),
 ('10000000-0000-0000-0000-000000000003', array['sv'],         false, current_date - 1, current_date + 30);
update perfiles set rol = 'admin'    where usuario = '00000000-0000-0000-0000-000000000001';
update perfiles set rol = 'analista' where usuario = '00000000-0000-0000-0000-000000000002';
update perfiles set rol = 'institucion', organizacion = '10000000-0000-0000-0000-000000000001' where usuario = '00000000-0000-0000-0000-000000000004';
update perfiles set rol = 'institucion', organizacion = '10000000-0000-0000-0000-000000000002' where usuario = '00000000-0000-0000-0000-000000000005';
update perfiles set rol = 'institucion', organizacion = '10000000-0000-0000-0000-000000000003' where usuario = '00000000-0000-0000-0000-000000000006';

-- 1. Colaborador: aporta, ve lo suyo y nada más
select prueba.como('00000000-0000-0000-0000-000000000003'); set role authenticated;
insert into aportes (id, nombre, tipo, territorio, punto, precision_gps_m, punto_origen, estado) values
 ('20000000-0000-0000-0000-000000000001','PRUEBA Cancha A','cancha_comunitaria','sv.san-miguel.san-miguel-centro.san-miguel','SRID=4326;POINT(-88.18 13.48)', 8,'gps','aceptado');
do $$ begin
  assert (select estado = 'recibido' and alertas = '{}' from aportes), 'no puede auto-aceptarse';
  assert (select count(*) from instalaciones) = 0;
end $$;
select prueba.espera_error($q$insert into aportes (nombre,tipo,territorio,punto,punto_origen) values ('En Madrid','otro','sv.san-miguel.san-miguel-centro.san-miguel','SRID=4326;POINT(-3.70 40.41)','mapa')$q$, 'fuera del país');
select prueba.espera_error($q$insert into instalaciones (nombre,tipo,territorio,punto) values ('Directo','otro','sv.san-miguel.san-miguel-centro.san-miguel','SRID=4326;POINT(-88.18 13.48)')$q$, 'row-level security');
select prueba.espera_error($q$insert into aportes (autor,nombre,tipo,territorio,punto,punto_origen) values ('00000000-0000-0000-0000-000000000002','Suplantado','otro','sv.san-miguel.san-miguel-centro.san-miguel','SRID=4326;POINT(-88.18 13.48)','mapa')$q$, 'row-level security');
select prueba.espera_error($q$select resolver_aporte('20000000-0000-0000-0000-000000000001','aceptado')$q$, 'Solo el equipo');
select prueba.espera_error($q$select exportar_capa('instalaciones','csv','sv')$q$, 'descarga');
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
insert into instalaciones (id, nombre, tipo, territorio, punto) values ('50000000-0000-0000-0000-000000000001','=1+1 "X" <b> & Ñ, PRUEBA','estadio','sv.san-salvador.san-salvador-centro.san-salvador','SRID=4326;POINT(-89.2 13.7)');
insert into espacios (id, instalacion, nombre, tipo) values ('30000000-0000-0000-0000-000000000002','50000000-0000-0000-0000-000000000001','PRUEBA Campo','campo_futbol');
insert into levantamientos (espacio, fecha, levantado_por) values ('30000000-0000-0000-0000-000000000002', current_date, 'PRUEBA');
update instalaciones set estado_registro = 'validada' where id = '50000000-0000-0000-0000-000000000001';
do $$ begin
  delete from instalaciones; assert (select count(*) from instalaciones) = 2, 'analista no borra';
  assert (select pct_accesible is null and espacios_con_dato_acceso = 0 from indicadores_territorio where codigo = 'sv.san-miguel'), 'sin dato no es 0 %';
  assert (select m2_por_habitante is null from indicadores_territorio where codigo = 'sv.san-miguel'), 'sin tasa si falta territorio';
  assert (select count(*) from indicadores_deporte where codigo = 'sv.san-miguel') = 2;
end $$;
-- Punto fuera de su distrito, cuando hay límite cargado
begin;
insert into limites (territorio, geom, fuente, licencia) values ('sv.san-miguel.san-miguel-centro.san-miguel', st_multi(st_makeenvelope(-88.0,13.4,-87.9,13.5,4326)), 'PRUEBA', 'PRUEBA');
update instalaciones set estado_registro = 'validada' where id = :'inst';  -- provisional: no impide validar
insert into aportes (nombre, tipo, territorio, punto, punto_origen) values ('PRUEBA fuera de límite','otro','sv.san-miguel.san-miguel-centro.san-miguel','SRID=4326;POINT(-88.30 13.60)','mapa');
do $$ begin assert (select alertas from aportes where nombre = 'PRUEBA fuera de límite') = array['fuera_del_limite_provisional'], 'el provisional avisa'; end $$;
update limites set oficial = true;
select prueba.espera_error(format('update instalaciones set estado_registro = ''validada'' where id = %L', :'inst'), 'punto_fuera_del_territorio');
rollback;
-- Departamento completo: ahora sí hay tasa
begin;
update territorios set avance = 'completo' where codigo like 'sv.san-miguel.%' and nivel = 3;
do $$ begin assert (select m2_por_habitante is not null and instalaciones_por_10mil > 0 from indicadores_territorio where codigo = 'sv.san-miguel'); end $$;
rollback;
reset role;

-- 3. Institución de San Miguel: solo su territorio, sin datos personales, con descarga
select prueba.como('00000000-0000-0000-0000-000000000004'); set role authenticated;
do $$ begin
  assert (select array_agg(nivel_1) from capa_instalaciones) = array['San Miguel'], 'solo su departamento';
  assert (select count(*) from capa_espacios) = 1;
  assert (select count(*) from contactos_instalacion) = 0, 'sin contactos';
  assert (select count(*) from aportes) = 0, 'sin aportes ajenos';
  assert (select count(*) from suscripciones) = 1, 'solo su suscripción';
  assert exportar_capa('espacios','geojson','sv')::jsonb #>> '{features,0,properties,departamento}' = 'San Miguel';
  assert jsonb_array_length(exportar_capa('espacios','geojson','sv')::jsonb -> 'features') = 1;
  assert exportar_capa('instalaciones','kml','sv') not like '%0000-0000%', 'la exportación no lleva teléfonos';
end $$;
select prueba.espera_error($q$select exportar_capa('aportes','csv','sv')$q$, 'Capa no disponible');
do $$ begin
  update suscripciones set vence = current_date + 9999; assert (select max(vence) from suscripciones) = current_date + 30, 'no se renueva sola';
end $$;
reset role;
-- Vencida: no ve nada. Nacional sin descarga: ve todo, no exporta.
select prueba.como('00000000-0000-0000-0000-000000000005'); set role authenticated;
do $$ begin assert (select count(*) from capa_instalaciones) = 0, 'vencida no ve'; end $$;
select prueba.espera_error($q$select exportar_capa('espacios','kml','sv')$q$, 'no incluye descarga');
reset role;
select prueba.como('00000000-0000-0000-0000-000000000006'); set role authenticated;
do $$ begin assert (select count(*) from capa_instalaciones) = 2; end $$;
select prueba.espera_error($q$select exportar_capa('espacios','kml','sv')$q$, 'no incluye descarga');
reset role;

-- 4. Público sin cuenta: solo conteos
select prueba.como(null); set role anon;
do $$ begin assert (select sum(instalaciones_validadas) from resumen_publico('sv')) = 2; assert (select count(*) from resumen_publico('sv')) = 14; end $$;
select prueba.espera_error('select * from instalaciones', 'permission denied');
select prueba.espera_error('select * from capa_espacios', 'permission denied');
select prueba.espera_error('select * from perfiles', 'permission denied');
select prueba.espera_error($q$select exportar_capa('espacios','csv','sv')$q$, 'permission denied');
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
insert into aportes (nombre, tipo, territorio, punto, precision_gps_m, punto_origen) values ('PRUEBA Cancha A bis','otro','sv.san-miguel.san-miguel-centro.san-miguel','SRID=4326;POINT(-88.1802 13.4801)', 120,'gps');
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

-- 7b. Detalles de la instalación (0007): opcionales, completos y dentro de rango
create function prueba.detalle(p jsonb) returns void language sql set search_path = public as $f$
  insert into aportes_publicos (lat, lng, punto_origen, precision_gps_m, deportes, infraestructura, personas_dia, dias_semana, huella,
                                conoce, gps_a_m, dentro_de, cantidad, superficie, techada, luz, largo_m, ancho_m, medida_como)
  select 13.48, -88.18, coalesce(p->>'origen', 'mapa'), (p->>'precision')::numeric, array['futbol'], 'cancha', 10, 2, '00000000000000000000000000000003',
         p->>'conoce', (p->>'gps_a_m')::int, p->>'dentro_de', (p->>'cantidad')::smallint, p->>'superficie', (p->>'techada')::boolean, p->>'luz',
         (p->>'largo')::numeric, (p->>'ancho')::numeric, p->>'como'
$f$;
grant execute on function prueba.detalle to service_role;
set role service_role;
select prueba.detalle('{}');
select prueba.detalle('{"conoce":"practica","dentro_de":"universidad","cantidad":2,"superficie":"grama","techada":false,"luz":"no_hay","largo":100.5,"ancho":64,"como":"pasos","gps_a_m":40,"precision":12}');
select prueba.espera_error($q$select prueba.detalle('{"largo":100}')$q$, 'aportes_medida_completa');
select prueba.espera_error($q$select prueba.detalle('{"largo":100,"ancho":60}')$q$, 'aportes_medida_completa');
select prueba.espera_error($q$select prueba.detalle('{"largo":60,"ancho":100,"como":"cinta"}')$q$, 'aportes_largo_mayor');
select prueba.espera_error($q$select prueba.detalle('{"largo":600,"ancho":100,"como":"cinta"}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.detalle('{"gps_a_m":40}')$q$, 'aportes_gps_con_precision');
select prueba.espera_error($q$select prueba.detalle('{"gps_a_m":40,"precision":5,"origen":"gps"}')$q$, 'aportes_gps_con_precision');
select prueba.espera_error($q$select prueba.detalle('{"cantidad":0}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.detalle('{"superficie":"mármol"}')$q$, 'check constraint');
select prueba.espera_error($q$select prueba.detalle('{"dentro_de":"mi casa"}')$q$, 'check constraint');
select prueba.espera_error('update aportes_publicos set largo_m = 1', 'permission denied');
reset role; set role anon;
select prueba.espera_error($q$select prueba.detalle('{}')$q$, 'permission denied');
reset role;

-- 7c. Cuenta del colaborador (0008): la clave es la única puerta y solo abre lo propio
create function prueba.clave(n int) returns text language sql as $$ select lpad(n::text, 64, '0') $$;
create function prueba.con_cuenta(p_clave text, p_estado text default 'recibido') returns uuid language plpgsql set search_path = public as $f$
declare v uuid;
begin
  insert into aportes_publicos (lat, lng, punto_origen, deportes, infraestructura, personas_dia, dias_semana, huella, colaborador)
  values (13.48, -88.18, 'mapa', array['futbol'], 'cancha', 10, 2, '00000000000000000000000000000009', cuenta_id(p_clave)) returning id into v;
  update aportes_publicos set estado = p_estado where id = v;
  return v;
end $f$;
grant execute on function prueba.clave, prueba.con_cuenta to anon, authenticated, gis_equipo, service_role;
do $$ begin
  assert (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'cuenta\_%') = 8, 'si se agrega una función, agregarla también a estas pruebas';
end $$;
do $$
declare r text; f text;
begin
  foreach r in array array['anon','authenticated','gis_equipo'] loop
    execute format('set local role %I', r);
    foreach f in array array['cuenta_id(prueba.clave(1))','cuenta_ver(prueba.clave(1))','cuenta_borrar(prueba.clave(1))','cuenta_clave(prueba.clave(1),prueba.clave(2))',
      $q$cuenta_crear(prueba.clave(1),'2026-12-28','x')$q$,$q$cuenta_perfil(prueba.clave(1),'{}')$q$,$q$cuenta_vincular(prueba.clave(1),'{}')$q$,'cuenta_retirar(prueba.clave(1),gen_random_uuid())'] loop
      perform prueba.espera_error('select public.' || f, 'permission denied');
    end loop;
    perform prueba.espera_error('select * from public.colaboradores', 'permission denied');
    reset role;
  end loop;
end $$;
set role service_role;
select prueba.espera_error('select * from colaboradores', 'permission denied');
select prueba.espera_error('delete from colaboradores', 'permission denied');
select cuenta_crear(prueba.clave(n), '2026-12-28', '00000000000000000000000000000001') from generate_series(1, 2) n;
select prueba.espera_error($q$select cuenta_crear(prueba.clave(1), '2026-12-28', '00000000000000000000000000000001')$q$, 'duplicate key');
select prueba.espera_error($q$select cuenta_crear(prueba.clave(3), null, '00000000000000000000000000000001')$q$, 'null value');
select prueba.espera_error($q$select cuenta_crear('ABCD-EFGH', '2026-12-28', '00000000000000000000000000000001')$q$, 'check constraint');
do $$ begin
  assert cuenta_perfil(prueba.clave(1), '{"deportes":["futbol"],"quisiera":["natacion"],"barreras":["lejos"],"dias_semana":3,"edad":"25-34","sexo":"mujer","municipio":"sv.san-miguel.san-miguel-centro"}');
  assert not cuenta_perfil(prueba.clave(9), '{"edad":"60+"}'), 'una clave que no existe no cambia nada';
  assert cuenta_ver(prueba.clave(1)) -> 'perfil' ->> 'edad' = '25-34' and cuenta_ver(prueba.clave(2)) -> 'perfil' ->> 'edad' is null, 'cada quien ve lo suyo';
  assert cuenta_ver(prueba.clave(9)) is null and cuenta_ver(null) is null;
  assert cuenta_perfil(prueba.clave(1), '{"id":"00000000-0000-0000-0000-000000000009","consentimiento":"1999-01-01","deportes":["futbol"]}');
  assert cuenta_ver(prueba.clave(1)) ->> 'consentimiento' = '2026-12-28', 'por el perfil no se cambia lo que aceptó';
  assert cuenta_ver(prueba.clave(1)) -> 'perfil' ->> 'edad' is null, 'lo que se deja en blanco se borra';
end $$;
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"deportes":["inventado"]}')$q$, 'check constraint');
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"quisiera":["inventado"]}')$q$, 'check constraint');
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"quisiera":[null]}')$q$, 'check constraint');
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"deportes":[]}')$q$, 'check constraint');
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"dias_semana":8}')$q$, 'check constraint');
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"edad":"15-17"}')$q$, 'check constraint');
select prueba.espera_error($q$select cuenta_perfil(prueba.clave(1), '{"municipio":"sv.san-miguel.san-miguel-centro.quelepa"}')$q$, 'check constraint');
do $$
declare propio uuid := prueba.con_cuenta(prueba.clave(1)); aceptado uuid := prueba.con_cuenta(prueba.clave(1), 'aceptado'); ajeno uuid := prueba.con_cuenta(prueba.clave(2)); suelto uuid := prueba.con_cuenta(null);
begin
  assert jsonb_array_length(cuenta_ver(prueba.clave(1)) -> 'aportes') = 2 and jsonb_array_length(cuenta_ver(prueba.clave(2)) -> 'aportes') = 1, 'solo los propios';
  assert cuenta_ver(prueba.clave(1))::text not like '%huella%' and cuenta_ver(prueba.clave(1))::text not like '%"colaborador"%' and cuenta_ver(prueba.clave(1))::text not like '%"clave"%';
  assert not cuenta_retirar(prueba.clave(1), ajeno), 'no se retira lo ajeno';
  assert not cuenta_retirar(prueba.clave(1), aceptado), 'ni lo que ya se revisó';
  assert not cuenta_retirar(prueba.clave(9), suelto) and not cuenta_retirar(null, suelto), 'sin cuenta no se borra nada';
  assert cuenta_retirar(prueba.clave(1), propio);
  assert cuenta_vincular(prueba.clave(2), array[suelto, aceptado]) = 1, 'solo se suma lo que no es de nadie';
  assert cuenta_vincular(prueba.clave(9), array[prueba.con_cuenta(null)]) = 0;
  assert cuenta_clave(prueba.clave(1), prueba.clave(4));
  assert cuenta_ver(prueba.clave(1)) is null and cuenta_ver(prueba.clave(4)) is not null, 'la clave anterior deja de servir';
  assert cuenta_borrar(prueba.clave(4)) and not cuenta_borrar(prueba.clave(4));
  assert (select colaborador is null and estado = 'aceptado' from aportes_publicos where id = aceptado), 'el aporte queda, sin dueño';
end $$;
select prueba.espera_error($q$update aportes_publicos set colaborador = null$q$, 'permission denied');
select prueba.espera_error($q$select cuenta_clave(prueba.clave(2), 'corta')$q$, 'check constraint');
select cuenta_crear(prueba.clave(100 + n), '2026-12-28', '00000000000000000000000000000001') from generate_series(1, 19) n;
select prueba.espera_error($q$select cuenta_crear(prueba.clave(200), '2026-12-28', '00000000000000000000000000000001')$q$, 'limite_diario');
select cuenta_crear(prueba.clave(200), '2026-12-28', '00000000000000000000000000000002');
reset role;
-- Pasado un día ya no se puede sumar un aporte suelto
do $$ declare v uuid := prueba.con_cuenta(null); begin
  update aportes_publicos set created_at = now() - interval '25 hours' where id = v;
  assert cuenta_vincular(prueba.clave(200), array[v]) = 0;
end $$;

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

-- 8b. Cuenta de institución (0009): nace al aprobar, se abre una vez con el enlace y se cierra cuando el equipo lo decide
\o /dev/null
do $$ begin
  assert (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname ~ '^institucion(es)?_') = 10, 'si se agrega una función, agregarla también a estas pruebas';
end $$;
do $$
declare r text; f text;
begin
  foreach r in array array['anon','authenticated','gis_equipo'] loop
    execute format('set local role %I', r);
    foreach f in array array['instituciones_lista()','institucion_invitar(gen_random_uuid(),prueba.clave(1))',$q$institucion_aprobar(gen_random_uuid(),'sv',current_date,prueba.clave(1))$q$,
      $q$institucion_ajustar(gen_random_uuid(),'sv',current_date,false)$q$,'institucion_borrar(gen_random_uuid())','institucion_invitacion(prueba.clave(1))',
      'institucion_canjear(prueba.clave(1),prueba.clave(2))','institucion_ver(prueba.clave(1))','institucion_clave(prueba.clave(1),prueba.clave(2))'] loop
      perform prueba.espera_error('select public.' || f, 'permission denied');
    end loop;
    perform prueba.espera_error('select * from public.instituciones', 'permission denied');
    reset role;
  end loop;
end $$;
set role service_role;
select prueba.espera_error('select * from instituciones', 'permission denied');
select prueba.espera_error($q$update instituciones set suspendida = false$q$, 'permission denied');
select prueba.espera_error($q$insert into instituciones (nombre, territorio, vence) values ('PRUEBA', 'sv', current_date)$q$, 'permission denied');
select prueba.solicitud(jsonb_build_object('institucion', 'PRUEBA ' || n, 'huella', '00000000000000000000000000000003')) from generate_series(1, 4) n;
create function pg_temp.sol(n int) returns uuid language sql as $$ select id from public.solicitudes_acceso where institucion = 'PRUEBA ' || n $$;
create function pg_temp.cuenta(n int) returns jsonb language sql as $$ select c from jsonb_array_elements(public.instituciones_lista()) c where c ->> 'nombre' = 'PRUEBA ' || n $$;
create function pg_temp.ajustar(n int, p_vence date, p_suspendida boolean) returns boolean language sql as $$ select public.institucion_ajustar((pg_temp.cuenta(n) ->> 'id')::uuid, 'sv.san-miguel', p_vence, p_suspendida) $$;
do $$
declare v jsonb;
begin
  v := institucion_aprobar(pg_temp.sol(1), 'sv.san-miguel', current_date + 30, prueba.clave(1));
  assert v ->> 'nombre' = 'PRUEBA 1' and v ->> 'contacto_correo' = 'prueba@example.org' and (v ->> 'invitacion_vence')::timestamptz between now() + interval '6 days' and now() + interval '8 days';
  assert (select estado = 'aprobada' and revisado_en is not null from solicitudes_acceso where id = pg_temp.sol(1)), 'la solicitud queda aprobada';
  assert pg_temp.cuenta(1) ->> 'estado' = 'sin_abrir' and pg_temp.cuenta(1)::text !~ '[0-9a-f]{64}', 'la lista no muestra resúmenes de claves ni de enlaces';
  assert institucion_aprobar(gen_random_uuid(), 'sv', current_date + 30, prueba.clave(9)) is null, 'sin solicitud no hay cuenta';
  update solicitudes_acceso set estado = 'rechazada' where id = pg_temp.sol(4);
  assert institucion_aprobar(pg_temp.sol(4), 'sv', current_date + 30, prueba.clave(9)) is null, 'una rechazada no se aprueba de rebote';
  assert institucion_invitacion(prueba.clave(1)) ->> 'territorio' = 'sv.san-miguel' and institucion_invitacion(prueba.clave(1)) is not null, 'mirar no gasta el enlace';
  assert institucion_ver(prueba.clave(1)) is null, 'el enlace no es una clave';
  assert institucion_invitacion(prueba.clave(9)) is null and institucion_invitacion(null) is null and institucion_ver(null) is null;
  assert not institucion_canjear(prueba.clave(9), prueba.clave(11)) and not institucion_canjear(null, prueba.clave(11)) and not institucion_canjear(prueba.clave(1), null);
  assert institucion_canjear(prueba.clave(1), prueba.clave(11));
end $$;
do $$ begin
  assert not institucion_canjear(prueba.clave(1), prueba.clave(12)) and institucion_invitacion(prueba.clave(1)) is null, 'el enlace sirve una sola vez';
  assert institucion_ver(prueba.clave(11)) = jsonb_build_object('nombre', 'PRUEBA 1', 'territorio', 'sv.san-miguel', 'vence', current_date + 30, 'estado', 'activa'), 'la institución ve su cuenta y nada más';
  assert institucion_ver(prueba.clave(12)) is null;
  assert institucion_clave(prueba.clave(11), prueba.clave(13)) and not institucion_clave(prueba.clave(99), prueba.clave(14)) and not institucion_clave(prueba.clave(13), null);
end $$;
do $$ begin assert institucion_ver(prueba.clave(11)) is null and institucion_ver(prueba.clave(13)) is not null, 'la clave anterior deja de servir'; end $$;
select prueba.espera_error($q$select institucion_aprobar(pg_temp.sol(1), 'sv', current_date + 30, prueba.clave(8))$q$, 'duplicate key');
select prueba.espera_error($q$select institucion_aprobar(pg_temp.sol(2), 'San Miguel', current_date + 30, prueba.clave(8))$q$, 'check constraint');
select prueba.espera_error($q$select institucion_aprobar(pg_temp.sol(2), 'sv', null, prueba.clave(8))$q$, 'null value');
select prueba.espera_error($q$select institucion_aprobar(pg_temp.sol(2), 'sv', current_date, 'corto')$q$, 'check constraint');
do $$ begin assert (select estado from solicitudes_acceso where id = pg_temp.sol(2)) = 'recibida', 'si la cuenta falla, la solicitud no queda aprobada a medias'; end $$;
select prueba.espera_error($q$update solicitudes_acceso set estado = 'recibida' where id = pg_temp.sol(1)$q$, 'tiene_cuenta');
select prueba.espera_error($q$update solicitudes_acceso set estado = 'rechazada' where id = pg_temp.sol(1)$q$, 'tiene_cuenta');
update solicitudes_acceso set estado = 'recibida' where id = pg_temp.sol(4);
-- Vencida, suspendida, reactivada
select pg_temp.ajustar(1, current_date - 2, false);
do $$ begin assert institucion_ver(prueba.clave(13)) ->> 'estado' = 'vencida' and not institucion_clave(prueba.clave(13), prueba.clave(15)); end $$;
select pg_temp.ajustar(1, current_date + 30, true);
do $$ begin assert institucion_ver(prueba.clave(13)) ->> 'estado' = 'suspendida' and not institucion_clave(prueba.clave(13), prueba.clave(15)); end $$;
select pg_temp.ajustar(1, (now() at time zone 'Etc/GMT+12')::date, false);
do $$ begin assert institucion_ver(prueba.clave(13)) ->> 'estado' = 'activa', 'el día en que vence todavía sirve'; end $$;
-- Un enlace nuevo deja sin efecto la clave y el enlace anteriores
select institucion_invitar((pg_temp.cuenta(1) ->> 'id')::uuid, prueba.clave(2));
do $$ begin assert institucion_ver(prueba.clave(13)) is null and pg_temp.cuenta(1) ->> 'estado' = 'sin_abrir'; end $$;
select institucion_invitar((pg_temp.cuenta(1) ->> 'id')::uuid, prueba.clave(3));
do $$ begin
  assert institucion_invitacion(prueba.clave(2)) is null and not institucion_canjear(prueba.clave(2), prueba.clave(16)), 'el enlace anterior queda anulado';
  assert institucion_invitar(gen_random_uuid(), prueba.clave(4)) is null and not pg_temp.ajustar(9, current_date, false);
end $$;
select pg_temp.ajustar(1, current_date + 30, true);
do $$ begin assert institucion_invitacion(prueba.clave(3)) is null and not institucion_canjear(prueba.clave(3), prueba.clave(16)), 'con la cuenta suspendida el enlace no abre'; end $$;
select pg_temp.ajustar(1, current_date + 30, false);
reset role;
update instituciones set invitacion_vence = now() - interval '1 minute';
set role service_role;
do $$ begin
  assert pg_temp.cuenta(1) ->> 'estado' = 'enlace_vencido' and institucion_invitacion(prueba.clave(3)) is null and not institucion_canjear(prueba.clave(3), prueba.clave(16)), 'un enlace vencido no abre';
end $$;
-- Borrar los datos de la persona no cierra la cuenta; borrar la cuenta sí
delete from solicitudes_acceso where institucion = 'PRUEBA 1';
do $$ begin
  assert pg_temp.cuenta(1) ->> 'contacto_correo' is null and pg_temp.cuenta(1) is not null;
  assert institucion_borrar((pg_temp.cuenta(1) ->> 'id')::uuid) and not institucion_borrar(gen_random_uuid());
end $$;
do $$ begin assert instituciones_lista() = '[]'; end $$;
delete from solicitudes_acceso;
reset role;
\o

-- 8c. Tope de intentos de entrada (0010): cuenta, se vence solo y no guarda nada de más
\o /dev/null
set role service_role;
do $$
declare yo text := '000000000000000000000000000000aa'; otro text := '000000000000000000000000000000bb';
begin
  for i in 1..8 loop assert not intento_excedido(yo, 8), 'los primeros 8 pasan'; end loop;
  assert intento_excedido(yo, 8) and intento_excedido(yo, 8), 'del noveno en adelante, no';
  assert not intento_excedido(otro, 8), 'lo de una conexión no frena a otra';
  perform intento_olvidar(yo);
  assert not intento_excedido(yo, 1), 'quien entró bien empieza de cero';
end $$;
select prueba.espera_error($q$select intento_excedido('190.86.1.1', 8)$q$, 'check constraint');
reset role;
update intentos set desde = now() - interval '16 minutes', cuantos = 99;
set role service_role;
do $$ begin assert not intento_excedido('000000000000000000000000000000aa', 1), 'a los 15 minutos se vence'; end $$;
reset role;
do $$ begin assert (select count(*) from intentos) = 1, 'lo vencido se borra'; end $$;
\o

-- 9. Territorio: catálogo completo, jerarquía protegida
do $$ begin
  assert (select count(*) from territorios where nivel = 3 and poblacion is not null) = 262, '262 de 262 con población';
  assert (select bool_and(poblacion_tipo = 'censo' and poblacion_fuente = 'Censo 2024 (BCR)') from territorios), 'los tres niveles salen del censo y lo dicen';
  assert (select sum(poblacion) from territorios where nivel = 1) = 5922921, 'suma de los departamentos en el censo';
  assert not exists (select 1 from territorios p join lateral (select sum(poblacion) as n from territorios h where h.padre = p.codigo) h on true
                     where h.n is not null and h.n <> p.poblacion), 'cada territorio suma lo que suman sus partes';
  assert (select count(distinct nombre) from ubicaciones where pais = 'sv') = 262, 'ningún nombre de la lista se repite';
  assert ruta_territorio('sv.san-miguel.san-miguel-centro.quelepa') = array['San Miguel','San Miguel Centro','Quelepa'];
end $$;
select prueba.espera_error($q$insert into territorios (codigo,pais,nivel,padre,nombre) values ('sv.x.y','sv',2,'sv.x','Huérfano')$q$, 'foreign key');
select prueba.espera_error($q$insert into territorios (codigo,pais,nivel,padre,nombre) values ('sv.otro.y','sv',2,'sv.san-miguel','Código que no es la ruta')$q$, 'check constraint');
select prueba.espera_error($q$insert into territorios (codigo,pais,nivel,nombre) values ('sv.sin-padre','sv',2,'Sin padre')$q$, 'check constraint');
select prueba.espera_error($q$insert into territorios (codigo,pais,nivel,nombre,poblacion) values ('sv.sin-fuente','sv',1,'Sin fuente',10)$q$, 'check constraint');
select prueba.espera_error($q$insert into territorios (codigo,pais,nivel,nombre,poblacion,poblacion_tipo,poblacion_fuente) values ('sv.a-ojo','sv',1,'A ojo',10,'aproximada','Nadie')$q$, 'check constraint');
select prueba.espera_error($q$insert into suscripciones (organizacion,territorios,inicia,vence) values ('10000000-0000-0000-0000-000000000001',array['sv.san-migel'],current_date,current_date)$q$, 'No existe el territorio');

-- 10. Otro país, FICTICIO y con dos niveles, sin tocar el esquema
insert into paises values ('zz','PRUEBA País', array['Provincia','Cantón'], st_makeenvelope(10,40,12,42,4326));
insert into territorios (codigo, pais, nivel, padre, nombre) values ('zz.norte','zz',1,null,'Norte'), ('zz.norte.lago','zz',2,'zz.norte','Lago');
select prueba.espera_error($q$insert into territorios (codigo,pais,nivel,padre,nombre) values ('sv.san-miguel.lago','zz',2,'sv.san-miguel','Padre de otro país')$q$, 'constraint');
select prueba.como('00000000-0000-0000-0000-000000000002'); set role authenticated;
select prueba.espera_error($q$insert into instalaciones (nombre,tipo,territorio,punto) values ('En la provincia','otro','zz.norte','SRID=4326;POINT(11 41)')$q$, 'Indique el cantón');
select prueba.espera_error($q$insert into instalaciones (nombre,tipo,territorio,punto) values ('En otro país','otro','zz.norte.lago','SRID=4326;POINT(-88.18 13.48)')$q$, 'fuera del país');
insert into instalaciones (id,nombre,tipo,territorio,punto) values ('50000000-0000-0000-0000-000000000002','PRUEBA Lago','otro','zz.norte.lago','SRID=4326;POINT(11 41)');
insert into espacios (id,instalacion,nombre,tipo) values ('30000000-0000-0000-0000-000000000003','50000000-0000-0000-0000-000000000002','PRUEBA Cancha','otro');
insert into levantamientos (espacio,fecha,levantado_por) values ('30000000-0000-0000-0000-000000000003',current_date,'PRUEBA');
update instalaciones set estado_registro = 'validada' where id = '50000000-0000-0000-0000-000000000002';
do $$ begin
  assert exportar_capa('instalaciones','csv','zz') ~ '^id,nombre,tipo,provincia,cantón,territorio_codigo,', 'columnas con los niveles de ese país';
  assert exportar_capa('instalaciones','csv','sv') ~ '^id,nombre,tipo,departamento,municipio,distrito,territorio_codigo,';
  assert exportar_capa('instalaciones','csv','sv') not like '%PRUEBA Lago%', 'un país no se mezcla con otro';
  assert jsonb_array_length(exportar_capa('espacios','geojson','sv.san-miguel.san-miguel-centro')::jsonb -> 'features') = 1, 'se exporta por cualquier nivel';
  assert (select array_agg(instalaciones order by nivel) from indicadores_territorio where codigo = any (ancestros('zz.norte.lago'))) = array[1,1]::bigint[];
  assert (select m2_por_habitante is null from indicadores_territorio where codigo = 'zz.norte'), 'sin población no hay tasa';
end $$;
select prueba.espera_error($q$select exportar_capa('espacios','csv','sv.no-existe')$q$, 'No existe el territorio');
reset role;
-- La suscripción nacional de El Salvador no abre el otro país; la municipal no abre el resto del departamento
select prueba.como('00000000-0000-0000-0000-000000000006'); set role authenticated;
do $$ begin
  assert (select count(*) from capa_instalaciones) = 2 and not exists (select 1 from capa_instalaciones where territorio_codigo like 'zz.%');
  assert not exists (select 1 from indicadores_territorio where pais = 'zz') and (select count(*) from indicadores_territorio) = 320;
end $$;
reset role;
update suscripciones set territorios = array['sv.san-miguel.san-miguel-oeste'] where organizacion = '10000000-0000-0000-0000-000000000001';
select prueba.como('00000000-0000-0000-0000-000000000004'); set role authenticated;
do $$ begin
  assert (select count(*) from capa_instalaciones) = 0 and (select count(*) from capa_espacios) = 0, 'la ficha es de otro municipio';
  assert (select count(*) from indicadores_territorio) = 7, 'su municipio y sus 6 distritos; lo ajeno no sale con ceros';
  assert (select count(*) from indicadores_deporte) = 0;
end $$;
reset role;
update suscripciones set territorios = array['sv.san-miguel.san-miguel-centro'] where organizacion = '10000000-0000-0000-0000-000000000001';
select prueba.como('00000000-0000-0000-0000-000000000004'); set role authenticated;
do $$ begin assert (select count(*) from capa_instalaciones) = 1; end $$;
reset role;
set role gis_equipo;
do $$ begin assert (select count(*) from indicadores_territorio) = 322, 'QGIS del equipo ve todos'; end $$;
reset role;
set role anon;
select prueba.espera_error('select * from indicadores_territorio', 'permission denied');
do $$ begin assert (select sum(territorios) from resumen_publico('sv')) = 262 and (select count(*) from resumen_publico('zz')) = 1; end $$;
select prueba.espera_error($q$insert into limites (territorio,geom,fuente,licencia) select 'zz.norte', st_multi(caja), 'x', 'x' from paises where codigo = 'zz'$q$, 'permission denied');
reset role;

-- 11. La matriz completa: quién puede qué en cada tabla, y un valor malo por cada regla de datos.
-- aflojar.py rompe las reglas de la base una por una y confirma que algo de este archivo lo nota.
\o /dev/null
-- Una fila por tabla; letras: lee, inserta, actualiza, borra
do $$
declare v text;
begin
  with real as (
    select c.relname::text as tabla, r.rol, concat(case when has_table_privilege(r.rol, c.oid, 'select') then 'l' end, case when has_table_privilege(r.rol, c.oid, 'insert') then 'i' end,
           case when has_table_privilege(r.rol, c.oid, 'update') then 'a' end, case when has_table_privilege(r.rol, c.oid, 'delete') then 'b' end) as puede
    from pg_class c, unnest(array['anon','authenticated','gis_equipo','service_role']) r (rol)
    where c.relkind in ('r','v','m','p','f') and c.relnamespace = 'public'::regnamespace
  ), debe (tabla, anon, authenticated, gis_equipo, service_role) as (values
    ('paises','l','lia','lia','liab'), ('territorios','l','lia','lia','liab'), ('limites','l','lia','lia','liab'), ('deportes','l','lia','lia','liab'),
    ('tipos_instalacion','l','lia','lia','liab'), ('tipos_espacio','l','lia','lia','liab'), ('ubicaciones','l','l','l','liab'),
    ('instalaciones','','liab','lia','liab'), ('contactos_instalacion','','liab','lia','liab'), ('espacios','','liab','lia','liab'), ('espacio_deportes','','liab','lia','liab'),
    ('levantamientos','','iab','lia','liab'), ('fotos','','liab','lia','liab'),
    ('capa_instalaciones','','l','l','liab'), ('capa_espacios','','l','l','liab'), ('indicadores_territorio','','l','l','liab'), ('indicadores_deporte','','l','l','liab'),
    ('organizaciones','','lia','','liab'), ('perfiles','','lia','','liab'), ('suscripciones','','lia','','liab'), ('aportes','','li','','liab'), ('descargas','','li','','liab'),
    ('aportes_publicos','','','','li'), ('solicitudes_acceso','','','','lib'), ('colaboradores','','','',''), ('instituciones','','','',''), ('intentos','','','','')
  ), d as (select tabla, rol, puede from debe, lateral (values ('anon',anon), ('authenticated',authenticated), ('gis_equipo',gis_equipo), ('service_role',service_role)) x (rol, puede))
  select string_agg(format('%s en %s: puede «%s», debe «%s»', rol, tabla, real.puede, d.puede), '; ') into v
  from real full join d using (tabla, rol) where real.puede is distinct from d.puede;
  assert v is null, v;
  -- Por columnas: lo único que se abre en una tabla que no se abre entera
  select string_agg(distinct format('%s %s %s', a.rol, a.puede, a.tabla || '.' || a.columna), ', ') into v from (
    select grantee as rol, privilege_type as puede, table_name as tabla, column_name as columna from information_schema.column_privileges
    where table_schema = 'public' and grantee in ('anon','authenticated','gis_equipo','service_role')
      and not has_table_privilege(grantee, format('public.%I', table_name), privilege_type) and privilege_type <> 'REFERENCES') a
  where (a.rol, a.puede, a.tabla) not in (('authenticated','UPDATE','aportes'), ('authenticated','SELECT','levantamientos'), ('service_role','UPDATE','aportes_publicos'), ('service_role','UPDATE','solicitudes_acceso'))
     or a.columna in ('levantado_por', 'observaciones', 'comentario', 'contacto_correo', 'personas_dia', 'autor');
  assert v is null, 'columnas abiertas de más: ' || v;
  select string_agg(relname, ', ') into v from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace and not relrowsecurity;
  assert v is null, 'sin RLS: ' || v;
  select string_agg(relname, ', ') into v from pg_class where relkind = 'v' and relnamespace = 'public'::regnamespace and not coalesce(reloptions @> array['security_invoker=true'], false);
  assert v is null, 'vistas que se saltan la RLS: ' || v;
  select string_agg(proname, ', ') into v from pg_proc where pronamespace = 'public'::regnamespace and prosecdef and not coalesce(proconfig::text like '%search_path%', false);
  assert v is null, 'funciones con permisos de su dueño y sin search_path: ' || v;
  -- Funciones: cualquiera (*), con cuenta (c), QGIS (q), servidor (s)
  with real as (
    select f.proname::text as f, concat(case when has_function_privilege('anon', f.oid, 'execute') then '*' end, case when has_function_privilege('authenticated', f.oid, 'execute') then 'c' end,
           case when has_function_privilege('gis_equipo', f.oid, 'execute') then 'q' end, case when has_function_privilege('service_role', f.oid, 'execute') then 's' end) as puede
    from pg_proc f where f.pronamespace = 'public'::regnamespace and f.prorettype <> 'trigger'::regtype
  ), d (f, puede) as (
    select unnest(array['ancestros','csv_campo','es_admin','es_equipo','mi_rol','resumen_publico','ruta_territorio','suscripcion_cubre']), '*cqs'
    union all select unnest(array['exportar_capa','resolver_aporte']), 'cs' union all select 'problemas_instalacion', 'cqs' union all select 'institucion_estado', ''
    union all select unnest(array['cuenta_borrar','cuenta_clave','cuenta_crear','cuenta_id','cuenta_perfil','cuenta_retirar','cuenta_ver','cuenta_vincular',
      'institucion_ajustar','institucion_aprobar','institucion_borrar','institucion_canjear','institucion_clave','institucion_invitacion','institucion_invitar','institucion_ver','instituciones_lista','intento_excedido','intento_olvidar']), 's')
  select string_agg(format('%s: «%s», debe «%s»', f, real.puede, d.puede), '; ') into v from real full join d using (f) where real.puede is distinct from d.puede;
  assert v is null, v;
end $$;

-- Una fila de cada tabla, para intentar copiarla, cambiarla y borrarla con cada perfil
insert into fotos (levantamiento, ruta) select id, 'PRUEBA.jpg' from levantamientos limit 1;
insert into limites (territorio, geom, fuente, licencia) select 'zz.norte', st_multi(caja), 'PRUEBA', 'PRUEBA' from paises where codigo = 'zz';
insert into solicitudes_acceso (institucion, tipo, contacto_nombre, contacto_correo, territorio, uso, acepto_en, huella) values ('PRUEBA', 'ong', 'PRUEBA', 'prueba@example.org', 'San Miguel', 'PRUEBA de solicitud', now(), prueba.clave(1)::varchar(32));
insert into instituciones (nombre, territorio, vence, invitacion, invitacion_vence) values ('PRUEBA', 'sv', current_date, prueba.clave(1), now());
create table prueba.muestra (tabla text primary key, columnas text, primera text, fila jsonb, hay int);
do $$
declare t text;
begin
  foreach t in array array['paises','territorios','limites','deportes','tipos_instalacion','tipos_espacio','instalaciones','contactos_instalacion','espacios','espacio_deportes','levantamientos','fotos',
                           'organizaciones','perfiles','suscripciones','descargas','aportes'] loop
    execute format('insert into prueba.muestra select %L, string_agg(quote_ident(attname), '', '' order by attnum), min(attname) filter (where attnum = 1), (select to_jsonb(x) from public.%I x limit 1), (select count(*) from public.%I)
                    from pg_attribute where attrelid = %L::regclass and attnum > 0 and not attisdropped and attgenerated = '''' and attidentity = ''''', t, t, t, 'public.' || t);
    assert (select hay > 0 from prueba.muestra where tabla = t), t || ' no tiene filas: la prueba no probaría nada';
  end loop;
end $$;
grant select on prueba.muestra to authenticated;
-- Cuántas filas toca una instrucción. Sin WHERE ni columnas leídas: así solo decide la regla de escritura, no la de lectura.
create function prueba.toca(p_sql text) returns int language plpgsql as $$ declare n int; begin execute p_sql; get diagnostics n = row_count; return n; end $$;
create function prueba.copiar(p_tabla text) returns text language sql as $$
  select format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, (select fila from prueba.muestra where tabla = %L))', tabla, columnas, columnas, tabla, tabla) from prueba.muestra where tabla = p_tabla $$;
create function prueba.no_escribe(p_tablas text[], p_borra text[]) returns void language plpgsql as $$
declare t text; c text;
begin
  foreach t in array p_tablas loop
    perform prueba.espera_error(prueba.copiar(t), 'row-level security');
    select primera into c from prueba.muestra where tabla = t;
    assert prueba.toca(format('update public.%I set %I = default', t, c)) = 0, t || ': no debía cambiar nada';
  end loop;
  foreach t in array p_borra loop assert prueba.toca(format('delete from public.%I', t)) = 0, t || ': no debía borrar nada'; end loop;
end $$;
grant execute on all functions in schema prueba to authenticated;
create function prueba.ve() returns jsonb language plpgsql as $$
declare t text; n int; r jsonb := '{}';
begin
  foreach t in array array['instalaciones','contactos_instalacion','espacios','espacio_deportes','levantamientos','fotos','organizaciones','perfiles','suscripciones','aportes','descargas'] loop
    execute format('select count(*) from public.%I', t) into n; if n > 0 then r := r || jsonb_build_object(t, n); end if;
  end loop;
  return r;
end $$;
grant execute on function prueba.ve to authenticated;
do $$
declare capas text[] := array['instalaciones','contactos_instalacion','espacios','espacio_deportes','levantamientos','fotos']; catalogos text[] := array['paises','territorios','limites','deportes','tipos_instalacion','tipos_espacio'];
        cuentas text[] := array['organizaciones','perfiles','suscripciones']; todo jsonb; u text; v jsonb;
begin
  select jsonb_object_agg(tabla, hay) into todo from prueba.muestra where not tabla = any (catalogos);
  -- Colaborador e institución: no escriben en ninguna parte y ven lo justo
  foreach u in array array['3','4','6'] loop
    perform prueba.como(('00000000-0000-0000-0000-00000000000' || u)::uuid); set local role authenticated;
    perform prueba.no_escribe(capas || catalogos || cuentas, capas);
    assert prueba.toca($q$update public.aportes set estado = 'aceptado'$q$) = 0, 'solo el equipo resuelve aportes';
    perform prueba.espera_error(format('insert into public.descargas (usuario, capa, formato, registros) values (%L, ''x'', ''csv'', 1)', '00000000-0000-0000-0000-000000000002'), 'row-level security');
    perform prueba.espera_error('select levantado_por from public.levantamientos', 'permission denied');
    perform prueba.espera_error('select observaciones from public.levantamientos', 'permission denied');
    v := prueba.ve(); reset role;
    assert v = case u when '3' then '{"aportes":2,"perfiles":1}'
                      when '4' then '{"instalaciones":1,"espacios":1,"espacio_deportes":2,"levantamientos":1,"organizaciones":1,"perfiles":1,"suscripciones":1,"descargas":3}'
                      else '{"instalaciones":2,"espacios":2,"espacio_deportes":2,"levantamientos":2,"organizaciones":1,"perfiles":1,"suscripciones":1}' end::jsonb, 'perfil ' || u || ' ve ' || v;
  end loop;
  -- Analista: ve y mide, pero no administra cuentas ni borra
  perform prueba.como('00000000-0000-0000-0000-000000000002'); set local role authenticated;
  perform prueba.no_escribe(cuentas, capas);
  v := prueba.ve(); reset role;
  assert v = todo || '{"descargas":4}', 'analista ve ' || v;
  -- Admin: todo, y que de verdad pueda, para que lo anterior no pase porque nadie puede
  perform prueba.como('00000000-0000-0000-0000-000000000001'); set local role authenticated;
  v := prueba.ve();
  assert v = todo and prueba.toca('update public.organizaciones set tipo = tipo') = (todo ->> 'organizaciones')::int and prueba.toca('delete from public.fotos') = 1, 'admin ve ' || v;
  reset role;
  -- Una cuenta desactivada pierde el rol aunque su sesión siga abierta
  update perfiles set activo = false where usuario = '00000000-0000-0000-0000-000000000002';
  perform prueba.como('00000000-0000-0000-0000-000000000002'); set local role authenticated;
  v := prueba.ve(); reset role;
  assert v = '{"perfiles":1,"descargas":4}', 'desactivada ve ' || v;
  update perfiles set activo = true where usuario = '00000000-0000-0000-0000-000000000002';
end $$;
select prueba.como(null);

-- Un valor malo por cada regla de datos
do $$
declare r record;
begin
  for r in select * from (values
    ('aportes','clase = ''otra'''), ('aportes','comentario = repeat(''x'', 2001)'), ('aportes','estado = ''otro'''), ('aportes','estado_percibido = 5'), ('aportes','nombre = ''ab'''), ('aportes','precision_gps_m = -1'),
    ('aportes','punto_origen = ''otro'''), ('aportes','referencia = repeat(''x'', 501)'),
    ('aportes_publicos','acceso = ''otro'''), ('aportes_publicos','(ancho_m, largo_m, medida_como) = (0.5, 20, ''cinta'')'), ('aportes_publicos','barreras = array[''inventada'']'), ('aportes_publicos','punto_origen = ''espacio'''),
    ('aportes_publicos','comentario = repeat(''x'', 601)'), ('aportes_publicos','conoce = ''otro'''), ('aportes_publicos','dias_semana = 8 where personas_dia > 0'), ('aportes_publicos','espacio_mapa = repeat(''x'', 81)'), ('aportes_publicos','estado = ''otro'''),
    ('aportes_publicos','estado_percibido = 0'), ('aportes_publicos','(gps_a_m, precision_gps_m) = (500001, 5)'), ('aportes_publicos','horarios = array[''madrugada'']'), ('aportes_publicos','infraestructura = ''otra cosa'''),
    ('aportes_publicos','lng = -87.5'), ('aportes_publicos','luz = ''otra'''), ('aportes_publicos','(largo_m, ancho_m, medida_como) = (20, 10, ''otro'')'), ('aportes_publicos','mujeres = ''otra'''), ('aportes_publicos','nombre_lugar = ''x'''),
    ('aportes_publicos','nombre_lugar = E''PRUEBA\n'''), ('aportes_publicos','precision_gps_m = -1'), ('aportes_publicos','(punto_origen, espacio_mapa) = (''otro'', ''x'')'),
    ('colaboradores','barreras = array[''inventada'']'), ('colaboradores','consentimiento = ''ayer'''), ('colaboradores','huella = ''190.86.1.1'''), ('colaboradores','quisiera = array_fill(''futbol''::text, array[7])'), ('colaboradores','sexo = ''x'''),
    ('espacios','anio_construccion = 1700'), ('espacios','nombre = ''x'''), ('espacios','geom = st_multi(st_geomfromtext(''POLYGON((-88 13,-87 14,-88 14,-87 13,-88 13))'', 4326))'),
    ('instalaciones','acceso = ''otro'''), ('instalaciones','estado_registro = ''otro'''), ('instalaciones','gestion = ''otra'''), ('instalaciones','nombre = ''ab'''), ('instalaciones','nombre = E''PRUEBA\n'''), ('instalaciones','origen = ''otro'''),
    ('instalaciones','perimetro = st_multi(st_geomfromtext(''POLYGON((-88 13,-87 14,-88 14,-87 13,-88 13))'', 4326))'), ('instalaciones','precision_gps_m = -1'), ('instalaciones','referencia = repeat(''x'', 501)'), ('instalaciones','titularidad = ''x'''),
    ('instituciones','invitacion_vence = null'), ('instituciones','abierta_en = now()'), ('instituciones','(clave, abierta_en) = (prueba.clave(5), now())'), ('instituciones','(clave, abierta_en, invitacion, invitacion_vence) = (''corta'', now(), null, null)'),
    ('instituciones','nombre = ''x'''),
    ('levantamientos','(ancho_m, largo_m, instrumento) = (-1, 5, ''cinta'')'), ('levantamientos','(ancho_m, largo_m, instrumento) = (5, -1, ''cinta'')'), ('levantamientos','cerramiento = ''x'''), ('levantamientos','usuarias_semana = 5'),
    ('levantamientos','estado_superficie = 5'), ('levantamientos','graderia_plazas = -1'), ('levantamientos','horas_uso_semana = 169'), ('levantamientos','iluminacion = ''x'''), ('levantamientos','instrumento = ''x'''),
    ('levantamientos','levantado_por = ''x'''), ('levantamientos','observaciones = repeat(''x'', 2001)'), ('levantamientos','sanitarios = ''x'''), ('levantamientos','superficie = ''x'''), ('levantamientos','uso_fuente = ''x'''),
    ('levantamientos','(usuarias_semana, uso_fuente) = (-1, ''conteo'')'), ('levantamientos','(usuarios_semana, uso_fuente) = (-1, ''conteo'')'),
    ('limites','geom = st_multi(st_geomfromtext(''POLYGON((10 40,11 41,10 41,11 40,10 40))'', 4326))'), ('organizaciones','tipo = ''x'''), ('paises','niveles = ''{}'''),
    ('perfiles','rol = ''x'''), ('perfiles','(rol, organizacion) = (''institucion'', null)'),
    ('solicitudes_acceso','contacto_nombre = ''x'''), ('solicitudes_acceso','estado = ''x'''), ('solicitudes_acceso','huella = ''190.86.1.1'''), ('solicitudes_acceso','institucion = ''x'''), ('solicitudes_acceso','tipo = ''x'''),
    ('suscripciones','vence = inicia - 1'), ('suscripciones','territorios = ''{}'''), ('territorios','avance = ''x'''), ('territorios','poblacion = 0 where poblacion is not null')) x (tabla, cambio) loop
    perform prueba.espera_error(format('update public.%I set %s', r.tabla, r.cambio), 'violates check constraint');
  end loop;
end $$;
select prueba.espera_error($q$insert into paises values ('ZZZ', 'PRUEBA', array['Uno'], st_makeenvelope(0,0,1,1,4326))$q$, 'paises_codigo_check');
select prueba.espera_error($q$insert into territorios (codigo, pais, nivel, nombre) values ('sv.PRUEBA Ñ', 'sv', 1, 'PRUEBA')$q$, 'territorios_codigo_check');
select prueba.espera_error($q$insert into territorios (codigo, pais, nivel, nombre) values ('sv.san-miguel.sin-padre', 'sv', 2, 'PRUEBA')$q$, 'territorios_check');
select prueba.espera_error($q$insert into territorios (codigo, pais, nivel, padre, nombre) values ('sv.san-miguel.san-miguel-centro.quelepa.canton', 'sv', 4, 'sv.san-miguel.san-miguel-centro.quelepa', 'PRUEBA')$q$, 'territorios_nivel_check');
update instalaciones set updated_at = '2000-01-01'; update espacios set updated_at = '2000-01-01';
do $$ begin assert not exists (select 1 from instalaciones where updated_at < '2001-01-01') and not exists (select 1 from espacios where updated_at < '2001-01-01'), 'la fecha de cambio no se puede falsear'; end $$;
\o
\echo TODAS LAS PRUEBAS PASARON
