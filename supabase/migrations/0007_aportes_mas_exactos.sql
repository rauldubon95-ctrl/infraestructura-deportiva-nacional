-- 0007 · Aportes más exactos: cómo lo sabe la persona, cómo es la instalación y cuánto mide.
-- Solo depende de 0005. Todo es opcional: los aportes anteriores siguen siendo válidos.
alter table public.aportes_publicos
  -- Qué tan de cerca lo conoce quien lo cuenta
  add column conoce       text check (conoce in ('practica','visita','referencia')),
  -- Metros entre el teléfono y el punto, si la persona lo movió después de ubicarse
  add column gps_a_m      integer check (gps_a_m between 0 and 500000),
  add column dentro_de    text check (dentro_de in ('comunidad','parque','escuela','universidad','club','otro')),
  add column cantidad     smallint check (cantidad between 1 and 50),
  add column superficie   text check (superficie in ('grama','grama_sintetica','tierra','cemento','arena','duela','otra')),
  add column techada      boolean,
  add column luz          text check (luz in ('funciona','no_funciona','no_hay')),
  add column largo_m      numeric(5,1) check (largo_m between 1 and 500),
  add column ancho_m      numeric(5,1) check (ancho_m between 1 and 500),
  add column medida_como  text check (medida_como in ('cinta','pasos','ojo')),
  add constraint aportes_medida_completa check (num_nonnulls(largo_m, ancho_m, medida_como) in (0, 3)),
  add constraint aportes_largo_mayor check (largo_m >= ancho_m),
  add constraint aportes_gps_con_precision check (gps_a_m is null or (precision_gps_m is not null and punto_origen <> 'gps'));
comment on column public.aportes_publicos.medida_como is 'cinta; pasos (convertidos a 0.75 m cada uno, supuesto); ojo.';
