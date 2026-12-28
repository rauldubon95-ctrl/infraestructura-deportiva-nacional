import { bandeja } from "@/lib/bandeja";
import { baseConfigurada, huella, tabla } from "@/lib/base";
import { comprobante, idCuenta } from "@/lib/cuenta";
import { direccion, leerObjeto, mismoOrigen, responder } from "@/lib/peticion";

const CAMPOS = ["espacio_mapa", "lat", "lng", "punto_origen", "precision_gps_m", "nombre_lugar", "deportes", "infraestructura", "personas_dia",
  "dias_semana", "mujeres", "horarios", "estado_percibido", "acceso", "barreras", "comentario",
  "conoce", "gps_a_m", "dentro_de", "cantidad", "superficie", "techada", "luz", "largo_m", "ancho_m", "medida_como"] as const;
const NO_GUARDADO = "No pudimos guardar su aporte. Lo que escribió sigue aquí; intente de nuevo en unos minutos.";

/** Quita correos y teléfonos: la tabla no debe guardar datos personales */
const limpiar = (v: unknown) => {
  if (typeof v !== "string") return v;
  const t = v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[correo retirado]")
    .replace(/(?:\+?503[\s-]?)?\b[267]\d{3}[\s-]?\d{4}\b/g, "[teléfono retirado]").trim();
  return t || null;
};

export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const o = await leerObjeto(r);
  if (!o) return responder({ error: "No pudimos leer el aporte." }, 400);
  if (o.sitio) return responder({ ok: true }, 201); // campo trampa: solo lo llenan programas
  if (!baseConfigurada()) return responder({ error: "Todavía no estamos recibiendo aportes. Vuelva pronto." }, 503);
  const fila = Object.fromEntries(CAMPOS.map((c) => [c, limpiar(o[c] ?? null)]));
  try {
    const colaborador = await idCuenta();
    // Con cuenta, el tope es por cuenta: así no estorba a quienes comparten la misma conexión
    const res = await tabla("aportes_publicos", "POST", { select: "id" }, colaborador ? { ...fila, colaborador, huella: huella(`cuenta ${colaborador}`) } : { ...fila, huella: huella(direccion(r)) });
    if (res.ok) return responder({ ok: true, ...(colaborador ? { cuenta: true } : { comprobante: comprobante(((await res.json()) as { id: string }[])[0].id) }) }, 201);
    if ((await res.text()).includes("limite_diario")) return responder({ error: `Llegó al tope de 20 aportes por día ${colaborador ? "con su cuenta" : "desde esta conexión"}. Gracias; puede seguir mañana.` }, 429);
    if (res.status === 400) return responder({ error: "Hay un dato que no cuadra. Revise la ubicación, el deporte y cuánta gente va." }, 400);
    console.error("aportes: la base respondió", res.status);
  } catch (e) {
    console.error("aportes: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: NO_GUARDADO }, 503);
}

const revision = bandeja({ nombre: "aportes_publicos", campos: CAMPOS, nuevos: ["colaborador"], estados: ["recibido", "aceptado", "rechazado", "duplicado"] });
export const GET = revision.GET;
export const PATCH = revision.PATCH;
