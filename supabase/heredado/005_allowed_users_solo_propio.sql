-- Cada cuenta ve solo su propio correo en la lista de autorizados.
-- Antes, cualquier cuenta con sesión podía leer la lista completa (using true).
-- Las reglas de academias consultan esta tabla por el correo propio, así que no cambian.
alter policy "Permitir lectura de lista blanca" on public.allowed_users
  using (email = (select auth.jwt() ->> 'email'));
