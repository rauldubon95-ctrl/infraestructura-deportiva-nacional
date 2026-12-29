import "server-only";
import { baseConfigurada, tabla } from "./base";
import { leerObjeto, mismoOrigen, responder } from "./peticion";
import { haySesion } from "./sesion";

type Opciones = { nombre: "aportes_publicos" | "solicitudes_acceso"; campos: readonly string[]; nuevos?: readonly string[]; estados: readonly string[] };

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const hayFilas = async (r: Response) => ((await r.json()) as unknown[]).length > 0;

/** Lo que el equipo hace con lo recibido: leer, decidir y borrar. Todo exige sesión. El primer estado es «sin revisar». */
export function bandeja({ nombre, campos, nuevos = [], estados }: Opciones) {
  async function GET(r: Request) {
    if (!(await haySesion())) return responder({ error: "Sesión vencida." }, 401);
    if (!baseConfigurada()) return responder({ conectada: false, filas: [] });
    const estado = new URL(r.url).searchParams.get("estado") ?? estados[0];
    if (!estados.includes(estado)) return responder({ error: "Estado no válido." }, 400);
    try {
      const leer = (mas: readonly string[]) => tabla(nombre, "GET", { select: ["id", "created_at", "estado", ...campos, ...mas].join(","), estado: `eq.${estado}`, order: "created_at.desc", limit: "1000" });
      let res = await leer(nuevos);
      if (res.status === 400 && nuevos.length) res = await leer([]);
      if (res.ok) return responder({ conectada: true, filas: await res.json() });
      console.error(nombre, "la base respondió", res.status);
    } catch (e) {
      console.error(nombre, "sin conexión con la base", (e as Error).name);
    }
    return responder({ error: "No se pudo leer la base." }, 502);
  }

  async function cambiar(r: Request, borrar: boolean) {
    if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
    if (!(await haySesion())) return responder({ error: "Sesión vencida." }, 401);
    const o = await leerObjeto(r, 512);
    if (typeof o?.id !== "string" || !ID.test(o.id) || (!borrar && !estados.includes(String(o.estado)))) return responder({ error: "Datos no válidos." }, 400);
    try {
      const filtro = { id: `eq.${o.id}`, select: "id" };
      const res = borrar ? await tabla(nombre, "DELETE", filtro)
        : await tabla(nombre, "PATCH", filtro, { estado: o.estado, revisado_en: o.estado === estados[0] ? null : new Date().toISOString() });
      if (res.ok) return (await hayFilas(res)) ? responder({ ok: true }) : responder({ error: "Ese registro ya no existe." }, 404);
      if ((await res.text()).includes("tiene_cuenta")) return responder({ error: "Esa institución ya tiene cuenta. Suspéndala o bórrela primero, en Cuentas." }, 409);
      console.error(nombre, "la base respondió", res.status);
    } catch (e) {
      console.error(nombre, "sin conexión con la base", (e as Error).name);
    }
    return responder({ error: "No se pudo guardar la decisión." }, 502);
  }

  return { GET, PATCH: (r: Request) => cambiar(r, false), DELETE: (r: Request) => cambiar(r, true) };
}
