-- 0003 · Capas de consulta, indicadores y exportación
-- Las vistas usan security_invoker: cada quien ve solo lo que su RLS le permite.
set search_path = public, extensions;

create view capa_espacios with (security_invoker = true) as
select e.id, e.nombre, t.nombre as tipo, i.id as instalacion_id, i.nombre as instalacion,
       dis.nombre as distrito, mun.nombre as municipio, dep.nombre as departamento, dep.codigo as departamento_codigo,
       i.estado_registro, i.titularidad, i.acceso,
       (select string_agg(d.nombre, ', ' order by ed.principal desc, d.nombre)
          from espacio_deportes ed join deportes d on d.clave = ed.deporte where ed.espacio = e.id) as deportes,
       coalesce(u.area_medida_m2, e.area_poligono_m2) as area_m2,
       case when u.area_medida_m2 is not null then u.instrumento
            when e.area_poligono_m2 is not null then 'poligono' end as area_fuente,
       u.superficie, u.estado_superficie, u.iluminacion, u.cerramiento, u.techado, u.graderia_plazas,
       u.acceso_silla_ruedas, u.sanitarios, u.agua_potable, u.horas_uso_semana, u.usuarias_semana, u.usuarios_semana,
       u.uso_fuente, u.fecha as ultima_visita, e.anio_construccion,
       e.geom
from espacios e
join instalaciones i on i.id = e.instalacion
join tipos_espacio t on t.clave = e.tipo
join distritos dis on dis.codigo = i.distrito
join municipios mun on mun.codigo = dis.municipio
join departamentos dep on dep.codigo = mun.departamento
left join lateral (
  select * from levantamientos l where l.espacio = e.id and not l.es_control
  order by l.fecha desc, l.created_at desc limit 1) u on true;

create view capa_instalaciones with (security_invoker = true) as
select i.id, i.nombre, t.nombre as tipo, dis.nombre as distrito, mun.nombre as municipio,
       dep.nombre as departamento, dep.codigo as departamento_codigo,
       i.referencia, i.titularidad, i.gestion, i.acceso, i.estado_registro, i.origen, i.precision_gps_m,
       x.espacios, x.area_m2, x.peor_estado, x.ultima_visita,
       i.punto as geom
from instalaciones i
join tipos_instalacion t on t.clave = i.tipo
join distritos dis on dis.codigo = i.distrito
join municipios mun on mun.codigo = dis.municipio
join departamentos dep on dep.codigo = mun.departamento
left join lateral (
  select count(*)::int as espacios, sum(c.area_m2) as area_m2, min(c.estado_superficie) as peor_estado, max(c.ultima_visita) as ultima_visita
  from capa_espacios c where c.instalacion_id = i.id) x on true;

-- ── Indicadores ─────────────────────────────────────────────────────────────
-- Las tasas por habitante solo salen cuando TODOS los distritos del departamento están
-- completos. Con el levantamiento a medias medirían dónde fuimos, no dónde falta.
create view indicadores_departamento with (security_invoker = true) as
with territorio as (
  select m.departamento, count(*) as distritos, count(*) filter (where d.avance = 'completo') as completos
  from distritos d join municipios m on m.codigo = d.municipio group by 1
), inst as (
  select departamento_codigo, count(*) as n from capa_instalaciones where estado_registro = 'validada' group by 1
), esp as (
  select departamento_codigo, count(*) as n, sum(area_m2) as area,
         count(estado_superficie) as con_estado, count(*) filter (where estado_superficie >= 3) as buenos,
         count(acceso_silla_ruedas) as con_acceso, count(*) filter (where acceso_silla_ruedas) as accesibles
  from capa_espacios where estado_registro = 'validada' group by 1
)
select dep.codigo, dep.nombre as departamento, dep.poblacion,
       t.distritos, t.completos as distritos_completos,
       coalesce(inst.n, 0) as instalaciones, coalesce(esp.n, 0) as espacios, coalesce(esp.area, 0) as area_m2,
       coalesce(esp.con_estado, 0) as espacios_con_estado,
       round(100.0 * esp.buenos / nullif(esp.con_estado, 0), 1) as pct_en_buen_estado,
       coalesce(esp.con_acceso, 0) as espacios_con_dato_acceso,
       round(100.0 * esp.accesibles / nullif(esp.con_acceso, 0), 1) as pct_accesible,
       case when t.completos = t.distritos then round(coalesce(esp.area, 0) / dep.poblacion, 3) end as m2_por_habitante,
       case when t.completos = t.distritos then round(10000.0 * coalesce(inst.n, 0) / dep.poblacion, 2) end as instalaciones_por_10mil
from departamentos dep
join territorio t on t.departamento = dep.codigo
left join inst on inst.departamento_codigo = dep.codigo
left join esp on esp.departamento_codigo = dep.codigo;

-- Un espacio multiuso cuenta en cada deporte que alberga: no sumar los deportes entre sí.
create view indicadores_deporte with (security_invoker = true) as
select c.departamento_codigo, c.departamento, d.clave as deporte_clave, d.nombre as deporte,
       count(*) as espacios, sum(c.area_m2) as area_m2,
       count(c.estado_superficie) as espacios_con_estado,
       round(100.0 * count(*) filter (where c.estado_superficie >= 3) / nullif(count(c.estado_superficie), 0), 1) as pct_en_buen_estado,
       count(*) filter (where c.iluminacion = 'completa') as con_iluminacion_completa,
       sum(c.usuarias_semana) as usuarias_semana, sum(c.usuarios_semana) as usuarios_semana
from capa_espacios c join espacio_deportes ed on ed.espacio = c.id join deportes d on d.clave = ed.deporte
where c.estado_registro = 'validada'
group by 1, 2, 3, 4;

-- Lo único que ve el público sin cuenta: conteos por departamento.
create function resumen_publico()
returns table (departamento text, distritos bigint, distritos_completos bigint, instalaciones_validadas bigint)
language sql stable security definer set search_path = '' as $$
  select dep.nombre, count(distinct d.codigo), count(distinct d.codigo) filter (where d.avance = 'completo'), count(i.id)
  from public.departamentos dep
  join public.municipios m on m.departamento = dep.codigo
  join public.distritos d on d.municipio = m.codigo
  left join public.instalaciones i on i.distrito = d.codigo and i.estado_registro = 'validada'
  group by dep.nombre order by dep.nombre
$$;

-- ── Exportación ─────────────────────────────────────────────────────────────
-- Comillas CSV y neutralización de fórmulas: un nombre como "=HYPERLINK(...)" no debe ejecutarse en Excel.
create function csv_campo(p text) returns text language sql immutable set search_path = '' as $$
  select case when p is null then ''
    else '"' || replace(case when p ~ '^[=+@\t\r]' or p ~ '^-[^0-9]' then '''' || p else p end, '"', '""') || '"' end
$$;

create function exportar_capa(p_capa text, p_formato text, p_departamento text default null) returns text
language plpgsql set search_path = public, extensions as $$
declare
  v_vista text := case p_capa when 'instalaciones' then 'capa_instalaciones' when 'espacios' then 'capa_espacios' end;
  v_filtro text; v_salida text; v_n integer; v_cols text[];
begin
  if v_vista is null then raise exception 'Capa no disponible: %', p_capa; end if;
  if p_formato not in ('geojson','kml','csv') then raise exception 'Formato no disponible: %', p_formato; end if;
  if es_equipo() then
    v_filtro := 'true';
  elsif mi_rol() = 'institucion' then
    -- Además de la RLS: solo el territorio cuya suscripción incluye descarga.
    v_filtro := format('suscripcion_cubre((select i.distrito from instalaciones i where i.id = v.%I), true)',
                       case p_capa when 'espacios' then 'instalacion_id' else 'id' end);
  else
    raise exception 'Tu cuenta no tiene descarga habilitada' using errcode = 'insufficient_privilege';
  end if;

  create temp table if not exists _exp (orden bigint, fila jsonb, geom geometry) on commit drop;
  truncate _exp;
  execute format('insert into _exp select row_number() over (order by v.nombre, v.id), to_jsonb(v) - ''geom'' - ''departamento_codigo'', v.geom
                  from %I v where ($1 is null or v.departamento_codigo = $1) and %s', v_vista, v_filtro) using p_departamento;
  select count(*) into v_n from _exp;
  if v_n = 0 and mi_rol() = 'institucion' and not exists (
       select 1 from suscripciones s where s.puede_exportar and not s.suspendida and current_date between s.inicia and s.vence) then
    raise exception 'Tu suscripción no incluye descarga' using errcode = 'insufficient_privilege';
  end if;

  if p_formato = 'geojson' then
    select jsonb_build_object('type', 'FeatureCollection', 'name', p_capa, 'features', coalesce(jsonb_agg(
             jsonb_build_object('type', 'Feature', 'id', fila ->> 'id',
                                'geometry', st_asgeojson(geom, 7)::jsonb, 'properties', fila) order by orden), '[]'))::text
      into v_salida from _exp;
  elsif p_formato = 'kml' then
    select '<?xml version="1.0" encoding="UTF-8"?>' || xmlelement(name kml, xmlattributes('http://www.opengis.net/kml/2.2' as xmlns),
             xmlelement(name "Document", xmlelement(name name, p_capa), xmlagg(
               xmlelement(name "Placemark", xmlelement(name name, fila ->> 'nombre'),
                 xmlelement(name "ExtendedData", (select xmlagg(xmlelement(name "Data", xmlattributes(k as name), xmlelement(name value, v)))
                                                  from jsonb_each_text(fila) as c(k, v) where v is not null and k <> 'nombre')),
                 st_askml(geom, 7)::xml) order by orden)))::text
      into v_salida from _exp;
  else
    execute format('select array_agg(column_name::text order by ordinal_position) from information_schema.columns
                    where table_schema = ''public'' and table_name = %L and column_name not in (''geom'',''departamento_codigo'')', v_vista) into v_cols;
    select array_to_string(v_cols, ',') || ',longitud,latitud' || coalesce(E'\r\n' || string_agg(
             (select string_agg(csv_campo(fila ->> c), ',' order by n) from unnest(v_cols) with ordinality as q(c, n))
             || ',' || coalesce(round(st_x(st_pointonsurface(geom))::numeric, 7)::text, '')
             || ',' || coalesce(round(st_y(st_pointonsurface(geom))::numeric, 7)::text, ''), E'\r\n' order by orden), '')
      into v_salida from _exp;
  end if;

  insert into descargas (capa, formato, registros) values (p_capa, p_formato, v_n);
  return v_salida;
end $$;

revoke all on capa_espacios, capa_instalaciones, indicadores_departamento, indicadores_deporte from anon, authenticated;
grant select on capa_espacios, capa_instalaciones, indicadores_departamento, indicadores_deporte to authenticated, gis_equipo;
revoke execute on function exportar_capa(text, text, text) from public, anon;
grant  execute on function exportar_capa(text, text, text) to authenticated;
grant  execute on function resumen_publico() to anon, authenticated;
