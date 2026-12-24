"use client";

import { Crosshair, Download, Ruler, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import {
  type Analisis, CLASES, DEPORTES, DESTINOS, type Datos, type Espacio, GRUPOS, type Grupo, NIVELES, type Nivel, TRAMOS,
  analizar, cargarDatos, distancia, entero, grupoDe, metros, motivo, nivelDe, seMuestra, superficie, titulo,
} from "@/lib/datos";
import { aCSV, aGeoJSON, aKML, descargar } from "@/lib/exportar";
import type { Punto } from "@/lib/mapa";

const Mapa = dynamic(() => import("./Mapa"), { ssr: false });

const EJEMPLOS = [
  { nombre: "Estadio Mágico González", busca: "Mágico" },
  { nombre: "Estadio de Sonsonate", busca: "Ana Mercedes Campos" },
];
const TODOS = Object.keys(GRUPOS) as Grupo[];
const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const boton = "inline-flex min-h-10 items-center gap-2 rounded border border-linea bg-white px-3 text-sm font-medium hover:border-cancha hover:text-cancha";

export default function Explorador() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState("");
  const [grupos, setGrupos] = useState<Grupo[]>(TODOS);
  const [nivel, setNivel] = useState<Nivel | "">("");
  const [porVerificar, setPorVerificar] = useState(false);
  const [depto, setDepto] = useState("");
  const [destino, setDestino] = useState<number | null>(null);
  const [seleccion, setSeleccion] = useState<Espacio | null>(null);
  const [lugares, setLugares] = useState<Analisis[]>([]);
  const [enfoque, setEnfoque] = useState<{ punto: Punto; zoom: number } | null>(null);
  const [medida, setMedida] = useState<Punto[] | null>(null);
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState("");

  const cargar = () => { setError(""); cargarDatos().then(setDatos).catch((e: Error) => setError(e.message)); };
  useEffect(() => { cargarDatos().then(setDatos).catch((e: Error) => setError(e.message)); }, []);

  const alcance = useMemo(
    () => (datos?.espacios ?? []).filter(({ properties: e }) => seMuestra(e) && (!nivel || nivelDe(e) === nivel) && (!depto || e.departamento === depto)),
    [datos, nivel, depto],
  );
  const visibles = useMemo(() => alcance.filter((e) => grupos.includes(grupoDe(e.properties))), [alcance, grupos]);
  const conteo = useMemo(() => {
    const c: Record<Grupo, number> = { futbol: 0, baloncesto: 0, otro: 0, sin_dato: 0 };
    for (const { properties: e } of alcance) c[grupoDe(e)]++;
    return c;
  }, [alcance]);
  const departamentos = useMemo(() => [...new Set((datos?.espacios ?? []).map((e) => e.properties.departamento).filter((d): d is string => !!d))].sort((a, b) => a.localeCompare(b, "es")), [datos]);

  const sugerencias = useMemo(() => {
    const q = sinTildes(texto.trim());
    if (!datos || q.length < 3) return [];
    const conNombre = new Set(datos.espacios.filter((e) => e.properties.nombre).flatMap(({ properties: e }) => [e.nombre, e.sede]));
    const r = [
      ...datos.espacios
        // Una sede documentada puede estar dibujada sin nombre: solo entonces se busca por el de la lista
        .flatMap(({ properties: e }) => { const nombre = e.nombre ?? (e.nivel === 3 && !conNombre.has(e.sede) ? e.sede : null); return nombre && sinTildes(nombre).includes(q) ? [{ e, nombre }] : []; })
        .sort((a, b) => Number(b.e.cuenta) - Number(a.e.cuenta))
        // El estadio y la cancha que tiene adentro suelen llamarse igual: basta uno
        .filter(({ e, nombre }, i, todos) => todos.findIndex((o) => o.nombre === nombre && metros(o.e.lat, o.e.lng, e.lat, e.lng) < 300) === i)
        .map(({ e, nombre }) => ({ clave: e.id, nombre, detalle: `${CLASES[e.clase]} · ${e.departamento ?? "sin departamento"}`, lat: e.lat, lng: e.lng })),
      ...datos.lugares.filter((l) => sinTildes(l[0]).includes(q)).map((l, i) => ({ clave: `${l[0]}-${l[3]}-${i}`, nombre: l[0], detalle: `Lugar poblado · ${l[1] ?? "sin departamento"}`, lat: l[3], lng: l[4] })),
    ];
    return r.sort((a, b) => Number(!sinTildes(a.nombre).startsWith(q)) - Number(!sinTildes(b.nombre).startsWith(q)) || a.nombre.localeCompare(b.nombre, "es")).slice(0, 8);
  }, [datos, texto]);

  const agregar = (nuevos: { nombre: string; lat: number; lng: number }[], zoom = 12) => {
    if (!datos || !nuevos.length) return;
    const hechos = nuevos.map((n) => analizar(datos, n.nombre, n.lat, n.lng));
    const fuera = hechos.find((h) => h.radios[2].habitantes === 0);
    if (fuera) return setAviso("Ese punto está fuera del territorio con datos.");
    setAviso(""); setSeleccion(null); setTexto("");
    setLugares((v) => [...v.filter((x) => !hechos.some((h) => h.lat === x.lat && h.lng === x.lng)), ...hechos].slice(-3));
    const u = hechos[hechos.length - 1];
    setEnfoque({ punto: u, zoom });
  };

  const ejemplos = () => {
    if (!datos) return;
    const r = EJEMPLOS.flatMap(({ nombre, busca }) => {
      const e = datos.espacios.find((x) => x.properties.nombre?.includes(busca) && x.properties.clase === "stadium")?.properties;
      return e ? [{ nombre, lat: e.lat, lng: e.lng }] : [];
    });
    const g = datos.lugares.find((l) => l[0] === "Garita Palmera" && l[1] === "Ahuachapán");
    agregar([...r, ...(g ? [{ nombre: "Garita Palmera", lat: g[3], lng: g[4] }] : [])], 9);
  };

  const ubicarme = () => {
    if (!navigator.geolocation) return setAviso("Este navegador no da la ubicación. Busque el lugar por nombre o toque el mapa.");
    setAviso("Buscando su ubicación…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => agregar([{ nombre: `Mi ubicación (±${entero(coords.accuracy)} m)`, lat: coords.latitude, lng: coords.longitude }], 13),
      (e) => setAviso(e.code === 1 ? "No dio permiso para usar la ubicación. Puede buscar el lugar por nombre o tocar el mapa." : "No se pudo obtener la ubicación. Busque el lugar por nombre o toque el mapa."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const tocar = (p: Punto) => {
    if (medida) setMedida([...medida, p]);
    else agregar([{ nombre: `Punto ${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`, ...p }], 12);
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
          <Mapa datos={datos} visibles={visibles} porVerificar={porVerificar} destino={destino} seleccion={seleccion} lugar={ultimo} enfoque={enfoque}
            midiendo={!!medida} medida={medida ?? []} alElegir={setSeleccion} alTocar={tocar} />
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
            <p className="mb-1 font-semibold">Distancia a {destino === 4 ? "cualquier espacio" : DESTINOS.find((d) => d.indice === destino)!.nombre.toLowerCase()}</p>
            {TRAMOS.map((t) => <p key={t.texto} className="flex items-center gap-2"><span className="size-3 border border-black/15" style={{ background: t.color }} />{t.texto}</p>)}
          </div>
        )}
      </section>

      <aside className="w-full border-linea bg-white lg:w-[25rem] lg:overflow-y-auto lg:border-r" aria-label="Consulta y capas">
        <div className="space-y-3 border-b border-linea p-4">
          <h1 className="font-titulo text-3xl font-bold leading-none">¿Qué hay para practicar cerca?</h1>
          <p className="text-sm text-tenue">Busque un lugar o toque el mapa para ver población, espacios y distancias a su alrededor.</p>
          <div className="relative">
            <label htmlFor="buscar" className="sr-only">Buscar un cantón, caserío, ciudad o estadio</label>
            <Search size={18} aria-hidden className="absolute left-3 top-3 text-tenue" />
            <input id="buscar" value={texto} onChange={(e) => setTexto(e.target.value)} disabled={!datos} autoComplete="off" placeholder="Cantón, ciudad o estadio"
              onKeyDown={(e) => { if (e.key === "Enter" && sugerencias[0]) agregar([sugerencias[0]]); if (e.key === "Escape") setTexto(""); }}
              className="h-11 w-full rounded border border-linea pl-10 pr-3 placeholder:text-tenue" />
            {texto.trim().length >= 3 && datos && (
              <ul className="absolute inset-x-0 top-12 z-20 max-h-72 overflow-y-auto rounded border border-linea bg-white shadow-lg">
                {sugerencias.map((s) => (
                  <li key={s.clave}><button className="block w-full px-3 py-2 text-left hover:bg-cancha-claro" onClick={() => agregar([s])}>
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

        {seleccion && <Ficha e={seleccion} cerrar={() => setSeleccion(null)} analizar={() => agregar([{ nombre: titulo(seleccion), lat: seleccion.lat, lng: seleccion.lng }])} />}
        {ultimo && <Comparacion lugares={lugares} quitar={(i) => setLugares(lugares.filter((_, j) => j !== i))} ver={(e) => { setSeleccion(e); setEnfoque({ punto: e, zoom: 17 }); }} />}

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
              {(["3", "2", "1", "0"] as const).map((n) => <option key={n} value={n}>{NIVELES[n]}</option>)}
            </select>
            <span className="mt-1 flex items-center gap-2 text-xs font-normal text-tenue"><span className="size-3 shrink-0 rounded-full border-2 border-tinta" />Con borde oscuro, sede municipal o mayor</span>
          </label>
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
          <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm">
            <input type="checkbox" className="size-4 accent-cancha" checked={porVerificar} onChange={() => setPorVerificar(!porVerificar)} />
            <span className="size-3 shrink-0 rounded-full border-2 border-dashed border-[#b3261e]" />Canchas por verificar
            <span className="ml-auto tabular-nums text-tenue">{datos ? entero(datos.porVerificar.length) : ""}</span>
          </label>
          {porVerificar && <p className="text-xs text-tenue">Otra fuente (Meta, vía Overture Maps) las menciona y no hay ningún espacio dibujado a menos de 200 m. Algunas pueden estar mal ubicadas.</p>}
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
          Los espacios vienen de OpenStreetMap, no de un levantamiento propio. Que un lugar aparezca vacío puede significar que nadie lo ha mapeado.
        </p>
      </aside>
    </main>
  );
}

function Ficha({ e, cerrar, analizar }: { e: Espacio; cerrar: () => void; analizar: () => void }) {
  const si = (v: string | null) => (v === "yes" ? "Sí" : v === "no" ? "No" : v);
  const n = nivelDe(e);
  const filas: [string, string | null][] = [
    ["Tipo", CLASES[e.clase]],
    ...(n ? [["Nivel", NIVELES[n]] as [string, string]] : []),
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
      {n && <p className="mt-3 text-xs text-tenue">Por qué ese nivel: {motivo(e)}{e.fuente && <> <a className="font-medium text-cancha underline underline-offset-2" href={e.fuente} target="_blank" rel="noopener noreferrer">Ver la fuente</a></>}</p>}
      <button className={`${boton} mt-3`} onClick={analizar}>Analizar su entorno</button>
    </section>
  );
}

function Comparacion({ lugares, quitar, ver }: { lugares: Analisis[]; quitar: (i: number) => void; ver: (e: Espacio) => void }) {
  const ultimo = lugares[lugares.length - 1];
  const [km, setKm] = useState(5);
  const r = (a: Analisis) => a.radios.find((x) => x.km === km)!;
  const filas: [string, (a: Analisis) => string][] = [
    ["Habitantes", (a) => entero(r(a).habitantes)],
    ["Jóvenes de 15 a 24", (a) => entero(r(a).jovenes)],
    ["Espacios mapeados", (a) => entero(r(a).espacios)],
    ["m² por habitante", (a) => r(a).m2PorHabitante?.toFixed(2) ?? "Sin dato"],
    ["Espacio más cercano", (a) => (a.cercanos[0] ? distancia(a.cercanos[0].metros) : "Sin dato")],
    ["Sede municipal o mayor más cercana", (a) => (a.sede ? distancia(a.sede.metros) : "Sin dato")],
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
      {lugares.length > 1 && <p className="rounded bg-aviso-fondo px-3 py-2 text-sm text-aviso">Los metros por habitante favorecen a los lugares con poca gente. No sirven para decir quién está mejor atendido.</p>}
      <div>
        <h3 className="mb-1 text-sm font-semibold">Lo más cerca de {ultimo.nombre}</h3>
        <ul>{ultimo.cercanos.map(({ espacio, metros }) => (
          <li key={espacio.id}><button onClick={() => ver(espacio)} className="flex min-h-10 w-full items-center gap-2 rounded px-1 text-left text-sm hover:bg-cancha-claro">
            <span className="size-3 shrink-0 rounded-full" style={{ background: GRUPOS[grupoDe(espacio)].color }} />
            <span className="flex-1">{titulo(espacio)}{!espacio.nombre && !espacio.sede && espacio.deportes[0] ? `, ${DEPORTES[espacio.deportes[0]].toLowerCase()}` : ""}</span>
            <span className="tabular-nums text-tenue">{distancia(metros)}</span></button></li>))}</ul>
        <p className="mt-2 text-xs text-tenue">Distancias en línea recta. Población estimada con HRSL y ajustada al censo de 2024 por departamento. El nivel de cada sede se dedujo de su nombre, su tamaño y una lista con fuentes; puede tener errores.</p>
      </div>
    </section>
  );
}
