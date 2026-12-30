import { type Celdas, leerCapa } from "@/lib/capasServidor";
import { dentroDe, permitir } from "@/lib/mirada";
import { responder } from "@/lib/peticion";
import type { Candidato, Patrones } from "@/lib/patrones";
import type { EspacioPresion, ResumenPresion } from "@/lib/presion";
import type { NivelSede, PresionNivel, PresionSedes } from "@/lib/sedes";
import { reportes } from "@/lib/reportes";
import type { Movilidad, Parada, ResumenTraslado } from "@/lib/traslado";
import type { Viajes } from "@/lib/viajes";

/** Entrega solo el territorio que la cuenta cubre: lo que queda fuera no llega al navegador. */
export async function GET(r: Request, { params }: { params: Promise<{ capa: string }> }) {
  const quien = await permitir(r);
  if (quien instanceof Response) return quien;
  const { capa } = await params;
  const q = new URL(r.url).searchParams;
  const depto = quien.departamento;
  const resumen = await leerCapa<ResumenPresion>("resumen");
  if (depto && !Object.hasOwn(resumen.departamentos, depto)) return responder({ error: "Departamento no válido." }, 400);
  const suyos = <T extends { departamento: string | null }>(x: Record<string, T>) => (depto ? Object.fromEntries(Object.entries(x).filter(([, v]) => v.departamento === depto)) : x);

  if (capa === "resumen") {
    return responder(depto ? { ...resumen, total: resumen.departamentos[depto], departamentos: { [depto]: resumen.departamentos[depto] }, municipios: suyos(resumen.municipios), concordancia: null } : resumen);
  }
  if (capa === "sedes") {
    const s = await leerCapa<PresionSedes>("presion_sedes");
    if (!depto) return responder(s);
    const recortar = (p: PresionNivel) => ({ ...p, total: p.departamentos[depto], departamentos: { [depto]: p.departamentos[depto] }, municipios: suyos(p.municipios), lista: p.lista.filter((x) => x.departamento === depto), concordancia: null });
    return responder(Object.fromEntries((Object.keys(s) as NivelSede[]).map((n) => [n, recortar(s[n])])));
  }
  if (capa === "traslado") {
    const t = await leerCapa<ResumenTraslado>("traslado_resumen");
    if (!depto) return responder(t);
    return responder({
      ...t, total: t.departamentos[depto], departamentos: { [depto]: t.departamentos[depto] }, municipios: suyos(t.municipios),
      zonas: Object.fromEntries(Object.entries(t.zonas).map(([g, z]) => [g, Object.fromEntries(Object.entries(z).map(([km, l]) => [km, { [depto]: l[depto] ?? [] }]))])),
    });
  }
  if (capa === "movilidad") {
    const m = await leerCapa<Movilidad>("movilidad");
    if (!depto || !m.amss) return responder(m);
    const propio = m.amss.departamentos[depto];
    return responder({
      padron: { [depto]: m.padron[depto] },
      amss: propio ? { ...m.amss, total: propio, departamentos: { [depto]: propio }, municipios: suyos(m.amss.municipios), trabajo: m.amss.trabajo.filter((f) => f.dep_origen === depto || f.dep_destino === depto) } : null,
    });
  }
  if (capa === "viajes") {
    const v = await leerCapa<Viajes>("viajes");
    if (!depto) return responder(v);
    const suyo = (k: number | string) => v.distritos[k][1] === depto, flujos = v.flujos.filter(([o, d]) => suyo(o) || suyo(d)), tocan = new Set(flujos.flatMap(([o, d]) => [String(o), String(d)]));
    // De un distrito ajeno solo va lo necesario para dibujar el trayecto, no sus cifras
    return responder({ flujos, distritos: Object.fromEntries(Object.entries(v.distritos).filter(([k]) => suyo(k) || tocan.has(k)).map(([k, x]) => [k, suyo(k) ? x : [x[0], x[1], x[2], x[3], null, null, x[6]]])) });
  }
  if (capa === "patrones") {
    const p = await leerCapa<Patrones>("patrones");
    return responder(depto ? { ...p, departamentos: { [depto]: p.departamentos[depto] }, municipios: suyos(p.municipios), mapeo: { ...p.mapeo, departamentos: { [depto]: p.mapeo.departamentos[depto] } } } : p);
  }
  if (capa === "candidatos") return responder((await leerCapa<Candidato[]>("candidatos")).filter((c) => !depto || c.departamento === depto));
  if (capa === "espacios") return responder(suyos(await leerCapa<Record<string, EspacioPresion>>("espacios")));
  if (capa === "paradas") {
    const paradas = await leerCapa<Parada[]>("paradas"), dentro = depto && (await dentroDe(depto));
    return responder(dentro ? paradas.filter(([lat, lng]) => dentro(lat, lng)) : paradas);
  }
  if (capa === "aportes") {
    try {
      return responder(await reportes(depto));
    } catch (e) {
      console.error("reportes:", (e as Error).message);
      return responder({ error: "No se pudo leer la base de aportes." }, 502);
    }
  }
  if (capa === "celdas") {
    // Una columna o dos (para el mapa cruzado), de las capas de presión, de la de traslado, de la de hora pico o de la de azar
    const pedidas = (q.get("columnas") ?? "").split(",");
    const capas = await Promise.all([leerCapa<Celdas>("celdas"), leerCapa<Celdas>("celdas_sedes"), leerCapa<Celdas>("traslado"), leerCapa<Celdas>("pico"), leerCapa<Celdas>("patron")]);
    const fuente = capas.find((c) => pedidas.every((p) => c.columnas.indexOf(p) >= 4));
    if (!fuente || pedidas.length > 2) return responder({ error: "Capa no válida." }, 400);
    const col = pedidas.map((p) => fuente.columnas.indexOf(p)), d = depto ? fuente.departamentos.indexOf(depto) : -1;
    return responder({ filas: fuente.filas.filter((f) => !depto || f[3] === d).map((f) => [f[0], f[1], f[2], ...col.map((c) => f[c])]) });
  }
  return responder({ error: "Capa no disponible." }, 404);
}
