-- 0003 · Capas de consulta, indicadores y exportación
-- Las vistas usan security_invoker: cada quien ve solo lo que su RLS le permite.
set search_path = public, extensions;

-- Nombre de cada nivel que contiene a un territorio: {San Miguel, San Miguel Centro, Quelepa}
create function ruta_territorio(p_codigo text) returns text[] language sql stable strict set search_path = '' as $$
  select array_agg(t.nombre order by t.nivel) from public.territorios t where t.codigo = any (public.ancestros(p_codigo))
$$;

-- Donde se puede ubicar una ficha: el último nivel de cada país. Lleva el nivel superior porque hay nombres repetidos.
create view ubicaciones with (security_invoker = true) as
select t.codigo, t.pais, t.nombre || coalesce(' (' || s.nombre || ')', '') as nombre
from territorios t join paises p on p.codigo = t.pais left join territorios s on s.codigo = t.padre
where t.nivel = cardinality(p.niveles);

create view capa_espacios with (security_invoker = true) as
select e.id, e.nombre, t.nombre as tipo, i.id as instalacion_id, i.nombre as instalacion,
       r.ruta[1] as nivel_1, r.ruta[2] as nivel_2, r.ruta[3] as nivel_3, i.territorio as territorio_codigo,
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
cross join lateral (select ruta_territorio(i.territorio) as ruta) r
left join lateral (
  select area_medida_m2, instrumento, superficie, estado_superficie, iluminacion, cerramiento, techado, graderia_plazas, acceso_silla_ruedas, sanitarios,
         agua_potable, horas_uso_semana, usuarias_semana, usuarios_semana, uso_fuente, fecha
  from levantamientos l where l.espacio = e.id and not l.es_control
  order by l.fecha desc, l.created_at desc limit 1) u on true;

create view capa_instalaciones with (security_invoker = true) as
select i.id, i.nombre, t.nombre as tipo,
       r.ruta[1] as nivel_1, r.ruta[2] as nivel_2, r.ruta[3] as nivel_3, i.territorio as territorio_codigo,
       i.referencia, i.titularidad, i.gestion, i.acceso, i.estado_registro, i.origen, i.precision_gps_m,
       x.espacios, x.area_m2, x.peor_estado, x.ultima_visita,
       i.punto as geom
from instalaciones i
join tipos_instalacion t on t.clave = i.tipo
cross join lateral (select ruta_territorio(i.territorio) as ruta) r
left join lateral (
  select count(*)::int as espacios, sum(c.area_m2) as area_m2, min(c.estado_superficie) as peor_estado, max(c.ultima_visita) as ultima_visita
  from capa_espacios c where c.instalacion_id = i.id) x on true;

-- ── Indicadores ─────────────────────────────────────────────────────────────
-- Para cualquier nivel: cada ficha suma en su territorio y en todos los que lo contienen.
-- Las tasas por habitante solo salen cuando TODO el último nivel de ese territorio está completo.
-- Con el levantamiento a medias medirían dónde fuimos, no dónde falta.
-- Un territorio que la suscripción no cubre no aparece: mostrarlo con cero diría que no tiene canchas.
create view indicadores_territorio with (security_invoker = true) as
with hojas as (
  select a.codigo, count(*) as n, count(*) filter (where t.avance = 'completo') as completas
  from territorios t join paises p on p.codigo = t.pais, unnest(ancestros(t.codigo)) as a (codigo)
  where t.nivel = cardinality(p.niveles) group by 1
), inst as (
  select a.codigo, count(*) as n
  from capa_instalaciones c, unnest(ancestros(c.territorio_codigo)) as a (codigo) where c.estado_registro = 'validada' group by 1
), esp as (
  select a.codigo, count(*) as n, sum(area_m2) as area,
         count(estado_superficie) as con_estado, count(*) filter (where estado_superficie >= 3) as buenos,
         count(acceso_silla_ruedas) as con_acceso, count(*) filter (where acceso_silla_ruedas) as accesibles
  from capa_espacios c, unnest(ancestros(c.territorio_codigo)) as a (codigo) where c.estado_registro = 'validada' group by 1
)
select t.codigo, t.pais, t.nivel, p.niveles[t.nivel] as nivel_nombre, t.nombre as territorio, t.poblacion, t.poblacion_tipo,
       h.n as territorios, h.completas as territorios_completos,
       coalesce(inst.n, 0) as instalaciones, coalesce(esp.n, 0) as espacios, coalesce(esp.area, 0) as area_m2,
       coalesce(esp.con_estado, 0) as espacios_con_estado,
       round(100.0 * esp.buenos / nullif(esp.con_estado, 0), 1) as pct_en_buen_estado,
       coalesce(esp.con_acceso, 0) as espacios_con_dato_acceso,
       round(100.0 * esp.accesibles / nullif(esp.con_acceso, 0), 1) as pct_accesible,
       case when h.completas = h.n then round(coalesce(esp.area, 0) / t.poblacion, 3) end as m2_por_habitante,
       case when h.completas = h.n then round(10000.0 * coalesce(inst.n, 0) / t.poblacion, 2) end as instalaciones_por_10mil
from territorios t
join paises p on p.codigo = t.pais
join hojas h on h.codigo = t.codigo
left join inst on inst.codigo = t.codigo
left join esp on esp.codigo = t.codigo
where (select es_equipo()) or pg_has_role('gis_equipo', 'member') or suscripcion_cubre(t.codigo);

-- Un espacio multiuso cuenta en cada deporte que alberga: no sumar los deportes entre sí.
create view indicadores_deporte with (security_invoker = true) as
select t.codigo, t.pais, t.nivel, t.nombre as territorio, d.clave as deporte_clave, d.nombre as deporte,
       count(*) as espacios, sum(c.area_m2) as area_m2,
       count(c.estado_superficie) as espacios_con_estado,
       round(100.0 * count(*) filter (where c.estado_superficie >= 3) / nullif(count(c.estado_superficie), 0), 1) as pct_en_buen_estado,
       count(*) filter (where c.iluminacion = 'completa') as con_iluminacion_completa,
       sum(c.usuarias_semana) as usuarias_semana, sum(c.usuarios_semana) as usuarios_semana
from capa_espacios c
join espacio_deportes ed on ed.espacio = c.id join deportes d on d.clave = ed.deporte
join territorios t on t.codigo = any (ancestros(c.territorio_codigo))
where c.estado_registro = 'validada'
  and ((select es_equipo()) or pg_has_role('gis_equipo', 'member') or suscripcion_cubre(t.codigo))
group by t.codigo, d.clave;

-- Lo único que ve el público sin cuenta: conteos por territorio de nivel 1.
create function resumen_publico(p_pais text)
returns table (territorio text, territorios bigint, territorios_completos bigint, instalaciones_validadas bigint)
language sql stable security definer set search_path = '' as $$
  select uno.nombre, count(distinct h.codigo), count(distinct h.codigo) filter (where h.avance = 'completo'), count(i.id)
  from public.paises p
  join public.territorios uno on uno.pais = p.codigo and uno.nivel = 1
  join public.territorios h on h.pais = p.codigo and h.nivel = cardinality(p.niveles) and uno.codigo = any (public.ancestros(h.codigo))
  left join public.instalaciones i on i.territorio = h.codigo and i.estado_registro = 'validada'
  where p.codigo = p_pais group by uno.codigo order by uno.nombre
$$;

-- ── Exportación ─────────────────────────────────────────────────────────────
-- Comillas CSV y neutralización de fórmulas: un nombre como "=HYPERLINK(...)" no debe ejecutarse en Excel.
create function csv_campo(p text) returns text language sql immutable set search_path = '' as $$
  select case when p is null then ''
    else '"' || replace(case when p ~ '^[=+@\t\r]' or p ~ '^-[^0-9]' then '''' || p else p end, '"', '""') || '"' end
$$;

-- p_territorio: un país (sv) o un territorio de cualquier nivel (sv.san-miguel). Las columnas salen con el nombre que
-- ese país da a cada nivel: departamento, municipio, distrito.
create function exportar_capa(p_capa text, p_formato text, p_territorio text) returns text
language plpgsql set search_path = public, extensions as $$
declare
  v_vista text := case p_capa when 'instalaciones' then 'capa_instalaciones' when 'espacios' then 'capa_espacios' end;
  v_filtro text; v_salida text; v_n integer; v_cols text[]; v_niveles text[];
begin
  if v_vista is null then raise exception 'Capa no disponible: %', p_capa; end if;
  if p_formato not in ('geojson','kml','csv') then raise exception 'Formato no disponible: %', p_formato; end if;
  select niveles into v_niveles from paises p where p.codigo = split_part(p_territorio, '.', 1)
     and (p.codigo = p_territorio or exists (select 1 from territorios t where t.codigo = p_territorio));
  if not found then raise exception 'No existe el territorio «%»', p_territorio; end if;
  if es_equipo() then
    v_filtro := 'true';
  elsif mi_rol() = 'institucion' then
    -- Además de la RLS: solo el territorio cuya suscripción incluye descarga.
    v_filtro := 'suscripcion_cubre(v.territorio_codigo, true)';
  else
    raise exception 'Tu cuenta no tiene descarga habilitada' using errcode = 'insufficient_privilege';
  end if;

  create temp table if not exists _exp (orden bigint, fila jsonb, geom geometry) on commit drop;
  truncate _exp;
  execute format('insert into _exp select row_number() over (order by v.nombre, v.id), to_jsonb(v) - ''geom'', v.geom
                  from %I v where $1 = any (ancestros(v.territorio_codigo)) and %s', v_vista, v_filtro) using p_territorio;
  update _exp set fila = fila - array['nivel_1','nivel_2','nivel_3']
    || (select jsonb_object_agg(lower(n), fila -> ('nivel_' || i)) from unnest(v_niveles) with ordinality as x (n, i));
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
    select array_agg(coalesce(lower(v_niveles[substring(column_name from '^nivel_([0-9])$')::int]), column_name::text) order by ordinal_position)
      into v_cols from information_schema.columns
      where table_schema = 'public' and table_name = v_vista and column_name <> 'geom'
        and coalesce(substring(column_name from '^nivel_([0-9])$')::int, 0) <= cardinality(v_niveles);
    select array_to_string(v_cols, ',') || ',longitud,latitud' || coalesce(E'\r\n' || string_agg(
             (select string_agg(csv_campo(fila ->> c), ',' order by n) from unnest(v_cols) with ordinality as q(c, n))
             || ',' || coalesce(round(st_x(st_pointonsurface(geom))::numeric, 7)::text, '')
             || ',' || coalesce(round(st_y(st_pointonsurface(geom))::numeric, 7)::text, ''), E'\r\n' order by orden), '')
      into v_salida from _exp;
  end if;

  insert into descargas (capa, formato, registros) values (p_capa, p_formato, v_n);
  return v_salida;
end $$;

revoke all on ubicaciones from anon, authenticated;
grant select on ubicaciones to anon, authenticated, gis_equipo;
revoke all on capa_espacios, capa_instalaciones, indicadores_territorio, indicadores_deporte from anon, authenticated;
grant select on capa_espacios, capa_instalaciones, indicadores_territorio, indicadores_deporte to authenticated, gis_equipo;
revoke execute on function exportar_capa(text, text, text) from public, anon;
grant  execute on function exportar_capa(text, text, text) to authenticated;
grant  execute on function resumen_publico(text) to anon, authenticated;
