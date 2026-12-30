"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Aporte, Reportes } from "@/lib/aportes";
import { AMSS, type Encima, SOLO_AMSS, TEMAS, type Tema } from "@/lib/capas";
import { type Entidad, type Lugar, type Sede, type Ubicada, cargarDepartamentos, cargarEspacios, cargarIndes, cargarLugares, cargarSedes, metros } from "@/lib/datos";
import { irA } from "@/lib/ir";
import type { Punto } from "@/lib/mapa";
import { type CeldaValor, DEPORTES_MODELO, type Deporte, type EspacioPresion, type Ficha, HORAS, type ResumenPresion, asistencias } from "@/lib/presion";
import type { Candidato, Patrones } from "@/lib/patrones";
import { type Alcance, BUS, type Movilidad, type Parada, type ResumenTraslado, type Zona } from "@/lib/traslado";
import Capas, { Clave } from "./analisis/Capas";
import FichaInstalacion from "./FichaInstalacion";
import Firmeza, { FichaCandidato, PorVerificar } from "./analisis/Patrones";
import PanelPresion, { AsistenciaEquipo, AsistenciaPorLugar, FichaAporte, FichaEspacio, RADIOS } from "./analisis/Presion";
import PanelPresionSedes, { FichaSede } from "./analisis/PresionSedes";
import PanelPunto, { type Escenario } from "./analisis/Punto";
import PanelTraslado from "./analisis/Traslado";
import PanelViajes from "./analisis/Viajes";
import PanelZonas from "./analisis/Zonas";
import { Opciones, boton, campo } from "./analisis/comunes";
import { csv, descargar } from "@/lib/exportar";
import type { NivelPresion, PresionSedes } from "@/lib/sedes";
import { dia } from "@/lib/solicitudes";
import { type ModoViajes, type Viajes, trazos } from "@/lib/viajes";

const MapaCapas = dynamic(() => import("./analisis/MapaCapas"), { ssr: false });

type Vista = "presion" | "traslado" | "zonas";
/** Cada vista abre con el mapa que responde su pregunta; después la persona cambia las capas que quiera */
const VISTAS: Record<Vista, { nombre: string; tema: Tema; encima: Encima[] }> = {
  presion: { nombre: "Presión", tema: "presion", encima: ["espacios"] },
  traslado: { nombre: "Traslado", tema: "pie", encima: ["indes"] },
  zonas: { nombre: "Dónde actuar", tema: "pie", encima: ["zonas", "candidatos"] },
};
/** La vista «Presión» según el nivel: qué se pinta y qué va encima */
const POR_NIVEL: Record<NivelPresion, { nombre: string; tema: Tema; encima: Encima }> = {
  espacios: { nombre: "Espacios", tema: "presion", encima: "espacios" },
  municipal: { nombre: "Sedes municipales", tema: "sedes-municipal", encima: "sedes" },
  nacional: { nombre: "Sedes nacionales", tema: "sedes-nacional", encima: "sedes" },
};
const NINGUNA: never[] = [], OPACIDAD = 0.8;

type Base = { espacios: Map<string, Entidad>; indes: Ubicada[]; sedes: Sede[]; departamentos: GeoJSON.FeatureCollection; lugares: Lugar[]; nombres: string[]; aportes: Aporte[]; conectada: boolean; fallo?: boolean };
type Territorio = { depto: string; resumen: ResumenPresion; sedes: PresionSedes; traslado: ResumenTraslado; movilidad: Movilidad; patrones: Patrones; candidatos: Candidato[]; modelo: Record<string, EspacioPresion>; reportes: Reportes | null };
/** La institución que mira. `departamento` null: su cuenta cubre todo el país. Lo que puede ver lo limita el servidor, no esta página. */
type CuentaAbierta = { nombre: string; vence: string; departamento: string | null };
type Seleccion = { espacio?: string; aporte?: string; punto?: Punto; zona?: Zona; candidato?: Candidato; sede?: Ubicada; lugar?: string };

let saliendo = false;
async function pedir<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (r.status === 401) {
    // Se piden varias capas a la vez: se sale una sola vez, y sin mostrar un error que ya no viene al caso
    if (!saliendo) irA("/acceso");
    saliendo = true;
    return new Promise<T>(() => {});
  }
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? "No se pudo cargar el análisis.");
  return r.json();
}
const guardadas = new Map<string, Promise<CeldaValor[]>>();
/** Celdas de una o dos columnas. Se guardan mientras la página está abierta: cambiar de capa y volver no las pide otra vez. */
function pedirCeldas(columnas: string[], depto: string) {
  const url = `/api/analisis/celdas?${new URLSearchParams({ columnas: columnas.join(","), ...(depto && { departamento: depto }) })}`;
  let p = guardadas.get(url);
  if (!p) {
    p = pedir<{ filas: CeldaValor[] }>(url).then((c) => c.filas);
    p.catch(() => guardadas.delete(url));
    guardadas.set(url, p);
  }
  return p;
}
/** Habitantes a una distancia en línea recta de un punto, y cuántos de ellos no tienen hoy ninguna opción por calle */
function alrededor(p: Punto, celdas: CeldaValor[], km: number) {
  let gente = 0, sin = 0;
  for (const c of celdas) if (metros(p.lat, p.lng, c[0], c[1]) <= km * 1000) { gente += c[2]; if (c[3] === 0) sin += c[2]; }
  return { gente, sin };
}

/** `cuenta` null: es el equipo, que además ve los aportes uno por uno y puede cambiar de territorio */
export default function Analisis({ cuenta }: { cuenta: CuentaAbierta | null }) {
  const equipo = !cuenta, fijo = cuenta?.departamento ?? null;
  const [base, setBase] = useState<Base | null>(null);
  const [terr, setTerr] = useState<Territorio | null>(null);
  const [celdas, setCeldas] = useState<CeldaValor[]>(NINGUNA);
  const [pintado, setPintado] = useState<{ tema: Tema; celdas: CeldaValor[] }>({ tema: "nada", celdas: NINGUNA });
  const [paradas, setParadas] = useState<Parada[]>(NINGUNA);
  const [viajes, setViajes] = useState<{ depto: string; datos: Viajes } | null>(null);
  const [modoViajes, setModoViajes] = useState<ModoViajes>("principal");
  const [distrito, setDistrito] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [vista, setVista] = useState<Vista>("presion");
  const [tema, setTema] = useState<Tema>(VISTAS.presion.tema);
  const [encima, setEncima] = useState<ReadonlySet<Encima>>(new Set(VISTAS.presion.encima));
  const [opacidad, setOpacidad] = useState(OPACIDAD);
  const [depto, setDepto] = useState(fijo ?? "");
  const [deporte, setDeporte] = useState<Deporte>("todos");
  const [radio, setRadio] = useState(2);
  const [nivel, setNivel] = useState<NivelPresion>("espacios");
  const [paso, setPaso] = useState(1);
  const [horas, setHoras] = useState(HORAS.medio);
  const [bus, setBus] = useState<Escenario>({ kmh: BUS.kmh.medio, espera: BUS.espera.medio });
  const [sel, setSel] = useState<Seleccion>({});
  const [ruta, setRuta] = useState<[number, number][] | null>(null);
  const [alcance, setAlcance] = useState<Alcance | null>(null);
  const [enfoque, setEnfoque] = useState<(Punto & { zoom?: number }) | null>(null);
  const mapa = useRef<HTMLElement>(null), panel = useRef<HTMLElement>(null);

  useEffect(() => {
    Promise.all([cargarEspacios(), cargarDepartamentos(), cargarLugares(), cargarIndes(), cargarSedes(), equipo ? pedir<{ conectada: boolean; filas: Aporte[] }>("/api/aportes?estado=aceptado").catch(() => ({ conectada: false, fallo: true, filas: [] })) : { conectada: false, filas: [] }])
      .then(([e, d, l, i, s, a]) => setBase({ espacios: new Map(e.map((x) => [x.properties.id, x])), indes: i, sedes: s, departamentos: d, lugares: l, nombres: d.features.map((f) => String(f.properties?.nombre)).sort((x, y) => x.localeCompare(y, "es")), conectada: a.conectada, fallo: "fallo" in a, aportes: a.filas }))
      .catch((e: Error) => setError(e.message));
  }, [equipo]);

  useEffect(() => {
    let vigente = true;
    const q = depto ? `?departamento=${encodeURIComponent(depto)}` : "";
    Promise.all([pedir<ResumenPresion>(`/api/analisis/resumen${q}`), pedir<ResumenTraslado>(`/api/analisis/traslado${q}`), pedir<Movilidad>(`/api/analisis/movilidad${q}`), pedir<Patrones>(`/api/analisis/patrones${q}`), pedir<Candidato[]>(`/api/analisis/candidatos${q}`), pedir<Record<string, EspacioPresion>>(`/api/analisis/espacios${q}`), pedir<PresionSedes>(`/api/analisis/sedes${q}`), equipo ? null : pedir<Reportes>(`/api/analisis/aportes${q}`).catch(() => null)])
      .then(([resumen, traslado, movilidad, patrones, candidatos, modelo, sedes, reportes]) => {
        if (!vigente) return;
        setTerr({ depto, resumen, sedes, traslado, movilidad, patrones, candidatos, modelo, reportes });
        // Un territorio fuera del área metropolitana no tiene estas capas: se quitan, no se dejan vacías
        if (!movilidad.amss) { setTema((t) => (SOLO_AMSS.has(t) ? "pie" : t)); setEncima((s) => new Set([...s].filter((e) => !SOLO_AMSS.has(e)))); }
      }).catch((e: Error) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [depto, equipo]);

  // Las de presión hacen falta siempre: dicen cuánta gente alrededor de un punto no tiene nada a su alcance
  useEffect(() => {
    let vigente = true;
    pedirCeldas([`${deporte}-${radio}`], depto).then((c) => vigente && setCeldas(c)).catch((e: Error) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [deporte, radio, depto]);

  const km = (n: "municipal" | "nacional") => terr?.sedes[n].radios_km[paso] ?? 0;
  const columnas = TEMAS[tema].columnas(deporte, radio, { municipal: km("municipal"), nacional: km("nacional") }).join(",");
  useEffect(() => {
    let vigente = true;
    // El color y sus datos cambian juntos: nunca se pinta un tema con las cifras de otro
    (columnas ? pedirCeldas(columnas.split(","), depto) : Promise.resolve(NINGUNA))
      .then((c) => vigente && setPintado({ tema, celdas: c })).catch((e: Error) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [tema, columnas, depto]);

  const quiereParadas = encima.has("paradas") && !paradas.length;
  useEffect(() => { if (quiereParadas) pedir<Parada[]>("/api/analisis/paradas").then(setParadas).catch((e: Error) => setError(e.message)); }, [quiereParadas]);

  const quiereViajes = vista === "traslado" || encima.has("trabajo");
  useEffect(() => {
    if (!quiereViajes) return;
    let vigente = true;
    pedir<Viajes>(`/api/analisis/viajes${depto ? `?departamento=${encodeURIComponent(depto)}` : ""}`).then((datos) => vigente && setViajes({ depto, datos })).catch((e: Error) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [quiereViajes, depto]);

  const fichas = useMemo(() => {
    if (!base || !terr) return NINGUNA;
    return Object.entries(terr.modelo).flatMap(([id, m]): Ficha[] => {
      const e = base.espacios.get(id)?.properties, n = m.dependen[deporte]?.[RADIOS.indexOf(radio)];
      return e && n !== undefined ? [{ espacio: e, jugadores: m.jugadores[deporte], dependen: n }] : [];
    }).sort((a, b) => a.dependen - b.dependen);
  }, [base, terr, deporte, radio]);
  const aportes = useMemo(() => (base?.aportes ?? []).filter((a) => !depto || celdas.some((c) => metros(a.lat, a.lng, c[0], c[1]) < 1000)), [base, depto, celdas]);
  const instalaciones = useMemo(() => (base?.indes ?? NINGUNA).filter((i: Ubicada) => !depto || i.departamento === depto), [base, depto]);
  // Municipal incluye las de nivel mayor, así que sirve también cuando se miran todos los espacios
  const nivelSede = nivel === "nacional" ? "nacional" : "municipal", lugar = terr?.sedes[nivelSede].lista.find((s) => s.id === sel.lugar) ?? null;
  const espacio = fichas.find((f) => f.espacio.id === sel.espacio) ?? null, reporte = aportes.find((a) => a.id === sel.aporte) ?? null;
  // Asistencias por semana en el espacio elegido. Varias personas pueden describir el mismo: se promedian, no se suman
  const van = useMemo(() => {
    if (!espacio) return null;
    if (!equipo) return terr?.reportes?.lugares.find((l) => l.id === espacio.espacio.id)?.asistencias ?? null;
    const suyos = aportes.filter((a) => a.espacio_mapa === espacio.espacio.id);
    return suyos.length ? suyos.reduce((s, a) => s + asistencias(a), 0) / suyos.length : null;
  }, [espacio, equipo, terr, aportes]);
  const susViajes = viajes && viajes.depto === terr?.depto ? viajes.datos : null;
  const flujos = useMemo(() => (susViajes ? trazos(susViajes, terr!.depto, modoViajes, distrito) : NINGUNA), [susViajes, terr, modoViajes, distrito]);
  const nombreDistrito = distrito != null ? susViajes?.distritos[distrito]?.[0] ?? null : null;
  const cercania = useMemo(() => (sel.punto && !sel.zona ? alrededor(sel.punto, celdas, radio) : null), [sel, celdas, radio]);
  const vecinos = useMemo(() => (reporte ? alrededor(reporte, celdas, radio).gente : 0), [reporte, celdas, radio]);

  const elegir = useCallback((s: Seleccion, ir?: Punto) => {
    setSel(s);
    setRuta(null);
    setAlcance(null);
    if (!ir) return void panel.current?.scrollTo({ top: 0 });
    setEnfoque({ lat: ir.lat, lng: ir.lng });
    // Desde una lista: el detalle sale arriba, y en el teléfono el mapa quedó fuera de la vista
    panel.current?.scrollTo({ top: 0 });
    mapa.current?.scrollIntoView({ block: "nearest" });
  }, []);
  const cerrar = useCallback(() => elegir({}), [elegir]);

  if (!base || !terr) {
    return <main className="grid min-h-[60dvh] place-items-center p-6 text-center">{error ? <div><p className="mb-3">{error}</p><button className={boton} onClick={() => window.location.reload()}>Reintentar</button></div> : <p>Cargando el análisis…</p>}</main>;
  }

  const zonas = terr.traslado.zonas[deporte][radio][terr.depto || "pais"] ?? NINGUNA;
  const conSedes = vista === "presion" && nivel !== "espacios";
  const poner = (t: Tema, e: Encima[]) => { setTema(t); setEncima((s) => new Set([...e, ...(s.has("satelite") ? ["satelite" as const] : [])])); elegir({}); };
  const abrirNivel = (n: NivelPresion) => { setNivel(n); poner(POR_NIVEL[n].tema, [POR_NIVEL[n].encima]); };
  const abrir = (v: Vista) => { setVista(v); if (v === "presion") abrirNivel(nivel); else poner(VISTAS[v].tema, VISTAS[v].encima); };
  // Lo que solo cubre el área metropolitana lleva el mapa hasta ella
  const mirar = (k: Tema | Encima) => { if (SOLO_AMSS.has(k)) setEnfoque({ ...AMSS }); };
  const pintar = (t: Tema) => { setTema(t); mirar(t); };
  const alternar = (e: Encima) => {
    if (!encima.has(e)) mirar(e);
    // Con la imagen debajo, los hexágonos se aclaran para que se vea; la persona puede moverlo
    if (e === "satelite") setOpacidad(encima.has(e) ? OPACIDAD : 0.45);
    setEncima((s) => { const n = new Set(s); if (!n.delete(e)) n.add(e); return n; });
  };
  // Los viajes se leen mejor sin color debajo
  const verViajes = () => { if (!encima.has("trabajo")) { setTema("nada"); alternar("trabajo"); } };
  const alElegirDistrito = (k: number | null) => {
    setDistrito(k);
    if (k == null || !susViajes) return;
    verViajes();
    const [, , lat, lng] = susViajes.distritos[k];
    setEnfoque({ lat, lng, zoom: 10.5 });
  };
  const salir = async () => { await fetch("/api/sesion", { method: "DELETE" }); irA("/acceso"); };
  const alElegirZona = (z: Zona) => elegir({ punto: z, zona: z }, z);
  const bajarCandidatos = () => descargar(`por-verificar${terr.depto ? `-${terr.depto}` : ""}.csv`, csv([
    ["nombre", "departamento", "lat", "lng", "personas_sin_espacio_a_2km", "fuente"], ...terr.candidatos.map((c) => [c.nombre, c.departamento, c.lat, c.lng, c.sin_espacio_cerca, "Overture Places, sin verificar"]),
  ]), "text/csv;charset=utf-8");

  return (
    <main>
      <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 text-sm ${equipo ? "bg-aviso-fondo text-aviso" : "bg-cancha-claro"}`}>
        {cuenta ? <p className="[overflow-wrap:anywhere]"><strong>{cuenta.nombre}.</strong> {fijo ?? "Todo el país"}, hasta el {dia(cuenta.vence)}.</p>
          : <p><strong>Vista del equipo.</strong> Una institución con acceso a {terr.depto || "todo el país"} ve lo mismo, menos los aportes uno por uno.</p>}
        <div className="flex flex-wrap gap-x-4 font-medium">{(equipo ? [["/revision", "Revisar aportes"], ["/solicitudes", "Solicitudes"], ["/instituciones", "Cuentas"]] : [["/institucion", "Su cuenta"]]).map(([a, n]) => <Link key={a} href={a} className="underline underline-offset-2">{n}</Link>)}<button onClick={salir} className="underline underline-offset-2">Salir</button></div>
      </div>
      {error && <p role="alert" className="flex flex-wrap items-center gap-3 border-b border-linea bg-white px-4 py-2 text-sm">{error}<button className={boton} onClick={() => window.location.reload()}>Recargar</button></p>}
      <div className="flex flex-col lg:h-[calc(100dvh-6rem)] lg:flex-row-reverse">
        <section ref={mapa} className="relative isolate h-[55dvh] min-h-80 shrink-0 lg:h-auto lg:flex-1" aria-label="Mapa">
          <MapaCapas departamentos={base.departamentos} lugares={base.lugares} territorio={terr.depto} tema={pintado.tema} celdas={pintado.celdas} horas={horas} opacidad={opacidad} encima={encima}
            fichas={fichas} aportes={aportes} zonas={zonas} flujos={flujos} paradas={paradas} candidatos={terr.candidatos} indes={instalaciones} sedes={terr.sedes[nivelSede].lista} pasoSede={paso} radio={lugar ? 0 : radio} centro={sel.punto ?? sel.candidato ?? sel.sede ?? lugar ?? reporte ?? espacio?.espacio ?? null} ruta={ruta} alcance={alcance} enfoque={enfoque}
            alElegir={(f) => elegir({ espacio: f.espacio.id })} alElegirAporte={(a) => elegir({ aporte: a.id })} alElegirZona={alElegirZona} alElegirCandidato={(c) => elegir({ candidato: c })} alElegirIndes={(i) => elegir({ sede: i })} alElegirSede={(s) => elegir({ lugar: s.id })} alTocar={(p) => elegir({ punto: p })} alFallarOficial={() => setError("El geoportal de la OPAMSS no respondió. Sus capas pueden verse incompletas.")} alFallarSatelite={() => setError("La imagen satelital no cargó completa. El resto del mapa sigue funcionando.")} />
          <Capas metropolitano={terr.movilidad.amss != null} tema={tema} alTema={pintar} encima={encima} alEncima={alternar} opacidad={opacidad} alOpacidad={setOpacidad} aportes={aportes.length > 0} distrito={nombreDistrito} />
        </section>

        <aside ref={panel} className="w-full border-linea bg-white lg:w-[27rem] lg:overflow-y-auto lg:border-r" aria-label="Resultados">
          <details className="border-b border-linea px-4 py-2 lg:hidden"><summary className="min-h-8 cursor-pointer text-sm font-semibold leading-8">Qué significan los colores</summary><Clave tema={tema} encima={encima} aportes={aportes.length > 0} distrito={nombreDistrito} /></details>
          <nav className="flex border-b border-linea" aria-label="Vistas del análisis">
            {(Object.keys(VISTAS) as Vista[]).map((v) => <button key={v} aria-current={vista === v ? "page" : undefined} onClick={() => abrir(v)} className={`min-h-12 flex-1 border-b-3 px-2 font-medium ${vista === v ? "border-cancha text-cancha" : "border-transparent text-tenue hover:text-cancha"}`}>{VISTAS[v].nombre}</button>)}
          </nav>
          <div className="grid grid-cols-2 gap-3 border-b border-linea p-4 text-sm font-medium">
            {!fijo && <label>Territorio<select className={campo} value={depto} onChange={(e) => { setDepto(e.target.value); setDistrito(null); elegir({}); setEnfoque(null); }}><option value="">Todo el país</option>{base.nombres.map((n) => <option key={n}>{n}</option>)}</select></label>}
            {vista === "presion" && <div className="col-span-2">Qué se mira<div className="mt-1 font-normal"><Opciones nombre="Qué se mira" valor={nivel} opciones={(Object.keys(POR_NIVEL) as NivelPresion[]).map((n) => [n, POR_NIVEL[n].nombre] as const)} alCambiar={abrirNivel} /></div></div>}
            {conSedes ? <label>Hasta dónde viaja la gente<select className={campo} value={paso} onChange={(e) => setPaso(Number(e.target.value))}>{terr.sedes[nivelSede].radios_km.map((n, i) => <option key={n} value={i}>{n} km por calle</option>)}</select></label> : <label>Deporte<select className={campo} value={deporte} onChange={(e) => setDeporte(e.target.value as Deporte)}>{(Object.keys(DEPORTES_MODELO) as Deporte[]).map((k) => <option key={k} value={k}>{DEPORTES_MODELO[k].nombre}</option>)}</select></label>}
            {vista !== "traslado" && !conSedes && <label>Hasta dónde camina la gente<select className={campo} value={radio} onChange={(e) => setRadio(Number(e.target.value))}>{RADIOS.map((n) => <option key={n} value={n}>{n} km por calle</option>)}</select></label>}
            {vista === "presion" && !conSedes && <label>Uso posible: {horas} horas a la semana<input type="range" className="mt-3 w-full accent-cancha" min={HORAS.min} max={HORAS.max} step={7} value={horas} onChange={(e) => setHoras(Number(e.target.value))} /></label>}
          </div>

          {sel.punto && <PanelPunto punto={sel.punto} zona={sel.zona ?? null} deporte={deporte} radio={radio} donde={terr.depto} espacios={base.espacios} indes={base.indes} sedes={base.sedes} cercania={cercania} bus={bus} alBus={setBus} pedir={pedir} alTrazar={setRuta} alAlcanzar={setAlcance} cerrar={cerrar} />}
          {sel.candidato && <FichaCandidato c={sel.candidato} cerrar={cerrar} />}
          {sel.sede && <FichaInstalacion i={sel.sede} cerrar={cerrar}><button className={boton} onClick={() => elegir({ punto: { lat: sel.sede!.lat, lng: sel.sede!.lng } })}>Ver qué hay alrededor</button></FichaInstalacion>}
          {lugar && <FichaSede s={lugar} p={terr.sedes[nivelSede]} paso={paso} cerrar={cerrar}><button className={boton} onClick={() => elegir({ punto: { lat: lugar.lat, lng: lugar.lng } })}>Ver qué hay alrededor</button></FichaSede>}
          {espacio && <FichaEspacio f={espacio} horas={horas} radio={radio} van={van} cerrar={cerrar} />}
          {reporte && <FichaAporte a={reporte} vecinos={vecinos} radio={radio} depto={terr.depto} cerrar={cerrar} />}
          {!sel.punto && !sel.candidato && !sel.sede && !lugar && !espacio && !reporte && <p className="border-b border-linea p-4 text-sm">Toque cualquier punto del mapa para trazar el camino a los espacios más cercanos, ver hasta dónde se llega a pie y qué cambiaría con uno nuevo. {conSedes ? "Toque un círculo para ver cuánta gente depende de esa sede." : "Al acercarse, toque un círculo para ver su presión."}</p>}

          {conSedes && <PanelPresionSedes key={nivelSede} p={terr.sedes[nivelSede]} nivel={nivelSede} paso={paso} depto={terr.depto} alElegir={(s) => { elegir({ lugar: s.id }, s); setEnfoque({ lat: s.lat, lng: s.lng, zoom: nivelSede === "nacional" ? 9.5 : 11 }); }} />}
          {vista === "presion" && !conSedes && <PanelPresion firmeza={<Firmeza p={terr.patrones} depto={terr.depto} deporte={deporte} radio={radio} viendo={tema === "patron"} alVer={() => pintar(tema === "patron" ? "presion" : "patron")} />} patrones={terr.patrones} resumen={terr.resumen} depto={terr.depto} deporte={deporte} radio={radio} horas={horas} fichas={fichas} alElegir={(id, p) => elegir({ espacio: id }, p)}
            asistencia={equipo ? <AsistenciaEquipo aportes={aportes} conectada={base.conectada} fallo={base.fallo} alElegir={(id, p) => elegir({ aporte: id }, p)} /> : <AsistenciaPorLugar r={terr.reportes} espacios={base.espacios} alElegir={(id, p) => elegir({ espacio: id }, p)} />} />}
          {vista === "traslado" && <PanelTraslado t={terr.traslado} mov={terr.movilidad} tema={tema} encima={encima} alTema={pintar} alEncima={alternar} depto={terr.depto} deporte={deporte} bus={bus} alBus={setBus} viajes={<PanelViajes v={susViajes} depto={terr.depto} pctSale={terr.traslado.total.pct_trabaja_en_otro_distrito} modo={modoViajes} alModo={(m) => { setModoViajes(m); verViajes(); }} distrito={distrito} alDistrito={alElegirDistrito} irAlMapa={() => mapa.current?.scrollIntoView({ block: "nearest" })} viendo={encima.has("trabajo")} alVer={() => { if (!encima.has("trabajo")) return verViajes(); alternar("trabajo"); if (tema === "nada") setTema("pie"); }} />} />}
          {vista === "zonas" && <PanelZonas zonas={zonas} lugares={base.lugares} deporte={deporte} radio={radio} depto={terr.depto} sin={terr.resumen.total[deporte][radio].sin_espacio} elegida={sel.zona ?? null} alElegir={alElegirZona} pocoDibujados={Object.entries(terr.patrones.mapeo.departamentos).filter(([, x]) => x.poco_dibujado).map(([n]) => n)} verificar={<PorVerificar candidatos={terr.candidatos} deporte={deporte} alElegir={(c) => elegir({ candidato: c }, c)} alBajar={bajarCandidatos} />} />}
        </aside>
      </div>
    </main>
  );
}
