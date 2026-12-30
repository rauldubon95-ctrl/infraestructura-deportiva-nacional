import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Celdas, leerCapa } from "./capasServidor";
import { institucionAbierta } from "./institucion";
import { responder } from "./peticion";
import { haySesion } from "./sesion";
import { type Acceso, COBERTURA } from "./solicitudes";

/** Quién mira el análisis y qué parte. `cuenta` null: el equipo. `departamento` null: todo el país. */
export type Mirada = { cuenta: Acceso | null; departamento: string | null };

export async function mirada(): Promise<Mirada | null> {
  if (await haySesion()) return { cuenta: null, departamento: null };
  const cuenta = await institucionAbierta();
  // Un territorio que no sabemos limitar no abre nada: mejor cerrar de más que de menos
  if (cuenta?.estado !== "activa" || !Object.hasOwn(COBERTURA, cuenta.territorio)) return null;
  return { cuenta, departamento: cuenta.territorio === "sv" ? null : COBERTURA[cuenta.territorio] };
}

/** Lo mismo para una petición: su `departamento` solo puede achicar lo que la cuenta cubre. Devuelve la respuesta de error si no hay permiso. */
export async function permitir(r: Request): Promise<Mirada | Response> {
  const pedido = new URL(r.url).searchParams.get("departamento") || null;
  try {
    const m = await mirada();
    if (!m) return responder({ error: "Sesión vencida." }, 401);
    if (m.departamento && pedido && pedido !== m.departamento) return responder({ error: `Su acceso cubre ${m.departamento}.` }, 403);
    return { cuenta: m.cuenta, departamento: m.departamento ?? pedido };
  } catch (e) {
    console.error("análisis:", (e as Error).message);
    return responder({ error: "No pudimos comprobar su acceso. Intente de nuevo en unos minutos." }, 503);
  }
}

type Poligono = number[][][];
let limites: Promise<Map<string, Poligono[]>> | null = null;
function cargarLimites() {
  limites ??= readFile(join(process.cwd(), "public/datos/sv/departamentos.geojson"), "utf8")
    .then((t) => new Map((JSON.parse(t) as GeoJSON.FeatureCollection<GeoJSON.MultiPolygon>).features.map((f) => [String(f.properties?.nombre), f.geometry.coordinates])));
  limites.catch(() => { limites = null; });
  return limites;
}
const cruza = (anillo: number[][], lat: number, lng: number) => {
  let d = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [x, y] = anillo[i], [a, b] = anillo[j];
    if (y > lat !== b > lat && lng < ((a - x) * (lat - y)) / (b - y) + x) d = !d;
  }
  return d;
};
/** ¿Cae dentro del límite dibujado del departamento? */
export async function dentroDe(departamento: string) {
  const poligonos = (await cargarLimites()).get(departamento) ?? [];
  return (lat: number, lng: number) => poligonos.some((anillos) => anillos.reduce((d, a) => d !== cruza(a, lat, lng), false));
}
/** Dentro del límite, o junto a gente que el censo cuenta en ese departamento: en el borde, el límite dibujado y el censo no siempre coinciden */
export async function enTerritorio(departamento: string, lat: number, lng: number) {
  if ((await dentroDe(departamento))(lat, lng)) return true;
  const c = await leerCapa<Celdas>("celdas"), d = c.departamentos.indexOf(departamento), margen = c.lado_m / 111_195, porLng = Math.cos((lat * Math.PI) / 180);
  return c.filas.some((f) => f[3] === d && Math.hypot(f[0]! - lat, (f[1]! - lng) * porLng) <= margen);
}
