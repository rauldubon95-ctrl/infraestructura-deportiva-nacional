import { direccion, leerObjeto, mismoOrigen, responder, tope } from "@/lib/peticion";
import { abrirSesion, accesoPendiente, cerrarSesion, claveCorrecta } from "@/lib/sesion";

// La espera fija y la contraseña larga son la defensa de fondo
const { excedido, olvidar } = tope();

export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const pendiente = accesoPendiente();
  if (pendiente) return responder({ error: pendiente }, 503);
  const ip = direccion(r);
  if (excedido(ip, 8) || excedido("todas", 200)) return responder({ error: "Demasiados intentos. Espere 15 minutos." }, 429);
  const o = await leerObjeto(r, 1024);
  await new Promise((listo) => setTimeout(listo, 600));
  if (typeof o?.clave !== "string" || !claveCorrecta(o.clave)) return responder({ error: "Contraseña incorrecta." }, 401);
  olvidar(ip);
  await abrirSesion();
  return responder({ ok: true });
}

export async function DELETE(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  await cerrarSesion();
  return responder({ ok: true });
}
