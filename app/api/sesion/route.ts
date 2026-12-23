import { direccion, leerObjeto, mismoOrigen, responder } from "@/lib/peticion";
import { abrirSesion, accesoConfigurado, cerrarSesion, claveCorrecta } from "@/lib/sesion";

const VENTANA = 15 * 60_000;
const intentos = new Map<string, number[]>();

/** Tope por instancia del servidor. La espera fija y la contraseña larga son la defensa de fondo. */
function excedido(quien: string, tope: number) {
  const ahora = Date.now();
  if (intentos.size > 5000) intentos.clear();
  const v = (intentos.get(quien) ?? []).filter((t) => t > ahora - VENTANA);
  if (v.length >= tope) return true;
  intentos.set(quien, [...v, ahora]);
  return false;
}

export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  if (!accesoConfigurado()) return responder({ error: "El acceso todavía no está habilitado." }, 503);
  const ip = direccion(r);
  if (excedido(ip, 8) || excedido("todas", 200)) return responder({ error: "Demasiados intentos. Espere 15 minutos." }, 429);
  const o = await leerObjeto(r, 1024);
  await new Promise((listo) => setTimeout(listo, 600));
  if (typeof o?.clave !== "string" || !claveCorrecta(o.clave)) return responder({ error: "Contraseña incorrecta." }, 401);
  intentos.delete(ip);
  await abrirSesion();
  return responder({ ok: true });
}

export async function DELETE(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  await cerrarSesion();
  return responder({ ok: true });
}
