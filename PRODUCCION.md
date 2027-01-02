# ONID · Guía de puesta en producción

Para quien responde por el sitio. No hace falta saber programar, salvo donde se dice.
**El orden de estos pasos se ensayó completo el 2 de enero de 2027** en una copia local, armada con las mismas migraciones que la base real, incluida la marcha atrás. En los servicios reales falta hacerlo.

## Las tres piezas
| Pieza | Qué guarda | Si falla |
|---|---|---|
| GitHub, este repositorio | el código, los mapas públicos y los resultados | el sitio sigue abierto; no se puede publicar |
| [Vercel](https://vercel.com) | el sitio que ve la gente y sus variables secretas | el sitio se cae |
| [Supabase](https://supabase.com/dashboard/project/iaolmlfrzjaafmklkoju) | aportes, cuentas y solicitudes | mapa, cifras y método siguen; formularios y cuentas avisan que no hay conexión |

Lo que llega a la rama `main` se publica solo, en pocos minutos. Las demás ramas producen una vista previa aparte.

## Publicar esta versión
### 1. Crear las tablas que faltan
En Supabase, **SQL Editor**, pegar el contenido de cada archivo y ejecutarlo, en este orden y una sola vez:
1. [`0009_instituciones.sql`](./supabase/migrations/0009_instituciones.sql): cuentas de instituciones.
2. [`0010_intentos.sql`](./supabase/migrations/0010_intentos.sql): tope de intentos de entrada que sobrevive a un reinicio.

No cambian ni borran lo que ya hay, y la versión que hoy está publicada funciona igual con ellas. No aplicar `0001` a `0004`: son del inventario propio (vea el final).

Después, ejecutar esto. Tiene que responder `bien`; con cualquier otra respuesta, no siga:
```sql
select case
  when to_regclass('public.instituciones') is null then 'falta la 0009'
  when to_regclass('public.intentos') is null then 'falta la 0010'
  when exists (select 1 from unnest(array['public.instituciones', 'public.intentos']) t, unnest(array['anon', 'authenticated', 'service_role']) r
    where has_table_privilege(r, t, 'select, insert, update, delete')) then 'NO PUBLIQUE: una tabla quedó abierta'
  when exists (select 1 from pg_class where oid in (to_regclass('public.instituciones'), to_regclass('public.intentos')) and not relrowsecurity) then 'NO PUBLIQUE: una tabla quedó sin reglas'
  else 'bien' end as resultado;
```

### 2. Publicar
Abrir la [comparación entre la rama de trabajo y `main`](https://github.com/rauldubon95-ctrl/infraestructura-deportiva-nacional/compare/main...claude/beautiful-lamport-2sd8ka), crear la solicitud de cambios (*pull request*) y aceptarla (*merge*).
También se puede pedir en la sesión de trabajo: «publique esta versión».

Si se publica sin el paso 1, nada se rompe: aprobar una solicitud solo cambia su estado, como hoy.

### 3. Comprobar
Con Node instalado y esta carpeta al día:
```bash
node pruebas/en_vivo.mjs https://infraestructura-deportiva-nacional.vercel.app
```
Solo lee; no envía nada. Revisa páginas, datos privados cerrados, datos públicos iguales a los del repositorio, cabeceras de protección y conexión con la base. Termina en `TODO BIEN` o dice qué falló.

Lo que ese programa no puede ver, a mano:
- [ ] Entrar por `/acceso` con la contraseña del equipo y abrir `/analisis`.
- [ ] En el teléfono, abrir `/aportar` y tocar «Estoy ahí ahora».
- [ ] Una solicitud de prueba, de punta a punta, como en la sección siguiente. Ponerle «PRUEBA» y borrarla al final, en `/solicitudes` y en `/instituciones`.

### 4. Si algo sale mal
En Vercel, **Deployments**, elegir el despliegue de producción anterior y volver a él (*Instant Rollback*). En el plan gratuito solo se puede volver al inmediatamente anterior.
**La base no se toca**: la versión anterior se probó con las tablas nuevas ya creadas y funciona.
Después de volver atrás, Vercel [deja de publicar solo](https://vercel.com/docs/instant-rollback) lo que llegue a `main`, hasta que se promueva un despliegue a mano.

## La primera institución
1. La institución llena `/solicitar`.
2. El equipo entra por `/acceso`, abre `/solicitudes` y toca **Aprobar**. Elige el territorio y hasta qué fecha dura el acceso.
3. Aparece un enlace, **una sola vez**. Se entrega a la persona que lo pidió, por un medio que sea suyo: quien lo tenga puede entrar. Vence a los 7 días.
4. La institución lo abre, toca el botón y recibe su clave de 20 caracteres. Tiene que guardarla: no se puede recuperar.
5. En `/instituciones`, la cuenta pasa a «activa».

| Si pasa esto | Qué hacer en `/instituciones` |
|---|---|
| Perdieron la clave o el enlace, o llegó a quien no era | **Otro enlace**; el anterior y la clave dejan de servir |
| Cambió el territorio o la fecha | editarlos; vale desde la siguiente consulta |
| Hay que cortar el acceso | **Suspender**; se puede reactivar |
| Piden borrar los datos de la persona de contacto | borrarlos en `/solicitudes`; la cuenta de la institución sigue |

## Variables del servidor
En Vercel, **Settings → Environment Variables**. Cada cambio pide volver a desplegar. Nunca en el repositorio ni en un chat.

| Variable | Para qué | Si falta |
|---|---|---|
| `ADMIN_ADMIN` | contraseña del equipo, de 12 caracteres o más; conviene larga y al azar | nadie del equipo entra |
| `SUPABASE_SERVICE_ROLE_KEY` | que el servidor hable con la base | formularios y cuentas avisan que no reciben nada |
| `RESEND_API_KEY` y `CORREO_REMITENTE` | enviar el enlace por correo | se entrega a mano, como ahora |

## Mantenimiento
| Cada cuánto | Qué |
|---|---|
| Semana | revisar `/solicitudes` y `/revision`. En el plan gratuito, Supabase pone en pausa el proyecto tras una semana sin uso; se reactiva desde su panel |
| Mes | respaldo de la base ([cómo](./SEGURIDAD.md#respaldo)) y `npm audit` |
| Cuando alguien sale del equipo | cambiar `ADMIN_ADMIN`. Cierra todas las sesiones del equipo |
| Seis meses, o si se dibujaron canchas nuevas | actualizar los datos |

**Actualizar los datos** (hace falta Python y GDAL):
```bash
python analisis/todo.py --descargar
```
Al final compara las cifras con [`METODOLOGIA.md`](./METODOLOGIA.md). Si cambiaron, falla a propósito y dice cuáles: se corrige la nota y se vuelve a correr. Las páginas toman las cifras nuevas solas. Revisar la vista previa antes de publicar.

## Si algo no funciona
| Qué se ve | Causa más probable | Qué hacer |
|---|---|---|
| «No pudimos conectar con la base» | Supabase en pausa | reactivarlo en su panel y esperar unos minutos |
| «Todavía no estamos recibiendo…» | falta la llave en Vercel | revisar `SUPABASE_SERVICE_ROLE_KEY` y volver a desplegar |
| La contraseña del equipo no entra después de cambiarla | no se volvió a desplegar, o tiene menos de 12 caracteres | desplegar de nuevo |
| «Demasiados intentos» | ocho claves equivocadas desde esa conexión | esperar 15 minutos |
| El mapa de fondo no carga, los datos sí | el servidor de OpenStreetMap | esperar; no depende del sitio |
| Se publicó y el sitio no cambió | hubo una marcha atrás antes | promover el último despliegue en Vercel |

Sospecha de intrusión: [`SEGURIDAD.md`](./SEGURIDAD.md#si-algo-pasa).

## Más adelante: el inventario levantado en campo
El mapa de hoy sale de datos abiertos. Para guardar canchas medidas por el equipo con QGIS y QField hay que aplicar `0001` a `0004`. Está probado en local, nunca con un levantamiento real. Antes:
- decidir si va en este proyecto de Supabase o en uno nuevo. Recomendación: uno nuevo, sin las tablas del sitio anterior;
- conseguir los límites oficiales de los distritos, o aceptar que los cargados son provisionales;
- enlazar sus cuentas de equipo con las de `/instituciones`, que hoy son sistemas separados;
- cambiar la forma de respaldar: ese esquema usa las cuentas de Supabase, que `respaldo.sh` no cubre.
