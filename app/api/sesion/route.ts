import { abrirInstitucion, cerrarInstitucion, institucionDe, institucionesDisponibles, resumenClave } from "@/lib/institucion";
import { normalizar } from "@/lib/perfil";
import { direccion, leerObjeto, mismoOrigen, responder, tope } from "@/lib/peticion";
import { abrirSesion, accesoPendiente, cerrarSesion, claveCorrecta } from "@/lib/sesion";

// La espera fija y la contraseña larga son la defensa de fondo
const { excedido, olvidar } = tope();

/** Una sola puerta: la clave de una institución o la contraseña del equipo. La respuesta dice a dónde ir. */
export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const ip = direccion(r);
  if (excedido(ip, 8)) return responder({ error: "Demasiados intentos. Espere 15 minutos." }, 429);
  const o = await leerObjeto(r, 1024);
  await new Promise((listo) => setTimeout(listo, 600));
  if (typeof o?.clave !== "string") return responder({ error: "Escriba su contraseña o su clave." }, 400);
  const clave = normalizar(o.clave);
  let sinBase = false;
  if (clave) {
    try {
      const cuenta = (await institucionesDisponibles()) && (await institucionDe(resumenClave(clave)));
      if (cuenta) {
        olvidar(ip);
        await cerrarSesion(); // una sola a la vez: se ve lo que ve la institución
        await abrirInstitucion(clave);
        return responder({ ir: cuenta.estado === "activa" ? "/analisis" : "/institucion" });
      }
    } catch (e) {
      console.error("sesion:", (e as Error).message);
      sinBase = true;
    }
  }
  // El tope de todos juntos cuida la contraseña del equipo. Va después para que nadie pueda usarlo y dejar afuera a las instituciones.
  if (excedido("todas", 200)) return responder({ error: "Demasiados intentos. Espere 15 minutos." }, 429);
  if (claveCorrecta(o.clave)) {
    olvidar(ip);
    await cerrarInstitucion();
    await abrirSesion();
    return responder({ ir: "/analisis" });
  }
  if (sinBase) return responder({ error: "No pudimos conectar con la base. Intente de nuevo en unos minutos." }, 503);
  const pendiente = accesoPendiente();
  return pendiente ? responder({ error: pendiente }, 503) : responder({ error: "Esa contraseña o clave no abre nada. Revise que esté completa." }, 401);
}

export async function DELETE(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  await cerrarSesion();
  await cerrarInstitucion();
  return responder({ ok: true });
}
