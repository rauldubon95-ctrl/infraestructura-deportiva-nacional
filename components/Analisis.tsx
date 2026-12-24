"use client";

import { Download, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type Aporte, BARRERAS, DEPORTES_APORTE, INFRAESTRUCTURA } from "@/lib/aportes";
import { type Entidad, cargarDepartamentos, cargarEspacios, entero, metros, titulo } from "@/lib/datos";
import { csv, descargar } from "@/lib/exportar";
import { irA } from "@/lib/ir";
import type { Punto } from "@/lib/mapa";
import {
  type CeldaPresion, DEPORTES_MODELO, type Deporte, type EspacioPresion, type Ficha, HORAS, type ResumenPresion, SESION, TRAMOS_PRESION, alcanza, aprox, asistencias, turnos,
} from "@/lib/presion";

const MapaPresion = dynamic(() => import("./MapaPresion"), { ssr: false });
const RADIOS = [1, 2, 3];
const boton = "inline-flex min-h-10 items-center gap-2 rounded border border-linea bg-white px-3 text-sm font-medium hover:border-cancha hover:text-cancha";
const campo = "mt-1 h-11 w-full rounded border border-linea bg-white px-2 font-normal";

type Base = { espacios: Map<string, Entidad>; departamentos: GeoJSON.FeatureCollection; nombres: string[]; aportes: Aporte[]; conectada: boolean; fallo?: boolean };
type Territorio = { depto: string; resumen: ResumenPresion; modelo: Record<string, EspacioPresion> };

async function pedir<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (r.status === 401) irA("/acceso");
  if (!r.ok) throw new Error("No se pudo cargar el análisis.");
  return r.json();
}
/** Habitantes a una distancia en línea recta de un punto, y cuántos de ellos no tienen ninguna opción */
function alrededor(p: Punto, celdas: CeldaPresion[], km: number) {
  let gente = 0, sin = 0;
  for (const c of celdas) if (metros(p.lat, p.lng, c[0], c[1]) <= km * 1000) { gente += c[2]; if (c[3] === 0) sin += c[2]; }
  return { gente, sin };
}
const lugar = (a: Aporte) => a.nombre_lugar ?? `${INFRAESTRUCTURA[a.infraestructura]} sin nombre`;
const pct = (n: number) => (n > 0 && n < 1 ? "menos de 1" : n.toFixed(0));

export default function Analisis() {
  const [base, setBase] = useState<Base | null>(null);
  const [terr, setTerr] = useState<Territorio | null>(null);
  const [celdas, setCeldas] = useState<CeldaPresion[]>([]);
  const [error, setError] = useState("");
  const [depto, setDepto] = useState("");
  const [deporte, setDeporte] = useState<Deporte>("todos");
  const [radio, setRadio] = useState(2);
  const [horas, setHoras] = useState(HORAS.medio);
  const [sel, setSel] = useState<{ espacio?: string; aporte?: string; punto?: Punto }>({});
  const [enfoque, setEnfoque] = useState<Punto | null>(null);

  useEffect(() => {
    Promise.all([cargarEspacios(), cargarDepartamentos(), pedir<{ conectada: boolean; filas: Aporte[] }>("/api/aportes?estado=aceptado").catch(() => ({ conectada: false, fallo: true, filas: [] }))])
      .then(([e, d, a]) => setBase({ espacios: new Map(e.map((x) => [x.properties.id, x])), departamentos: d, nombres: d.features.map((f) => String(f.properties?.nombre)).sort((x, y) => x.localeCompare(y, "es")), ...a, aportes: a.filas }))
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    let vigente = true;
    const q = depto ? `?departamento=${encodeURIComponent(depto)}` : "";
    Promise.all([pedir<ResumenPresion>(`/api/analisis/resumen${q}`), pedir<Record<string, EspacioPresion>>(`/api/analisis/espacios${q}`)])
      .then(([resumen, modelo]) => vigente && setTerr({ depto, resumen, modelo })).catch((e: Error) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [depto]);

  useEffect(() => {
    let vigente = true;
    const q = new URLSearchParams({ deporte, radio: String(radio), ...(depto && { departamento: depto }) });
    pedir<{ filas: CeldaPresion[] }>(`/api/analisis/celdas?${q}`).then((c) => vigente && setCeldas(c.filas)).catch((e: Error) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [deporte, radio, depto]);

  const fichas = useMemo(() => {
    if (!base || !terr) return [];
    return Object.entries(terr.modelo).flatMap(([id, m]): Ficha[] => {
      const e = base.espacios.get(id)?.properties, n = m.dependen[deporte]?.[RADIOS.indexOf(radio)];
      return e && n !== undefined ? [{ espacio: e, jugadores: m.jugadores[deporte], dependen: n }] : [];
    }).sort((a, b) => a.dependen - b.dependen);
  }, [base, terr, deporte, radio]);
  const aportes = useMemo(() => (base?.aportes ?? []).filter((a) => !depto || celdas.some((c) => metros(a.lat, a.lng, c[0], c[1]) < 1000)), [base, depto, celdas]);
  const seleccion = fichas.find((f) => f.espacio.id === sel.espacio) ?? null;
  const reporte = aportes.find((a) => a.id === sel.aporte) ?? null;
  const presionados = useMemo(() => fichas.filter((f) => f.dependen >= 500).sort((a, b) => alcanza(a.jugadores, a.dependen, horas) - alcanza(b.jugadores, b.dependen, horas)).slice(0, 8), [fichas, horas]);

  const nuevo = useMemo(() => (sel.punto ? alrededor(sel.punto, celdas, radio) : null), [sel.punto, celdas, radio]);
  const vecinos = useMemo(() => (reporte ? alrededor(reporte, celdas, radio).gente : 0), [reporte, celdas, radio]);
  const concurridos = useMemo(() => [...aportes].sort((a, b) => asistencias(b) - asistencias(a)).slice(0, 8), [aportes]);

  if (!base || !terr) {
    return <main className="grid min-h-[60dvh] place-items-center p-6 text-center">{error ? <div><p className="mb-3">{error}</p><button className={boton} onClick={() => window.location.reload()}>Reintentar</button></div> : <p>Cargando el análisis…</p>}</main>;
  }

  const m = DEPORTES_MODELO[deporte], t = terr.resumen.total[deporte], actual = t[radio], centros = terr.resumen.centros_educativos_pais;
  const filas = Object.entries(terr.resumen.departamentos).sort((a, b) => b[1][deporte][radio].pct_sin_espacio - a[1][deporte][radio].pct_sin_espacio);
  const donde = terr.depto || "El Salvador";
  const salir = async () => { await fetch("/api/sesion", { method: "DELETE" }); irA("/acceso"); };
  const bajar = () => descargar(`presion-${deporte}-${radio}km${terr.depto ? `-${terr.depto}` : ""}.csv`, csv([
    ["id", "nombre", "departamento", "lat", "lng", "jugadores_a_la_vez", "personas_que_dependen", "turnos_por_semana", "practican_1_vez_por_semana_de_cada_100"],
    ...fichas.map((f) => [f.espacio.id, f.espacio.nombre, f.espacio.departamento, f.espacio.lat, f.espacio.lng, f.jugadores, f.dependen, Math.round(turnos(f.jugadores, horas)), Number(alcanza(f.jugadores, f.dependen, horas).toFixed(1))]),
  ]), "text/csv;charset=utf-8");

  return (
    <main>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-aviso-fondo px-4 py-2 text-sm text-aviso">
        <p><strong>Simulación.</strong> Así vería la página una institución suscrita a {terr.depto || "todo el país"}.</p>
        <div className="flex flex-wrap gap-x-4 font-medium"><Link href="/revision" className="underline underline-offset-2">Revisar aportes</Link><Link href="/solicitudes" className="underline underline-offset-2">Solicitudes</Link><button onClick={salir} className="underline underline-offset-2">Salir</button></div>
      </div>
      <div className="flex flex-col lg:h-[calc(100dvh-6rem)] lg:flex-row-reverse">
        <section className="relative isolate h-[55dvh] min-h-80 shrink-0 lg:h-auto lg:flex-1" aria-label="Mapa">
          <MapaPresion departamentos={base.departamentos} territorio={terr.depto} celdas={celdas} horas={horas} fichas={fichas} aportes={aportes} centro={sel.punto ?? reporte ?? seleccion?.espacio ?? null} radio={radio} enfoque={enfoque}
            alElegir={(f) => setSel({ espacio: f.espacio.id })} alElegirAporte={(a) => setSel({ aporte: a.id })} alTocar={(p) => setSel({ punto: p })} />
          <details open className="absolute left-3 top-3 z-[1000] max-w-52 rounded bg-white/95 p-3 text-xs shadow-sm max-lg:hidden"><Leyenda aportes={aportes.length > 0} /></details>
          <details className="absolute left-3 top-3 z-[1000] max-w-56 rounded bg-white/95 p-3 text-xs shadow-sm lg:hidden"><Leyenda aportes={aportes.length > 0} /></details>
        </section>

        <aside className="w-full border-linea bg-white lg:w-[27rem] lg:overflow-y-auto lg:border-r" aria-label="Resultados">
          <div className="space-y-4 border-b border-linea p-4">
            <h1 className="font-titulo text-3xl font-bold leading-tight">Cerca de {aprox(actual.sin_espacio)} personas no tienen {m.ninguno} a {radio} km</h1>
            <p className="text-tenue">Es el {actual.pct_sin_espacio.toFixed(1)} % de la población de {donde}. En promedio, de cada espacio dependen {aprox(actual.dependen_por_espacio ?? 0)} personas, y cabrían {((100 * turnos(actual.jugadores, horas)) / actual.habitantes).toFixed(1)} turnos semanales por cada 100 habitantes.</p>
            <div className="grid grid-cols-2 gap-3 text-sm font-medium">
              <label>Territorio suscrito<select className={campo} value={depto} onChange={(e) => { setDepto(e.target.value); setSel({}); setEnfoque(null); }}><option value="">Todo el país</option>{base.nombres.map((n) => <option key={n}>{n}</option>)}</select></label>
              <label>Deporte<select className={campo} value={deporte} onChange={(e) => setDeporte(e.target.value as Deporte)}>{(Object.keys(DEPORTES_MODELO) as Deporte[]).map((k) => <option key={k} value={k}>{DEPORTES_MODELO[k].nombre}</option>)}</select></label>
              <label>Hasta dónde camina la gente<select className={campo} value={radio} onChange={(e) => setRadio(Number(e.target.value))}>{RADIOS.map((n) => <option key={n} value={n}>{n} km</option>)}</select></label>
              <label>Uso posible: {horas} horas a la semana<input type="range" className="mt-3 w-full accent-cancha" min={HORAS.min} max={HORAS.max} step={7} value={horas} onChange={(e) => setHoras(Number(e.target.value))} /></label>
            </div>
          </div>

          {nuevo && (
            <section className="space-y-2 border-b border-linea bg-cancha-claro p-4" aria-label="Cancha hipotética">
              <Encabezado titulo={`Si aquí hubiera ${m.un}`} cerrar={() => setSel({})} />
              <p><strong className="text-xl">Cerca de {aprox(nuevo.sin)}</strong> personas que hoy no tienen {m.ninguno} pasarían a tener {m.uno} a menos de {radio} km.</p>
              <p className="text-sm text-tenue">En total viven {aprox(nuevo.gente)} personas{terr.depto && ` de ${terr.depto}`} en ese radio. Es un escenario hipotético y no considera si el terreno está disponible.</p>
            </section>
          )}
          {seleccion && <Detalle f={seleccion} horas={horas} radio={radio} aportes={aportes.filter((a) => a.espacio_mapa === seleccion.espacio.id)} cerrar={() => setSel({})} />}
          {reporte && (
            <section className="space-y-2 border-b border-linea bg-cancha-claro p-4" aria-label="Asistencia en el lugar">
              <Encabezado titulo={lugar(reporte)} cerrar={() => setSel({})} />
              <p><strong className="text-xl">{entero(asistencias(reporte))} asistencias</strong> por semana, según una persona que practica ahí ({entero(reporte.personas_dia)} al día, {reporte.dias_semana} días).</p>
              <p>A menos de {radio} km viven cerca de {aprox(vecinos)} personas{terr.depto && ` de ${terr.depto}`}: {vecinos > 0 ? `son ${((100 * asistencias(reporte)) / vecinos).toFixed(1)} asistencias semanales por cada 100 habitantes` : "no hay población estimada para comparar"}.</p>
              <p className="text-sm">Se practica {reporte.deportes.map((x) => DEPORTES_APORTE[x].toLowerCase()).join(", ")}.{reporte.barreras && ` Obstáculos que mencionó: ${reporte.barreras.map((x) => BARRERAS[x].toLowerCase()).join(", ")}.`}</p>
              <p className="text-sm text-tenue">Una persona que va tres veces cuenta como tres asistencias, y puede venir de más lejos.</p>
            </section>
          )}
          {!nuevo && !seleccion && !reporte && <p className="border-b border-linea p-4 text-sm">Toque un círculo para ver su presión, o cualquier otro punto del mapa para probar qué pasaría con una cancha nueva.</p>}

          <section className="space-y-3 border-b border-linea p-4">
            <h2 className="font-titulo text-xl font-semibold">Por qué es un asunto de derechos</h2>
            <p className="text-sm">La carta de la UNESCO sobre educación física, actividad física y deporte (2015) los reconoce en su artículo 1 como un derecho fundamental para todos. Si no hay dónde practicar cerca, o si no alcanza para quienes viven ahí, ese derecho no se ejerce por igual.</p>
            <p className="text-sm text-tenue">Aquí se miden dos condiciones: que exista un espacio cerca y que alcance. No se mide si es seguro, si cuesta dinero ni si las mujeres pueden usarlo; eso lo preguntan los aportes.</p>
          </section>

          <section className="space-y-3 border-b border-linea p-4">
            <h2 className="font-titulo text-xl font-semibold">Población sin {m.ninguno.replace(/^ning[uú]na? /, "")} a su alcance</h2>
            <table className="w-full text-sm">
              <thead><tr className="text-right text-tenue"><th className="py-1 text-left font-normal">Departamento</th>{RADIOS.map((n) => <th key={n} scope="col" className={`py-1 font-normal ${n === radio ? "font-semibold text-tinta" : ""}`}>{n} km</th>)}</tr></thead>
              <tbody>{filas.map(([n, v]) => <tr key={n} className="border-t border-linea"><th scope="row" className="py-1.5 text-left font-medium">{n}</th>{RADIOS.map((k) => <td key={k} className={`py-1.5 text-right tabular-nums ${k === radio ? "font-semibold" : "text-tenue"}`}>{v[deporte][k].pct_sin_espacio.toFixed(1)} %</td>)}</tr>)}</tbody>
            </table>
            <p className="text-xs text-tenue">Lea las tres columnas juntas. Una conclusión que cambia con la distancia no es firme. Un porcentaje alto también puede venir de canchas que nadie ha mapeado.</p>
          </section>

          <section className="space-y-3 border-b border-linea p-4">
            <h2 className="font-titulo text-xl font-semibold">Donde menos alcanza</h2>
            <ul>{presionados.map((f) => (
              <li key={f.espacio.id}><button className="flex min-h-11 w-full items-center gap-3 rounded px-1 text-left text-sm hover:bg-cancha-claro" onClick={() => { setSel({ espacio: f.espacio.id }); setEnfoque({ lat: f.espacio.lat, lng: f.espacio.lng }); }}>
                <span className="flex-1">{titulo(f.espacio)}<span className="block text-xs text-tenue">{f.espacio.departamento ?? "Sin departamento"} · dependen {aprox(f.dependen)} personas</span></span>
                <span className="text-right font-semibold tabular-nums">{pct(alcanza(f.jugadores, f.dependen, horas))} de 100</span></button></li>))}
            </ul>
            <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar {entero(fichas.length)} espacios en CSV</button>
          </section>

          <section className="space-y-2 border-b border-linea p-4 text-sm">
            <h2 className="font-titulo text-xl font-semibold">Asistencia reportada</h2>
            {aportes.length > 0 ? <>
              <p>{aportes.length === 1 ? "Un aporte aceptado suma" : `${entero(aportes.length)} aportes aceptados suman`} {entero(aportes.reduce((t, a) => t + asistencias(a), 0))} asistencias por semana. Son cálculos de quienes practican, no conteos. Si varias personas describen la misma cancha, se suman; revise los duplicados.</p>
              <ul>{concurridos.map((a) => <li key={a.id}><button className="flex min-h-11 w-full items-center justify-between gap-3 rounded px-1 text-left hover:bg-cancha-claro" onClick={() => { setSel({ aporte: a.id }); setEnfoque({ lat: a.lat, lng: a.lng }); }}>{lugar(a)}<strong className="tabular-nums">{entero(asistencias(a))}</strong></button></li>)}</ul>
            </> : <p className="text-tenue">{base.fallo ? "No se pudo leer la base de aportes. Recargue la página para intentar de nuevo." : base.conectada ? "Todavía no hay aportes aceptados en este territorio." : "La base de aportes todavía no está conectada."}</p>}
          </section>

          <section className="space-y-2 p-4 text-sm text-tenue">
            <h2 className="font-titulo text-xl font-semibold text-tinta">Supuestos y límites</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>Los espacios vienen de OpenStreetMap. Donde nadie ha mapeado, la presión sale más alta de lo real.</li>
              <li>Horas de uso, {SESION.toString()} horas por sesión y jugadores por cancha son supuestos. Mueva las horas y vea cuánto cambia.</li>
              <li>Se quitaron {terr.resumen.descartados_por_acceso_cerrado} espacios privados y {terr.resumen.descartados_por_doble_dibujo} dibujos que repetían a otro o eran solo una pieza. De {entero(terr.resumen.sin_dato_de_acceso)} no se sabe si son de libre acceso y se cuentan como abiertos.</li>
              <li>En el país, {entero(terr.resumen.en_centro_educativo)} están dentro de escuelas o universidades y se cuentan como abiertos. Si no lo estuvieran, la población sin ningún espacio a 1 km pasaría de {centros.todos["1"].abiertos} % a {centros.todos["1"].cerrados} %, y sin cancha de baloncesto, de {centros.baloncesto["1"].abiertos} % a {centros.baloncesto["1"].cerrados} %.</li>
              <li>Distancia en línea recta. La población se ajustó a los totales por departamento del censo de 2024, que suman 5,922,921; el total nacional publicado es 6,029,976. La diferencia podría ser población que el censo no ubicó en ningún departamento; falta confirmarlo.</li>
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}

function Leyenda({ aportes }: { aportes: boolean }) {
  return (
    <>
      <summary className="cursor-pointer font-semibold">Qué significan los colores</summary>
      <p className="my-2">De cada 100 personas, cuántas podrían practicar una vez por semana:</p>
      {TRAMOS_PRESION.map((x) => <p key={x.texto} className="flex items-center gap-2"><span className="size-3 shrink-0 border border-black/15" style={{ background: x.color }} />{x.texto}</p>)}
      <p className="mt-2 flex items-center gap-2"><span className="size-3 shrink-0 rounded-full border border-tinta bg-[#f2a600]" />Más grande, más gente depende</p>
      {aportes && <p className="flex items-center gap-2"><span className="size-3 shrink-0 rounded-full bg-cancha" />Asistencia reportada</p>}
    </>
  );
}

function Encabezado({ titulo: t, cerrar }: { titulo: string; cerrar: () => void }) {
  return <div className="flex items-start justify-between gap-3"><h2 className="font-titulo text-2xl font-semibold leading-tight">{t}</h2><button onClick={cerrar} aria-label="Cerrar" className="grid size-10 shrink-0 place-items-center rounded hover:bg-white"><X size={18} /></button></div>;
}

function Detalle({ f, horas, radio, aportes, cerrar }: { f: Ficha; horas: number; radio: number; aportes: Aporte[]; cerrar: () => void }) {
  const cupo = turnos(f.jugadores, horas);
  // Varias personas pueden describir la misma cancha: se promedian, no se suman
  const van = aportes.length ? aportes.reduce((s, a) => s + asistencias(a), 0) / aportes.length : null;
  return (
    <section className="space-y-2 border-b border-linea bg-cancha-claro p-4" aria-label="Espacio seleccionado">
      <Encabezado titulo={titulo(f.espacio)} cerrar={cerrar} />
      <p><strong className="text-xl">{pct(alcanza(f.jugadores, f.dependen, horas))} de cada 100</strong> personas que dependen de este espacio podrían practicar una vez por semana.</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt className="text-tenue">Personas que dependen, a menos de {radio} km</dt><dd className="text-right font-semibold tabular-nums">{aprox(f.dependen)}</dd>
        <dt className="text-tenue">Turnos posibles por semana</dt><dd className="text-right font-semibold tabular-nums">{aprox(cupo)}</dd>
        <dt className="text-tenue">Asistencias reportadas por semana</dt><dd className="text-right font-semibold tabular-nums">{van === null ? "Sin aportes" : entero(van)}</dd>
        {van !== null && <><dt className="text-tenue">Parte del cupo que se usa</dt><dd className="text-right font-semibold tabular-nums">{entero((100 * van) / cupo)} %</dd></>}
      </dl>
      <p className="text-xs text-tenue">La gente se reparte entre todas las opciones a su alcance, según cercanía y tamaño.</p>
    </section>
  );
}
