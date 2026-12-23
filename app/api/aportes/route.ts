import { aportes, baseConfigurada, huella } from "@/lib/base";
import { direccion, leerObjeto, mismoOrigen, responder } from "@/lib/peticion";
import { haySesion } from "@/lib/sesion";

const CAMPOS = ["espacio_mapa", "lat", "lng", "punto_origen", "precision_gps_m", "nombre_lugar", "deportes", "infraestructura", "personas_dia",
  "dias_semana", "mujeres", "horarios", "estado_percibido", "acceso", "barreras", "comentario"] as const;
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
    const res = await aportes("POST", {}, { ...fila, huella: huella(direccion(r)) });
    if (res.ok) return responder({ ok: true }, 201);
    const error = await res.text();
    if (error.includes("limite_diario")) return responder({ error: "Llegó al tope de 20 aportes por día desde esta conexión. Gracias; puede seguir mañana." }, 429);
    if (res.status === 400) return responder({ error: "Hay un dato que no cuadra. Revise la ubicación, el deporte y cuánta gente va." }, 400);
    console.error("aportes: la base respondió", res.status);
  } catch (e) {
    console.error("aportes: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: NO_GUARDADO }, 503);
}

const ESTADOS = ["recibido", "aceptado", "rechazado", "duplicado"];

export async function GET(r: Request) {
  if (!(await haySesion())) return responder({ error: "Sesión vencida." }, 401);
  if (!baseConfigurada()) return responder({ conectada: false, aportes: [] });
  const estado = new URL(r.url).searchParams.get("estado") ?? "recibido";
  if (!ESTADOS.includes(estado)) return responder({ error: "Estado no válido." }, 400);
  try {
    const res = await aportes("GET", { select: ["id", "created_at", "estado", ...CAMPOS].join(","), estado: `eq.${estado}`, order: "created_at.desc", limit: "1000" });
    if (res.ok) return responder({ conectada: true, aportes: await res.json() });
    console.error("aportes: la base respondió", res.status);
  } catch (e) {
    console.error("aportes: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: "No se pudo leer la base de aportes." }, 502);
}

export async function PATCH(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  if (!(await haySesion())) return responder({ error: "Sesión vencida." }, 401);
  const o = await leerObjeto(r, 512);
  if (typeof o?.id !== "string" || !/^[0-9a-f-]{36}$/.test(o.id) || !ESTADOS.includes(String(o.estado))) return responder({ error: "Datos no válidos." }, 400);
  try {
    const res = await aportes("PATCH", { id: `eq.${o.id}`, select: "id" }, { estado: o.estado, revisado_en: o.estado === "recibido" ? null : new Date().toISOString() });
    if (res.ok) return ((await res.json()) as unknown[]).length ? responder({ ok: true }) : responder({ error: "Ese aporte ya no existe." }, 404);
  } catch {}
  return responder({ error: "No se pudo guardar la decisión." }, 502);
}
