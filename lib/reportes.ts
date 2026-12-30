import "server-only";
import { type Aporte, type Reportes, VOCES_MINIMAS } from "./aportes";
import { baseConfigurada, tabla } from "./base";
import { leerCapa } from "./capasServidor";
import { dentroDe } from "./mirada";
import { type EspacioPresion, asistencias } from "./presion";

const PAGINA = 1000;
type Fila = Pick<Aporte, "espacio_mapa" | "lat" | "lng" | "personas_dia" | "dias_semana"> & { colaborador: string | null; huella: string };

async function aceptados() {
  const filas: Fila[] = [];
  for (let i = 0; ; i += PAGINA) {
    const r = await tabla("aportes_publicos", "GET", { select: "espacio_mapa,lat,lng,personas_dia,dias_semana,colaborador,huella", estado: "eq.aceptado", order: "id", limit: String(PAGINA), offset: String(i) });
    if (!r.ok) throw new Error(`la base respondió ${r.status}`);
    const mas = (await r.json()) as Fila[];
    filas.push(...mas);
    if (mas.length < PAGINA) return filas;
  }
}

/** Lo que una institución ve de los aportes: el promedio de cada lugar que contaron varias personas. A quien aporta se le dijo que uno por uno solo los ve el equipo. */
export async function reportes(departamento: string | null): Promise<Reportes> {
  if (!baseConfigurada()) return { conectada: false, lugares: [], otros: 0 };
  const [filas, espacios, dentro] = await Promise.all([aceptados(), leerCapa<Record<string, EspacioPresion>>("espacios"), departamento ? dentroDe(departamento) : null]);
  const suyas = filas.filter((f) => !dentro || (f.espacio_mapa && Object.hasOwn(espacios, f.espacio_mapa) ? espacios[f.espacio_mapa].departamento === departamento : dentro(f.lat, f.lng)));
  const porLugar = new Map<string, Fila[]>();
  for (const f of suyas) if (f.espacio_mapa) porLugar.set(f.espacio_mapa, [...(porLugar.get(f.espacio_mapa) ?? []), f]);
  // Tres aportes de la misma persona son una sola voz
  let otros = suyas.length;
  const lugares: Reportes["lugares"] = [];
  for (const [id, l] of porLugar) {
    const personas = new Set(l.map((f) => f.colaborador ?? f.huella)).size;
    if (personas < VOCES_MINIMAS) continue;
    otros -= l.length;
    lugares.push({ id, personas, asistencias: Math.round(l.reduce((s, f) => s + asistencias(f), 0) / l.length) });
  }
  return { conectada: true, lugares: lugares.sort((a, b) => b.asistencias - a.asistencias), otros };
}
