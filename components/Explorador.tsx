"use client";

import { Crosshair, Download, Link2, Ruler, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  type Analisis, type Celda, DEPORTES, DESTINOS, type Datos, type Espacio, FUERA, GRUPOS, type Grupo, NIVELES, type Nivel, type Sede, type SedeUniversitaria, type Ubicada, type Universidad,
  analizar, cargarCeldas, cargarDatos, cargarUniversidades, distancia, entero, grupoDe, metros, motivo, nivelDe, sinTildes, superficie, tipo, titulo, tramosDe,
} from "@/lib/datos";
import { aEnlace, aportarCerca, deEnlace } from "@/lib/enlaces";
import { aCSV, aGeoJSON, aKML, descargar } from "@/lib/exportar";
import type { Punto } from "@/lib/mapa";
import FichaInstalacion from "./FichaInstalacion";
import FichaUniversidad, { subtitulo } from "./FichaUniversidad";

const Mapa = dynamic(() => import("./Mapa"), { ssr: false });

const EJEMPLOS = [
  { nombre: "Estadio Mágico González", busca: "Mágico" },
  { nombre: "Estadio de Sonsonate", busca: "Ana Mercedes Campos" },
];
const TODOS = Object.keys(GRUPOS) as Grupo[], ORDEN: Nivel[] = ["3", "2", "1", "0"];
const NINGUNA: Ubicada[] = [], NADA: SedeUniversitaria[] = [];
const MIA = "Mi ubicación";
/** Los enlaces solo traen coordenadas: el nombre se busca aquí, para que nadie pueda poner texto propio en la página. */
function nombrar(d: Datos, p: Punto) {
  const es = (q: Punto) => Math.abs(q.lat - p.lat) < 1.1e-5 && Math.abs(q.lng - p.lng) < 1.1e-5;
  const lugar = d.lugares.find((l) => es({ lat: l[3], lng: l[4] })), espacio = d.espacios.find((e) => es(e.properties))?.properties;
  return d.indes.find(es)?.nombre ?? lugar?.[0] ?? (espacio && titulo(espacio)) ?? `Punto ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
}
const boton = "inline-flex min-h-10 items-center gap-2 rounded border border-linea bg-white px-3 text-sm font-medium hover:border-cancha hover:text-cancha";

export default function Explorador() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [celdas, setCeldas] = useState<Celda[] | null>(null);
  const [error, setError] = useState("");
  const [grupos, setGrupos] = useState<Grupo[]>(TODOS);
  const [nivel, setNivel] = useState<Nivel | "">("");
  const [verFuera, setVerFuera] = useState(false);
  const [verIndes, setVerIndes] = useState(true);
  const [sede, setSede] = useState<Ubicada | null>(null);
  const [superior, setSuperior] = useState<SedeUniversitaria[]>(NADA);
  const [verSuperior, setVerSuperior] = useState(false);
  const [universidad, setUniversidad] = useState<Universidad | null>(null);
  const [depto, setDepto] = useState("");
  const [destino, setDestino] = useState<number | null>(null);
  const [seleccion, setSeleccion] = useState<Espacio | null>(null);
  const [lugares, setLugares] = useState<Analisis[]>([]);
  const [enfoque, setEnfoque] = useState<{ punto: Punto; zoom: number; forma?: GeoJSON.Geometry | null } | null>(null);
  const [medida, setMedida] = useState<Punto[] | null>(null);
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");

  const cargar = () => { setError(""); cargarDatos().then(setDatos).catch((e: Error) => setError(e.message)); };
  useEffect(() => { cargarDatos().then(setDatos).catch((e: Error) => setError(e.message)); }, []);
  useEffect(() => {
    if (!datos) return;
    cargarUniversidades().then(setSuperior).catch(() => {}); // sin ellas el mapa sirve igual: la capa solo no aparece
    const pedidos = deEnlace(window.location.hash);
    cargarCeldas().then((c) => {
      setCeldas(c);
      const hechos = pedidos.map((p) => analizar(datos, c, nombrar(datos, p), p.lat, p.lng)).filter((h) => h.radios[2].habitantes > 0);
      if (!hechos.length) return;
      setLugares(hechos);
      setEnfoque({ punto: hechos[hechos.length - 1], zoom: hechos.length > 1 ? 9 : 12 });
      // Sin un enlace pedido no se avisa todavía: se vuelve a pedir cuando la persona consulte un lugar
    }).catch(() => { if (pedidos.length) setAviso("No se pudo cargar la población. Recargue la página para ver los lugares del enlace."); });
  }, [datos]);

  const visibles = useMemo(
    () => (datos?.espacios ?? []).filter(({ properties: e }) =>
      grupos.includes(grupoDe(e)) && (nivel ? nivelDe(e) === nivel : verFuera || !e.fuera) && (!depto || e.departamento === depto)),
    [datos, grupos, nivel, verFuera, depto],
  );
  const conteo = useMemo(() => {
    const c: Record<Grupo, number> = { futbol: 0, baloncesto: 0, otro: 0, sin_dato: 0 };
    const n: Record<Nivel, number> = { "3": 0, "2": 0, "1": 0, "0": 0 };
    let fuera = 0;
    for (const { properties: e } of datos?.espacios ?? [])
      if (!depto || e.departamento === depto) { const suyo = nivelDe(e); if (!suyo) fuera++; else { n[suyo]++; if (!nivel || suyo === nivel) c[grupoDe(e)]++; } }
    return { ...c, fuera, niveles: n };
  }, [datos, depto, nivel]);
  const sedes = useMemo(() => (datos?.indes ?? []).filter((i) => !depto || i.departamento === depto), [datos, depto]);
  const universidades = useMemo(() => superior.filter(({ properties: u }) => u.lat != null && (!depto || u.departamento === depto)), [superior, depto]);
  const departamentos = useMemo(() => [...new Set((datos?.espacios ?? []).map((e) => e.properties.departamento).filter((d): d is string => !!d))].sort((a, b) => a.localeCompare(b, "es")), [datos]);

  const sugerencias = useMemo(() => {
    const q = sinTildes(texto.trim());
    if (!datos || q.length < 3) return [];
    const r: { clave: string; nombre: string; detalle: string; lat: number; lng: number; universidad?: Universidad }[] = [
      ...datos.indes.filter((i) => sinTildes(i.nombre).includes(q)).map((i) => ({ clave: i.numero, nombre: i.nombre, detalle: `Instalación del INDES · ${i.departamento}`, lat: i.lat, lng: i.lng })),
      ...datos.espacios.filter((e) => e.properties.nombre && !e.properties.fuera && sinTildes(e.properties.nombre).includes(q)).map(({ properties: e }) => ({ clave: e.id, nombre: e.nombre!, detalle: `${tipo(e)} · ${e.departamento ?? "sin departamento"}`, lat: e.lat, lng: e.lng })),
      ...datos.lugares.filter((l) => sinTildes(l[0]).includes(q)).map((l, i) => ({ clave: `${l[0]}-${l[3]}-${i}`, nombre: l[0], detalle: `Lugar poblado · ${l[1] ?? "sin departamento"}`, lat: l[3], lng: l[4] })),
      ...superior.filter(({ properties: u }) => u.lat != null && sinTildes(`${u.institucion} ${u.siglas}`).includes(q)).map(({ properties: u }) => ({ clave: `sup-${u.id}`, nombre: u.institucion, detalle: subtitulo(u), lat: u.lat!, lng: u.lng!, universidad: u })),
    ];
    return r.sort((a, b) => Number(!sinTildes(a.nombre).startsWith(q)) - Number(!sinTildes(b.nombre).startsWith(q)) || a.nombre.localeCompare(b.nombre, "es")).slice(0, 8);
  }, [datos, superior, texto]);

  const agregar = async (nuevos: { nombre: string; lat: number; lng: number }[], zoom = 12) => {
    if (!datos || !nuevos.length) return;
    // La dirección abierta ya no describe lo que se ve
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    if (!celdas) setAviso("Cargando la población…");
    const gente = celdas ?? await cargarCeldas().catch(() => null);
    if (!gente) return setAviso("No se pudo cargar la población. Revise su conexión e inténtelo otra vez.");
    setCeldas(gente);
    const hechos = nuevos.map((n) => analizar(datos, gente, n.nombre, n.lat, n.lng));
    const fuera = hechos.find((h) => h.radios[2].habitantes === 0);
    if (fuera) return setAviso("Ese punto está fuera del territorio con datos.");
    setAviso(""); setSeleccion(null); setSede(null); setUniversidad(null); setTexto("");
    setLugares((v) => [...v.filter((x) => !hechos.some((h) => h.lat === x.lat && h.lng === x.lng)), ...hechos].slice(-3));
    const u = hechos[hechos.length - 1];
    setEnfoque({ punto: u, zoom });
  };

  const ejemplos = () => {
    if (!datos) return;
    const r = EJEMPLOS.flatMap(({ nombre, busca }) => {
      const e = datos.espacios.find((x) => x.properties.nombre?.includes(busca) && x.properties.estadio)?.properties;
      return e ? [{ nombre, lat: e.lat, lng: e.lng }] : [];
    });
    const g = datos.lugares.find((l) => l[0] === "Garita Palmera" && l[1] === "Ahuachapán");
    agregar([...r, ...(g ? [{ nombre: "Garita Palmera", lat: g[3], lng: g[4] }] : [])], 9);
  };

  const ubicarme = () => {
    if (!navigator.geolocation) return setAviso("Este navegador no da la ubicación. Busque el lugar por nombre o toque el mapa.");
    setAviso("Buscando su ubicación…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => agregar([{ nombre: `${MIA} (±${entero(coords.accuracy)} m)`, lat: coords.latitude, lng: coords.longitude }], 13),
      (e) => setAviso(e.code === 1 ? "No dio permiso para usar la ubicación. Puede buscar el lugar por nombre o tocar el mapa." : "No se pudo obtener la ubicación. Busque el lugar por nombre o toque el mapa."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const tocar = (p: Punto) => {
    if (medida) setMedida([...medida, p]);
    else agregar([{ nombre: `Punto ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`, ...p }], 12);
  };

  const compartir = async () => {
    const url = `${window.location.origin}/${aEnlace(lugares)}`;
    await navigator.clipboard.writeText(url).then(() => setAviso("Enlace copiado. Quien lo abra verá estos mismos lugares."), () => setAviso(`Copie este enlace: ${url}`));
  };
  const elegirEspacio = (e: Espacio) => { setSede(null); setUniversidad(null); setSeleccion(e); };
  const elegirSede = (i: Ubicada) => { setSeleccion(null); setUniversidad(null); setSede(i); };
  const elegirUniversidad = (u: Universidad) => { setSeleccion(null); setSede(null); setUniversidad(u); };
  const elegirSugerencia = (s: (typeof sugerencias)[number]) => {
    if (!s.universidad) return agregar([s]);
    setVerSuperior(true); elegirUniversidad(s.universidad); setTexto(""); setEnfoque({ punto: s, zoom: 16, forma: superior.find((f) => f.properties === s.universidad)?.geometry });
  };

  const largoTotal = (medida ?? []).slice(1).reduce((s, q, i) => s + metros(medida![i].lat, medida![i].lng, q.lat, q.lng), 0);

  const bajar = (f: "geojson" | "kml" | "csv") => {
    const n = `espacios-deportivos${depto ? `-${sinTildes(depto).replaceAll(" ", "-")}` : ""}.${f}`;
    if (f === "geojson") descargar(n, aGeoJSON(visibles), "application/geo+json");
    if (f === "kml") descargar(n, aKML(visibles), "application/vnd.google-earth.kml+xml");
    if (f === "csv") descargar(n, aCSV(visibles), "text/csv;charset=utf-8");
  };

  const ultimo = lugares[lugares.length - 1] ?? null;

  return (
    <main className="flex flex-col lg:h-[calc(100dvh-3.5rem)] lg:flex-row-reverse">
      <section className="relative isolate h-[52dvh] min-h-72 shrink-0 lg:h-auto lg:flex-1" aria-label="Mapa">
        {datos ? (
          <Mapa datos={datos} celdas={celdas} visibles={visibles} destino={destino} instalaciones={verIndes ? sedes : NINGUNA} universidades={verSuperior ? universidades : NADA} seleccion={seleccion ?? sede ?? (universidad?.lat != null ? { lat: universidad.lat, lng: universidad.lng! } : null)} lugar={ultimo} enfoque={enfoque}
            midiendo={!!medida} medida={medida ?? []} alElegir={elegirEspacio} alElegirInstalacion={elegirSede} alElegirUniversidad={elegirUniversidad} alTocar={tocar} />
        ) : (
          <div className="grid h-full place-items-center bg-[#e9edea] p-6 text-center">
            {error ? (
              <div><p className="mb-3">{error}. Revise su conexión.</p><button className={boton} onClick={cargar}>Reintentar</button></div>
            ) : <p>Cargando el mapa…</p>}
          </div>
        )}
        <div className="absolute left-3 top-3 z-[1000] flex flex-wrap gap-2">
          <button className={`${boton} shadow-sm ${medida ? "!border-cancha !bg-cancha !text-white" : ""}`} aria-pressed={!!medida} onClick={() => setMedida(medida ? null : [])}>
            <Ruler size={16} aria-hidden /> {medida ? "Terminar" : "Medir distancia"}
          </button>
          {medida && (
            <output className="inline-flex min-h-10 items-center rounded bg-white px-3 text-sm font-semibold shadow-sm">
              {medida.length < 2 ? "Toque dos o más puntos" : `${distancia(largoTotal)} en línea recta`}
            </output>
          )}
        </div>
        {destino != null && (
          <div className="absolute bottom-8 left-3 z-[1000] rounded bg-white/95 p-3 text-xs shadow-sm">
            <p className="mb-1 font-semibold">Distancia a {destino === 9 ? "instalación del INDES" : DESTINOS.find((d) => d.indice === destino)!.nombre.toLowerCase()}</p>
            {!celdas && <p>Cargando la población…</p>}
            {tramosDe(destino).map((t) => <p key={t.texto} className="flex items-center gap-2"><span className="size-3 border border-black/15" style={{ background: t.color }} />{t.texto}</p>)}
          </div>
        )}
      </section>

      <aside className="w-full border-linea bg-white lg:w-[25rem] lg:overflow-y-auto lg:border-r" aria-label="Consulta y capas">
        <div className="space-y-3 border-b border-linea p-4">
          <h1 className="font-titulo text-3xl font-bold leading-none">¿Dónde se puede practicar deporte en El Salvador?</h1>
          <p className="text-sm text-tenue">ONID muestra qué espacios hay, cuánta gente vive cerca y dónde falta información. <Link className="font-medium text-cancha underline underline-offset-2" href="/proposito">Para qué sirve</Link></p>
          <div className="relative">
            <label htmlFor="buscar" className="sr-only">Buscar un cantón, caserío, ciudad, estadio o universidad</label>
            <Search size={18} aria-hidden className="absolute left-3 top-3 text-tenue" />
            <input id="buscar" value={texto} onChange={(e) => setTexto(e.target.value)} disabled={!datos} autoComplete="off" placeholder="Cantón, ciudad, estadio o universidad"
              onKeyDown={(e) => { if (e.key === "Enter" && sugerencias[0]) elegirSugerencia(sugerencias[0]); if (e.key === "Escape") setTexto(""); }}
              className="h-11 w-full rounded border border-linea pl-10 pr-3 placeholder:text-tenue" />
            {texto.trim().length >= 3 && datos && (
              <ul className="absolute inset-x-0 top-12 z-20 max-h-72 overflow-y-auto rounded border border-linea bg-white shadow-lg">
                {sugerencias.map((s) => (
                  <li key={s.clave}><button className="block w-full px-3 py-2 text-left hover:bg-cancha-claro" onClick={() => elegirSugerencia(s)}>
                    <span className="block font-medium">{s.nombre}</span><span className="block text-xs text-tenue">{s.detalle}</span>
                  </button></li>
                ))}
                {!sugerencias.length && <li className="px-3 py-3 text-sm text-tenue">Ningún lugar con ese nombre. Pruebe otra escritura o toque el mapa.</li>}
              </ul>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={boton} onClick={ubicarme} disabled={!datos}><Crosshair size={16} aria-hidden /> Mi ubicación</button>
            <button className={boton} onClick={ejemplos} disabled={!datos}>Comparar tres ejemplos</button>
          </div>
          {aviso && <p role="status" className="rounded bg-aviso-fondo px-3 py-2 text-sm text-aviso">{aviso}</p>}
        </div>

        {seleccion && <Ficha e={seleccion} enLista={datos?.sedes.find((s) => s.nombre === (seleccion.sede ?? seleccion.nombre)) ?? null} cerrar={() => setSeleccion(null)} analizar={() => agregar([{ nombre: titulo(seleccion), lat: seleccion.lat, lng: seleccion.lng }])} />}
        {sede && <FichaInstalacion i={sede} cerrar={() => setSede(null)}><button className={boton} onClick={() => agregar([sede])}>Analizar su entorno</button></FichaInstalacion>}
        {universidad && <FichaUniversidad u={universidad} cerrar={() => setUniversidad(null)}><button className={boton} onClick={() => agregar([{ nombre: universidad.institucion, lat: universidad.lat!, lng: universidad.lng! }], 14)}>Analizar su entorno</button></FichaUniversidad>}
        {ultimo && <Comparacion compartir={compartir} lugares={lugares} quitar={(i) => setLugares(lugares.filter((_, j) => j !== i))} ver={(e) => { elegirEspacio(e); setEnfoque({ punto: e, zoom: 17 }); }} />}

        <div className="space-y-4 border-b border-linea p-4">
          <h2 className="font-titulo text-xl font-semibold">Espacios en el mapa</h2>
          <fieldset className="space-y-1">
            <legend className="sr-only">Deporte</legend>
            {TODOS.map((g) => (
              <label key={g} className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" className="size-4 accent-cancha" checked={grupos.includes(g)} onChange={() => setGrupos(grupos.includes(g) ? grupos.filter((x) => x !== g) : [...grupos, g])} />
                <span className="size-3 rounded-full" style={{ background: GRUPOS[g].color }} />{GRUPOS[g].nombre}
                <span className="ml-auto tabular-nums text-tenue">{entero(conteo[g])}</span>
              </label>
            ))}
          </fieldset>
          <label className="block text-sm font-medium">Nivel
            <select value={nivel} onChange={(e) => setNivel(e.target.value as Nivel | "")} className="mt-1 h-11 w-full rounded border border-linea bg-white px-2 font-normal">
              <option value="">Todos los niveles</option>
              {ORDEN.map((n) => <option key={n} value={n}>{NIVELES[n]} ({entero(conteo.niveles[n])})</option>)}
            </select>
            <span className="mt-1 flex items-center gap-2 text-xs font-normal text-tenue"><span className="size-3 shrink-0 rounded-full border-2 border-tinta" />Con borde oscuro: municipal o mayor</span>
          </label>
          <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-4 accent-cancha" checked={verIndes} onChange={() => setVerIndes(!verIndes)} />
            <span className="size-3 shrink-0 bg-tinta outline-1 outline-offset-1 outline-tinta" />Instalaciones del INDES (lista de 2019)
            <span className="ml-auto tabular-nums text-tenue">{entero(sedes.length)}</span>
          </label>
          {universidades.length > 0 && <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-4 accent-cancha" checked={verSuperior} onChange={() => { setVerSuperior(!verSuperior); setUniversidad(null); }} />
            <span className="size-3 shrink-0 rounded-full bg-cancha outline-1 outline-offset-1 outline-cancha" />Universidades e institutos superiores
            <span className="ml-auto tabular-nums text-tenue">{entero(universidades.length)}</span>
          </label>}
          {!nivel && <label className="flex min-h-9 cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-cancha" checked={verFuera} onChange={() => setVerFuera(!verFuera)} />
            <span>Ver también lo que no se cuenta<span className="block text-xs text-tenue">Privados, parques, juegos infantiles y lo dibujado dos veces</span></span>
            <span className="ml-auto tabular-nums text-tenue">{entero(conteo.fuera)}</span>
          </label>}
          <label className="block text-sm font-medium">Departamento
            <select value={depto} onChange={(e) => setDepto(e.target.value)} className="mt-1 h-11 w-full rounded border border-linea bg-white px-2 font-normal">
              <option value="">Todo el país</option>
              {departamentos.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Pintar la distancia de la población a
            <select value={destino ?? ""} onChange={(e) => setDestino(e.target.value ? Number(e.target.value) : null)} className="mt-1 h-11 w-full rounded border border-linea bg-white px-2 font-normal">
              <option value="">No pintar</option>
              {DESTINOS.map((d) => <option key={d.indice} value={d.indice}>{d.nombre}</option>)}
            </select>
          </label>
          <div>
            <p className="mb-2 text-sm font-medium">Descargar {entero(visibles.length)} espacios</p>
            <div className="flex gap-2">
              {(["geojson", "kml", "csv"] as const).map((f) => (
                <button key={f} className={boton} disabled={!visibles.length} onClick={() => bajar(f)}><Download size={16} aria-hidden />{f === "geojson" ? "GeoJSON" : f.toUpperCase()}</button>
              ))}
            </div>
          </div>
        </div>
        <p className="p-4 text-sm text-tenue">
          Los espacios vienen de OpenStreetMap, no de un levantamiento propio. Que un lugar aparezca vacío puede significar que nadie lo ha mapeado. <Link className="font-medium text-cancha underline underline-offset-2" href={ultimo ? aportarCerca(ultimo) : "/aportar"}>Registrar un lugar que falta</Link>
        </p>
      </aside>
    </main>
  );
}

function Ficha({ e, enLista, cerrar, analizar }: { e: Espacio; enLista: Sede | null; cerrar: () => void; analizar: () => void }) {
  const si = (v: string | null) => (v === "yes" ? "Sí" : v === "no" ? "No" : v);
  const nivel = nivelDe(e), porque = e.fuente ? enLista?.motivo : motivo(e);
  const filas: [string, string | null][] = [
    ["Tipo", tipo(e)],
    ...(nivel ? [["Nivel", NIVELES[nivel]] as [string, string]] : []),
    ...(e.sede ? [["Forma parte de", e.sede] as [string, string]] : []),
    ...(e.entorno ? [["Entorno", `Dentro de una ${e.entorno}; no se sabe si abre al público`] as [string, string]] : []),
    ["Deporte", e.deportes.map((d) => DEPORTES[d] ?? d).join(", ") || null],
    ["Área del polígono", e.area_m2 ? `${entero(e.area_m2)} m²` : null],
    ["Superficie", superficie(e)],
    ["Iluminación", si(e.iluminacion)],
    ["Departamento", e.departamento],
  ];
  return (
    <section className="border-b border-linea bg-cancha-claro p-4" aria-label="Espacio seleccionado">
      <div className="mb-2 flex items-start justify-between gap-3">
        <h2 className="font-titulo text-2xl font-semibold leading-tight">{titulo(e)}</h2>
        <button onClick={cerrar} aria-label="Cerrar ficha" className="grid size-10 shrink-0 place-items-center rounded hover:bg-white"><X size={18} /></button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {filas.map(([k, v]) => <div key={k} className="contents"><dt className="text-tenue">{k}</dt><dd className={v ? "font-medium" : "text-tenue"}>{v ?? "Sin dato"}</dd></div>)}
      </dl>
      {e.fuera && <p className="mt-3 rounded bg-aviso-fondo px-3 py-2 text-sm text-aviso"><strong>No entra en las cifras:</strong> {FUERA[e.fuera]}.</p>}
      {nivel && porque && <p className="mt-3 text-xs text-tenue">Por qué ese nivel: {porque.replace(/\.$/, "")}.{e.fuente && <> <a className="font-medium text-cancha underline underline-offset-2" href={e.fuente} target="_blank" rel="noreferrer">Ver la fuente</a></>}</p>}
      <button className={`${boton} mt-3`} onClick={analizar}>Analizar su entorno</button>
    </section>
  );
}

function Comparacion({ lugares, compartir, quitar, ver }: { lugares: Analisis[]; compartir: () => void; quitar: (i: number) => void; ver: (e: Espacio) => void }) {
  const ultimo = lugares[lugares.length - 1];
  const [km, setKm] = useState(5);
  const r = (a: Analisis) => a.radios.find((x) => x.km === km)!;
  const filas: [string, (a: Analisis) => string][] = [
    ["Habitantes", (a) => entero(r(a).habitantes)],
    ["Jóvenes de 15 a 24", (a) => entero(r(a).jovenes)],
    ["Espacios mapeados", (a) => entero(r(a).espacios)],
    ["m² por habitante", (a) => r(a).m2PorHabitante?.toFixed(2) ?? "Sin dato"],
    ["Espacio más cercano", (a) => (a.cercanos[0] ? distancia(a.cercanos[0].metros) : "Sin dato")],
    ["Sede municipal o mayor", (a) => distancia(a.municipal.metros)],
    ["Sede nacional o departamental", (a) => distancia(a.nacional.metros)],
    ["Instalación del INDES", (a) => distancia(a.indes.metros)],
  ];
  return (
    <section className="space-y-4 border-b border-linea p-4" aria-label="Análisis del lugar">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-titulo text-xl font-semibold">Alrededor de {lugares.length > 1 ? "cada lugar" : ultimo.nombre}</h2>
        <div role="group" aria-label="Radio" className="flex shrink-0 overflow-hidden rounded border border-linea text-sm">
          {[2, 5, 10].map((n) => <button key={n} aria-pressed={km === n} onClick={() => setKm(n)} className={`min-h-9 px-2.5 ${km === n ? "bg-cancha text-white" : "hover:bg-cancha-claro"}`}>{n} km</button>)}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr><td />{lugares.map((a, i) => (
            <th key={`${a.lat}${a.lng}`} scope="col" className="pb-2 pl-2 text-right align-bottom text-xs font-semibold leading-tight">
              {a.nombre}<button onClick={() => quitar(i)} aria-label={`Quitar ${a.nombre}`} className="ml-1 inline-grid size-6 place-items-center rounded align-middle hover:bg-cancha-claro"><X size={13} /></button>
            </th>))}</tr></thead>
          <tbody>{filas.map(([n, f]) => (
            <tr key={n} className="border-t border-linea"><th scope="row" className="py-2 text-left font-normal text-tenue">{n}</th>
              {lugares.map((a) => <td key={`${a.lat}${a.lng}`} className="py-2 pl-2 text-right font-semibold tabular-nums">{f(a)}</td>)}</tr>))}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button className={boton} onClick={compartir}><Link2 size={16} aria-hidden />Copiar enlace para compartir</button>
        {lugares.some((a) => a.nombre.startsWith(MIA)) && <p className="text-xs text-tenue">El enlace incluye su ubicación.</p>}
      </div>
      {lugares.length > 1 && <p className="rounded bg-aviso-fondo px-3 py-2 text-sm text-aviso">Los metros por habitante favorecen a los lugares con poca gente. No sirven para decir quién está mejor atendido.</p>}
      <div>
        <h3 className="mb-1 text-sm font-semibold">Lo más cerca de {ultimo.nombre}</h3>
        <ul>{ultimo.cercanos.map(({ espacio, metros }) => (
          <li key={espacio.id}><button onClick={() => ver(espacio)} className="flex min-h-10 w-full items-center gap-2 rounded px-1 text-left text-sm hover:bg-cancha-claro">
            <span className="size-3 shrink-0 rounded-full" style={{ background: GRUPOS[grupoDe(espacio)].color }} />
            <span className="flex-1">{titulo(espacio)}{!espacio.nombre && espacio.deportes[0] ? `, ${DEPORTES[espacio.deportes[0]].toLowerCase()}` : ""}</span>
            <span className="tabular-nums text-tenue">{distancia(metros)}</span></button></li>))}</ul>
        <dl className="mt-2 space-y-1 text-sm">
          {[["Sede municipal o mayor", ultimo.municipal.nombre], ["Sede nacional o departamental", ultimo.nacional.nombre], ["Instalación del INDES", `${ultimo.indes.instalacion.nombre}, en ${ultimo.indes.instalacion.distrito}`]].map(([k, v]) => <div key={k}><dt className="inline text-tenue">{k}: </dt><dd className="inline font-medium">{v}</dd></div>)}
        </dl>
        <p className="mt-2 text-xs text-tenue">Distancias en línea recta. Población del Censo 2024, repartida dentro de cada municipio con una cuadrícula estimada. El nivel sale del nombre y de una lista con fuentes: puede tener errores. Las del INDES son las de su lista de 2019 que se pudieron ubicar.</p>
      </div>
    </section>
  );
}
