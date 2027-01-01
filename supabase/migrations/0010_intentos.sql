-- Tope de intentos de entrada que no se reinicia con el servidor ni se multiplica cuando hay varios.
-- No guarda direcciones: la huella es un resumen que cambia cada día, y la fila se borra sola a los 15 minutos.
-- No depende de las demás migraciones. Sin ella, la página sigue con el tope que lleva en su memoria.
create table public.intentos (
  huella  text primary key check (huella ~ '^[0-9a-f]{32}$'),
  desde   timestamptz not null default now(),
  cuantos integer not null default 1
);

-- Cuenta este intento y dice si ya se pasó del máximo
create function public.intento_excedido(p_huella text, p_maximo integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v integer;
begin
  insert into public.intentos as i (huella) values (p_huella)
  on conflict (huella) do update set
    cuantos = case when i.desde < now() - interval '15 minutes' then 1 else i.cuantos + 1 end,
    desde   = case when i.desde < now() - interval '15 minutes' then now() else i.desde end
  returning cuantos into v;
  delete from public.intentos where huella in
    (select i.huella from public.intentos i where i.desde < now() - interval '15 minutes' limit 500 for update skip locked);
  return v > p_maximo;
end $$;

-- Quien entró bien no carga con los intentos anteriores de su conexión
create function public.intento_olvidar(p_huella text) returns void
language sql security definer set search_path = '' as $$ delete from public.intentos where huella = p_huella $$;

alter table public.intentos enable row level security;  -- sin políticas: nadie pasa
revoke all on public.intentos from public, anon, authenticated, service_role;
revoke all on function public.intento_excedido(text, integer), public.intento_olvidar(text) from public, anon, authenticated;
grant execute on function public.intento_excedido(text, integer), public.intento_olvidar(text) to service_role;
