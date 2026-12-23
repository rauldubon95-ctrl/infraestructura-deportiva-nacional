import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { responder } from "@/lib/peticion";
import { haySesion } from "@/lib/sesion";

type Celdas = { columnas: string[]; departamentos: string[]; filas: number[][] };
type Espacios = Record<string, { departamento: string | null; jugadores: Record<string, number>; dependen: Record<string, number[]> }>;
type Resumen = { departamentos: Record<string, unknown>; total: unknown } & Record<string, unknown>;

const memoria = new Map<string, Promise<unknown>>();
function leer<T>(archivo: "celdas" | "espacios" | "resumen") {
  if (!memoria.has(archivo)) memoria.set(archivo, readFile(join(process.cwd(), "datos/analisis/sv", `${archivo}.json`), "utf8").then(JSON.parse));
  return memoria.get(archivo) as Promise<T>;
}

/** Entrega solo el territorio pedido: lo que queda fuera de una suscripción no llega al navegador. */
export async function GET(r: Request, { params }: { params: Promise<{ capa: string }> }) {
  if (!(await haySesion())) return responder({ error: "Sesión vencida." }, 401);
  const { capa } = await params;
  const q = new URL(r.url).searchParams;
  const depto = q.get("departamento") || null;
  const resumen = await leer<Resumen>("resumen");
  if (depto && !Object.hasOwn(resumen.departamentos, depto)) return responder({ error: "Departamento no válido." }, 400);

  if (capa === "resumen") {
    return responder(depto ? { ...resumen, total: resumen.departamentos[depto], departamentos: { [depto]: resumen.departamentos[depto] }, concordancia_entre_radios: null } : resumen);
  }
  if (capa === "espacios") {
    const e = await leer<Espacios>("espacios");
    return responder(depto ? Object.fromEntries(Object.entries(e).filter(([, v]) => v.departamento === depto)) : e);
  }
  if (capa === "celdas") {
    const c = await leer<Celdas>("celdas");
    const col = c.columnas.indexOf(`${q.get("deporte")}-${q.get("radio")}`);
    if (col < 4) return responder({ error: "Capa no válida." }, 400);
    const d = depto ? c.departamentos.indexOf(depto) : -1;
    return responder({ filas: c.filas.filter((f) => !depto || f[3] === d).map((f) => [f[0], f[1], f[2], f[col]]) });
  }
  return responder({ error: "Capa no disponible." }, 404);
}
