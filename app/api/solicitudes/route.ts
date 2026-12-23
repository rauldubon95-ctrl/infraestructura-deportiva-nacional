import { bandeja } from "@/lib/bandeja";
import { baseConfigurada, huella, tabla } from "@/lib/base";
import { direccion, leerObjeto, mismoOrigen, responder } from "@/lib/peticion";

const CAMPOS = ["institucion", "tipo", "contacto_nombre", "contacto_correo", "territorio", "uso"] as const;

export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const o = await leerObjeto(r);
  if (!o) return responder({ error: "No pudimos leer la solicitud." }, 400);
  if (o.sitio) return responder({ ok: true }, 201); // campo trampa: solo lo llenan programas
  if (o.acepta !== true) return responder({ error: "Para responderle necesitamos que acepte el uso de su nombre y correo." }, 400);
  if (!baseConfigurada()) return responder({ error: "Todavía no estamos recibiendo solicitudes. Vuelva pronto." }, 503);
  const fila = Object.fromEntries(CAMPOS.map((c) => [c, typeof o[c] === "string" ? o[c].replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : null]));
  try {
    const res = await tabla("solicitudes_acceso", "POST", {}, { ...fila, acepto_en: new Date().toISOString(), huella: huella(direccion(r)) });
    if (res.ok) return responder({ ok: true }, 201);
    const error = await res.text();
    if (error.includes("limite_diario")) return responder({ error: "Ya recibimos varias solicitudes desde esta conexión hoy. Intente mañana." }, 429);
    if (res.status === 400) return responder({ error: "Hay un dato que no cuadra. Revise el correo y que el uso tenga al menos 10 letras." }, 400);
    console.error("solicitudes: la base respondió", res.status);
  } catch (e) {
    console.error("solicitudes: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: "No pudimos guardar su solicitud. Lo que escribió sigue aquí; intente de nuevo en unos minutos." }, 503);
}

const revision = bandeja({ nombre: "solicitudes_acceso", campos: CAMPOS, estados: ["recibida", "aprobada", "rechazada"] });
export const GET = revision.GET;
export const PATCH = revision.PATCH;
export const DELETE = revision.DELETE;
