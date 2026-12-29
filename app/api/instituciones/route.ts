import { llamar } from "@/lib/base";
import { correoConfigurado, enviarCorreo } from "@/lib/correo";
import { enlaceNuevo, institucionesDisponibles, resumenEnlace } from "@/lib/institucion";
import { leerObjeto, mismoOrigen, responder } from "@/lib/peticion";
import { haySesion } from "@/lib/sesion";
import { COBERTURA, type Entrega, mensaje } from "@/lib/solicitudes";

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const esId = (v: unknown): v is string => typeof v === "string" && ID.test(v);
const esFecha = (v: unknown): v is string => typeof v === "string" && /^20\d{2}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v;
const NO_VALE = () => responder({ error: "Datos no válidos." }, 400);
const NO_ESTA = () => responder({ error: "Ese registro ya no existe." }, 404);

/** Todo aquí es del equipo: exige sesión y, para cambiar algo, que salga de la propia página */
async function delEquipo(r: Request, hacer: (o: Record<string, unknown>) => Promise<Response>) {
  if (r.method !== "GET" && !mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  if (!(await haySesion())) return responder({ error: "Sesión vencida." }, 401);
  const o = r.method === "GET" ? {} : await leerObjeto(r, 1024);
  if (!o) return NO_VALE();
  try {
    if (!(await institucionesDisponibles())) return responder({ error: "Las cuentas de instituciones todavía no están habilitadas en la base." }, 503);
    return await hacer(o);
  } catch (e) {
    console.error("instituciones:", (e as Error).message);
    return responder({ error: "No pudimos conectar con la base. Intente de nuevo en unos minutos." }, 503);
  }
}
async function dato<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error(`la base respondió ${res.status}`);
  return res.json();
}

type Invitacion = { nombre: string; invitacion_vence: string; contacto_correo: string | null } | null;
/** Arma el enlace que se entrega. El código va detrás de «#»: esa parte no viaja al servidor ni la ve quien arma vistas previas. */
async function entregar(r: Request, enlace: string, i: Invitacion, enviar: boolean) {
  if (!i) return NO_ESTA();
  const e: Entrega = { nombre: i.nombre, enlace: `${r.headers.get("origin")}/institucion#enlace=${enlace}`, vence: i.invitacion_vence };
  if (enviar && i.contacto_correo) e.enviado = await enviarCorreo(i.contacto_correo, "Acceso de su institución a ONID", mensaje(e));
  return responder({ entrega: e }, 201);
}

export const GET = (r: Request) => delEquipo(r, async () =>
  responder({ conectada: true, correo: correoConfigurado(), filas: await dato<unknown[]>(await llamar("instituciones_lista")) }));

/** Aprobar una solicitud: crea la cuenta y su enlace */
export const POST = (r: Request) => delEquipo(r, async (o) => {
  if (!esId(o.solicitud) || typeof o.territorio !== "string" || !Object.hasOwn(COBERTURA, o.territorio) || !esFecha(o.vence)) return NO_VALE();
  if (o.vence < new Date().toISOString().slice(0, 10)) return responder({ error: "La fecha de vencimiento ya pasó." }, 400);
  const enlace = enlaceNuevo();
  const res = await llamar("institucion_aprobar", { p_solicitud: o.solicitud, p_territorio: o.territorio, p_vence: o.vence, p_invitacion: resumenEnlace(enlace) });
  if (res.status === 409) return responder({ error: "Esa solicitud ya tiene una cuenta. Está en Cuentas." }, 409);
  return entregar(r, enlace, await dato<Invitacion>(res), o.enviar === true);
});

/** Otro enlace, o cambiar territorio, vencimiento y suspensión */
export const PATCH = (r: Request) => delEquipo(r, async (o) => {
  if (!esId(o.id)) return NO_VALE();
  if (o.enlace === true) {
    const enlace = enlaceNuevo();
    return entregar(r, enlace, await dato<Invitacion>(await llamar("institucion_invitar", { p_id: o.id, p_invitacion: resumenEnlace(enlace) })), o.enviar === true);
  }
  if (typeof o.territorio !== "string" || !Object.hasOwn(COBERTURA, o.territorio) || !esFecha(o.vence) || typeof o.suspendida !== "boolean") return NO_VALE();
  return (await dato<boolean>(await llamar("institucion_ajustar", { p_id: o.id, p_territorio: o.territorio, p_vence: o.vence, p_suspendida: o.suspendida }))) ? responder({ ok: true }) : NO_ESTA();
});

export const DELETE = (r: Request) => delEquipo(r, async (o) =>
  !esId(o.id) ? NO_VALE() : (await dato<boolean>(await llamar("institucion_borrar", { p_id: o.id }))) ? responder({ ok: true }) : NO_ESTA());
