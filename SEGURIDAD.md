# ONID · Seguridad: qué se probó y qué falta

Revisión del 31 de diciembre de 2026 al 1 de enero de 2027, hecha por quien construyó el sitio. **No es una auditoría externa**: conviene una antes de guardar datos que no sean públicos.
Ningún sitio puede prometer que nunca será vulnerado. Lo que se busca es que un fallo en la página no abra los datos.

## Cómo está protegido
- **Los permisos viven en la base**, no en la página: cada tabla dice quién lee y quién escribe (RLS), y lo que no está permitido está negado.
- Las claves de las cuentas no se guardan: la base tiene solo su huella (sha256). Las tablas de cuentas no las lee nadie, ni el servidor; se usan con funciones que piden la clave.
- La llave con más permisos (`service_role`) está solo en el servidor y solo puede lo que el sitio necesita.
- El servidor decide qué territorio ve cada institución. Nunca lo toma de lo que pide la página.
- Casi todos los nombres del mapa vienen de OpenStreetMap, que cualquiera puede editar. Se muestran siempre como texto, nunca como código.

## Qué se atacó y qué pasó
Las pruebas están en el repositorio y se repiten con un comando. Solo corren contra una copia local.

| Qué se intentó | Cuánto | Resultado | Se repite con |
|---|---|---|---|
| Aflojar cada regla de la base, una por una, y ver si alguna prueba lo nota | 455 reglas | 455 detectadas | `supabase/pruebas/aflojar.py` |
| Atacar la página por la red | 502 intentos | 502 rechazados | `pruebas/ataques.mjs` |
| Poner código en los nombres que llegan al mapa y recorrerlo | 16,151 nombres, 10 páginas | no se ejecutó nunca | `pruebas/codigo_en_nombres.mjs` |
| Restaurar un respaldo en un proyecto vacío y comparar | 8 tablas, 95 permisos | iguales | `supabase/respaldo.sh` |
| Buscar claves en toda la historia del repositorio | todos los commits | ninguna secreta | — |
| Avisos conocidos en las dependencias | todas | 0 | `npm audit` |

Los 502 intentos por la red:

| Grupo | Ejemplos |
|---|---|
| Entrar sin sesión | leer cada capa privada, cambiar o borrar registros, abrir las páginas del equipo, cabeceras que engañan al servidor |
| Sesión falsificada | firma alterada, vencida, hecha con otra contraseña; la de una institución usada como si fuera del equipo |
| Pedir desde otra página | enviar formularios desde otro sitio con la sesión de la víctima |
| Cuerpos dañinos | 20 MB sin decir el tamaño, JSON roto, listas enormes, tipos cambiados |
| Inyección | SQL en cada campo y filtro, campos de más para subirse de permiso |
| Leer archivos | rutas que se salen de la carpeta, en todas sus escrituras |
| Métodos, cabeceras y caché | métodos que no corresponden, respuestas privadas guardadas por intermediarios |
| Adivinar claves | repetir intentos, cambiar de dirección, mandar treinta a la vez |
| Secretos a la vista | claves o direcciones internas en lo que recibe el navegador |

Lo que estas pruebas encontraron se corrigió en esta misma versión: el tamaño de los envíos, la manera de contar intentos,
los nombres del mapa y los campos internos de un levantamiento, que quedan solo para el equipo.

## Límites de uso
| Qué | Tope | Dónde se cuenta |
|---|---|---|
| Contraseña o clave en `/acceso` | 8 cada 15 minutos por conexión, 200 entre todas | en el servidor y, con la migración `0010`, también en la base |
| Aportes y cuentas nuevas | 20 al día por conexión | en la base |
| Solicitudes de acceso | 5 al día por conexión | en la base |
| Claves de colaborador y enlaces de institución | 30 cada 15 minutos por conexión | en la memoria de cada servidor |
| Rutas en `/analisis` | 300 cada 15 minutos por institución | en la memoria de cada servidor |

Sin la migración `0010` todo funciona igual, pero la cuenta de intentos en `/acceso` empieza de cero cuando la plataforma reinicia un servidor.

## Respaldo
El plan gratuito de Supabase [no hace respaldos automáticos](https://supabase.com/docs/guides/platform/backups). `supabase/respaldo.sh` los saca a mano, comprueba que sirven y los restaura en un proyecto nuevo:

```bash
bash supabase/respaldo.sh sacar ~/respaldos-onid
```

El archivo lleva nombres y correos de quienes pidieron acceso. Va en una carpeta privada; el programa se niega a escribirlo dentro del repositorio.
Al restaurar hay que usar este programa y no `psql` a secas: Supabase da permisos a todos sobre lo que se crea, y las tablas cerradas quedarían abiertas.

## Lo que sigue sin cubrirse
- **La contraseña del equipo es la defensa de fondo.** Es una sola, compartida y sin segundo factor: conviene larga, al azar y cambiarla si alguien sale del equipo.
- Una sesión del equipo copiada de un navegador sirve hasta 8 horas, o hasta cambiar la contraseña. No se puede cerrar a distancia una sola.
- El tope por conexión agrupa direcciones vecinas. Quien controle muchas redes puede repartir sus intentos; para eso está el tope de todos juntos.
- La política de contenido permite guiones dentro de la página (`'unsafe-inline'`), porque Next.js los usa. Si entrara código por otro lado, esa política no lo frenaría.
- No hay alertas: nadie recibe aviso si alguien prueba claves. Se ve en los registros de Vercel y Supabase.
- No se probó aguantar un ataque de volumen. Eso depende de la plataforma.
- Mientras el repositorio sea público, los resultados de `datos/analisis/` se pueden leer ahí sin cuenta.

## Si algo pasa
1. Cambiar `ADMIN_ADMIN` en Vercel y volver a desplegar: cierra todas las sesiones del equipo.
2. En `/instituciones`, suspender la cuenta o pedir un enlace nuevo: la clave anterior deja de servir.
3. Cambiar la llave secreta en Supabase y en Vercel si pudo salir del servidor.
4. Sacar un respaldo antes de corregir nada, para saber qué había.
