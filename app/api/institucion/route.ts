import { llamar } from "@/lib/base";
import { claveNueva } from "@/lib/cuenta";
import { abrirInstitucion, claveGuardada, esEnlace, institucionAbierta, institucionesDisponibles, resumenClave, resumenEnlace } from "@/lib/institucion";
import { separar } from "@/lib/perfil";
import { direccion, leerObjeto, mismoOrigen, responder, tope } from "@/lib/peticion";
import { cerrarSesion } from "@/lib/sesion";

const SIN_BASE = "No pudimos conectar con la base. Intente de nuevo en unos minutos.";
const NO_ABRE = "Este enlace ya se usó, venció o se anuló. Pida otro a quien se lo envió. Si ya tiene su clave, entre con ella.";
const falla = (e: unknown) => { console.error("institucion:", (e as Error).message); return responder({ error: SIN_BASE }, 503); };

// Un enlace tiene 192 bits al azar y no se adivina probando: el tope solo cuida la base
const { excedido } = tope();

export async function GET() {
  try {
    if (!(await institucionesDisponibles())) return responder({ disponible: false, institucion: null });
    return responder({ disponible: true, institucion: await institucionAbierta() });
  } catch (e) {
    return falla(e);
  }
}

/** Mirar un enlace (no lo gasta) o, con `abrir`, canjearlo por una clave. Los programas que revisan enlaces no lo gastan: hace falta tocar el botón. */
export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  if (excedido(direccion(r), 30)) return responder({ error: "Demasiados intentos. Espere 15 minutos." }, 429);
  const o = await leerObjeto(r, 512);
  if (!esEnlace(o?.enlace)) return responder({ error: NO_ABRE }, 404);
  const p_invitacion = resumenEnlace(o.enlace);
  try {
    if (!(await institucionesDisponibles())) return responder({ error: "Las cuentas de instituciones todavía no están habilitadas." }, 503);
    const clave = claveNueva();
    const res = o.abrir === true ? await llamar("institucion_canjear", { p_invitacion, p_clave: resumenClave(clave) }) : await llamar("institucion_invitacion", { p_invitacion });
    if (!res.ok) throw new Error(`la base respondió ${res.status}`);
    const dato = await res.json();
    if (!dato) return responder({ error: NO_ABRE }, 404);
    if (o.abrir !== true) return responder({ invitacion: dato });
    await cerrarSesion(); // una sola a la vez: se ve lo que ve la institución
    await abrirInstitucion(clave);
    return responder({ clave: separar(clave) }, 201);
  } catch (e) {
    return falla(e);
  }
}

/** Cambiar la clave. La anterior deja de servir en todas partes. */
export async function PATCH(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const p_clave = await claveGuardada(), nueva = claveNueva();
  if (!p_clave) return responder({ error: "La cuenta no está abierta en este aparato. Entre de nuevo con su clave." }, 401);
  try {
    const res = await llamar("institucion_clave", { p_clave, p_nueva: resumenClave(nueva) });
    if (!res.ok) throw new Error(`la base respondió ${res.status}`);
    if (!(await res.json())) return responder({ error: "La cuenta no está activa. Vuelva a cargar la página." }, 409);
    await abrirInstitucion(nueva);
    return responder({ clave: separar(nueva) });
  } catch (e) {
    return falla(e);
  }
}
