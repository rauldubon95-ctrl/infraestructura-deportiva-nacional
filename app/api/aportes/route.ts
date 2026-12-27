import { bandeja } from "@/lib/bandeja";
import { baseConfigurada, huella, tabla } from "@/lib/base";
import { direccion, leerObjeto, mismoOrigen, responder } from "@/lib/peticion";

const CAMPOS = ["espacio_mapa", "lat", "lng", "punto_origen", "precision_gps_m", "nombre_lugar", "deportes", "infraestructura", "personas_dia",
  "dias_semana", "mujeres", "horarios", "estado_percibido", "acceso", "barreras", "comentario"] as const;
/** Columnas de la migración 0007. Si la base todavía no las tiene, el aporte se guarda sin ellas y se avisa */
const DETALLES = ["conoce", "gps_a_m", "dentro_de", "cantidad", "superficie", "techada", "luz", "largo_m", "ancho_m", "medida_como"] as const;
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
  const tomar = (campos: readonly string[]) => Object.fromEntries(campos.map((c) => [c, limpiar(o[c] ?? null)]));
  const fila = { ...tomar(CAMPOS), huella: huella(direccion(r)) }, detalles = tomar(DETALLES), hayDetalles = Object.values(detalles).some((v) => v !== null);
  try {
    let res = await tabla("aportes_publicos", "POST", {}, hayDetalles ? { ...fila, ...detalles } : fila);
    let error = res.ok ? "" : await res.text(), completo = true;
    if (error.includes("PGRST204") && hayDetalles) {
      completo = false;
      res = await tabla("aportes_publicos", "POST", {}, fila);
      error = res.ok ? "" : await res.text();
    }
    if (res.ok) return responder({ ok: true, completo }, 201);
    if (error.includes("limite_diario")) return responder({ error: "Llegó al tope de 20 aportes por día desde esta conexión. Gracias; puede seguir mañana." }, 429);
    if (res.status === 400) return responder({ error: "Hay un dato que no cuadra. Revise la ubicación, el deporte y cuánta gente va." }, 400);
    console.error("aportes: la base respondió", res.status);
  } catch (e) {
    console.error("aportes: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: NO_GUARDADO }, 503);
}

const revision = bandeja({ nombre: "aportes_publicos", campos: CAMPOS, nuevos: DETALLES, estados: ["recibido", "aceptado", "rechazado", "duplicado"] });
export const GET = revision.GET;
export const PATCH = revision.PATCH;
