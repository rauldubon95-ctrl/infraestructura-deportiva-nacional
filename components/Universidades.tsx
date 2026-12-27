"use client";

import { MapPin, Search } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Entidad, GRUPOS, type Lugar, SITUACIONES, type SedeUniversitaria, type Situacion, type Universidad, cargarDepartamentos, cargarEspacios, cargarLugares, cargarUniversidades, sinTildes, situacion } from "@/lib/datos";
import { aportarCerca } from "@/lib/enlaces";
import type { Punto } from "@/lib/mapa";
import { DetalleUniversidad, subtitulo } from "./FichaUniversidad";

const MapaUniversidades = dynamic(() => import("./MapaUniversidades"), { ssr: false });
const control = "mt-1 h-11 w-full rounded border border-linea bg-white px-2 font-normal";
const PRIMERAS = 8;
type Capas = { sedes: SedeUniversitaria[]; espacios: Entidad[]; departamentos: GeoJSON.FeatureCollection; lugares: Lugar[] };

/** La lista llega ya escrita en la página; el mapa se agrega cuando cargan las capas */
export default function Universidades({ lista }: { lista: Universidad[] }) {
  const [capas, setCapas] = useState<Capas | null>(null);
  const [error, setError] = useState(false);
  const [texto, setTexto] = useState("");
  const [cual, setCual] = useState<Situacion | "">("");
  const [depto, setDepto] = useState("");
  const [elegida, setElegida] = useState<(Punto & { id: string }) | null>(null);
  const [activa, setActiva] = useState("");
  const [porVer, setPorVer] = useState("");
  const [todas, setTodas] = useState(false);
  const mapa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([cargarUniversidades(), cargarEspacios(), cargarDepartamentos(), cargarLugares()])
      .then(([sedes, espacios, departamentos, lugares]) => setCapas({ sedes, espacios, departamentos, lugares })).catch(() => setError(true));
  }, []);

  // La tarjeta puede no estar en la lista corta: se espera a que aparezca
  useEffect(() => { if (porVer) document.getElementById(`sede-${porVer}`)?.scrollIntoView({ block: "center" }); }, [porVer]);

  const departamentos = useMemo(() => [...new Set(lista.map((u) => u.departamento))].sort((a, b) => a.localeCompare(b, "es")), [lista]);
  const visibles = useMemo(() => {
    const q = sinTildes(texto.trim());
    return lista.filter((u) => (!cual || situacion(u) === cual) && (!depto || u.departamento === depto) && (!q || sinTildes(`${u.institucion} ${u.siglas}`).includes(q)))
      .sort((a, b) => (b.matricula_2018 ?? 0) - (a.matricula_2018 ?? 0));
  }, [lista, cual, depto, texto]);
  const ids = useMemo(() => new Set(visibles.map((u) => u.id)), [visibles]);
  const enMapa = useMemo(() => (capas?.sedes ?? []).filter((s) => ids.has(s.properties.id)), [capas, ids]);

  const ver = (u: Universidad) => { setActiva(u.id); setElegida({ id: u.id, lat: u.lat!, lng: u.lng! }); mapa.current?.scrollIntoView({ block: "start" }); };
  const alElegir = (u: Universidad) => { setActiva(u.id); setTodas(true); setPorVer(u.id); };

  return (
    <div className="space-y-5">
      <div ref={mapa} className="relative isolate h-80 scroll-mt-4 overflow-hidden rounded border border-linea bg-[#e9edea] sm:h-[32rem]">
        {capas ? <MapaUniversidades sedes={enMapa} espacios={capas.espacios} departamentos={capas.departamentos} lugares={capas.lugares} elegida={elegida} alElegir={alElegir} />
          : <p className="grid h-full place-items-center p-6 text-center">{error ? "No se pudo cargar el mapa. La lista de abajo está completa." : "Cargando el mapa…"}</p>}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-tenue" aria-label="Qué significa cada marca">
        <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-cancha outline-1 outline-offset-1 outline-cancha" />Con instalaciones dibujadas</li>
        <li className="flex items-center gap-2"><span className="size-4 rounded-full border-2 border-cancha bg-white" />Ninguna dibujada o no se sabe</li>
        <li className="flex items-center gap-2"><span className="size-4 rounded-full border-2 border-dashed border-cancha bg-white" />Ubicación probable</li>
        <li className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-cancha text-xs font-semibold text-white">3</span>Varias juntas</li>
      </ul>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-tenue" aria-label="Colores al acercarse a un campus">
        <li>Al acercarse:</li>
        {Object.values(GRUPOS).map((g) => <li key={g.nombre} className="flex items-center gap-2"><span className="size-3.5 border-2" style={{ borderColor: g.color, background: `${g.color}59` }} />{g.nombre}</li>)}
      </ul>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-medium">Nombre o siglas
          <span className="relative block"><Search size={16} aria-hidden className="absolute left-3 top-4 text-tenue" /><input className={`${control} pl-9`} value={texto} onChange={(e) => setTexto(e.target.value)} /></span>
        </label>
        <label className="block text-sm font-medium">Qué se sabe
          <select className={control} value={cual} onChange={(e) => setCual(e.target.value as Situacion | "")}><option value="">Todas</option>{(Object.keys(SITUACIONES) as Situacion[]).map((k) => <option key={k} value={k}>{SITUACIONES[k]}</option>)}</select>
        </label>
        <label className="block text-sm font-medium">Departamento
          <select className={control} value={depto} onChange={(e) => setDepto(e.target.value)}><option value="">Todo el país</option>{departamentos.map((d) => <option key={d}>{d}</option>)}</select>
        </label>
      </div>
      <p role="status" className="text-sm text-tenue">{visibles.length === 1 ? "1 sede" : `${visibles.length} sedes`}, de mayor a menor matrícula en 2018</p>

      <ul className="grid gap-3 md:grid-cols-2">
        {(todas ? visibles : visibles.slice(0, PRIMERAS)).map((u) => (
          <li key={u.id} id={`sede-${u.id}`} className={`flex flex-col gap-3 rounded border bg-white p-4 ${activa === u.id ? "border-cancha outline-2 outline-cancha" : "border-linea"}`}>
            <div>
              <h3 className="font-titulo text-xl font-semibold leading-tight">{u.institucion}{u.siglas && <span className="font-normal text-tenue"> · {u.siglas}</span>}</h3>
              <p className="text-sm text-tenue">{subtitulo(u)}</p>
            </div>
            <DetalleUniversidad u={u} />
            {u.lat != null && (
              <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <button onClick={() => ver(u)} disabled={!capas} className="inline-flex min-h-10 items-center gap-2 rounded border border-linea bg-white px-3 font-medium hover:border-cancha hover:text-cancha"><MapPin size={16} aria-hidden />Ver en el mapa</button>
                <Link className="font-medium text-cancha underline underline-offset-2" href={aportarCerca({ lat: u.lat, lng: u.lng! })}>Registrar lo que falta</Link>
              </div>
            )}
          </li>
        ))}
      </ul>
      {!todas && visibles.length > PRIMERAS && <button onClick={() => setTodas(true)} className="min-h-12 w-full rounded border border-cancha bg-white px-4 font-semibold text-cancha hover:bg-cancha-claro">Ver las otras {visibles.length - PRIMERAS} sedes</button>}
      {!visibles.length && <p>Ninguna sede con esos filtros.</p>}
    </div>
  );
}
