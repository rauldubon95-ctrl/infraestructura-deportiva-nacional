"use client";

import { useEffect, useState } from "react";
import { type Entidad, type Sede, type Ubicada, distancia, entero, titulo } from "@/lib/datos";
import type { Punto } from "@/lib/mapa";
import { DEPORTES_MODELO, type Deporte, aprox } from "@/lib/presion";
import { type Alcance, BUS, COLORES_ALCANCE, type Lejos, type ModoRuta, type RespuestaRuta, type Ruta, type Zona, duracion, minutosEnBus } from "@/lib/traslado";
import { Verificar } from "./Patrones";
import { Encabezado, Opciones } from "./comunes";

export type Medio = "pie" | "bus" | "carro";
export type Escenario = { kmh: number; espera: number };
const MEDIOS = [["pie", "A pie"], ["bus", "En bus"], ["carro", "En carro"]] as const;

type Props = {
  punto: Punto; zona: Zona | null; deporte: Deporte; radio: number; donde: string; espacios: Map<string, Entidad>; indes: Ubicada[]; sedes: Sede[];
  cercania: { gente: number; sin: number } | null; bus: Escenario; alBus: (b: Escenario) => void;
  pedir: <T>(url: string) => Promise<T>; alTrazar: (linea: [number, number][] | null) => void; alAlcanzar: (a: Alcance | null) => void; cerrar: () => void;
};

/** Cómo llegar desde un punto a los espacios más cercanos por calle, y qué cambiaría con una cancha ahí. */
export default function PanelPunto({ punto, zona, deporte, radio, donde, espacios, indes, sedes, cercania, bus, alBus, pedir, alTrazar, alAlcanzar, cerrar }: Props) {
  const [ver, setVer] = useState<"llegar" | "alcance">("llegar");
  const [medio, setMedio] = useState<Medio>("pie");
  const [destino, setDestino] = useState<"espacio" | Lejos>("espacio");
  const [r, setR] = useState<{ de: string; dato?: RespuestaRuta; error?: string } | null>(null);
  const [elegida, setElegida] = useState(0);
  const [al, setAl] = useState<{ de: string; dato?: Alcance; error?: string } | null>(null);
  const m = DEPORTES_MODELO[deporte];
  const modo: ModoRuta = medio === "pie" ? "pie" : "carro"; // el bus va por donde va un carro
  const consulta = new URLSearchParams({ lat: punto.lat.toFixed(5), lng: punto.lng.toFixed(5), modo, destino: destino === "espacio" ? deporte : destino }).toString();

  const donde_ = new URLSearchParams({ lat: punto.lat.toFixed(5), lng: punto.lng.toFixed(5), modo: "pie", destino: deporte, que: "alcance" }).toString();
  useEffect(() => {
    if (ver !== "alcance") return;
    let vigente = true;
    alTrazar(null);
    pedir<Alcance>(`/api/analisis/ruta?${donde_}`)
      .then((dato) => { if (vigente) { setAl({ de: donde_, dato }); alAlcanzar(dato); } })
      .catch((e: Error) => vigente && setAl({ de: donde_, error: e.message }));
    return () => { vigente = false; alAlcanzar(null); };
  }, [ver, donde_, pedir, alTrazar, alAlcanzar]);

  useEffect(() => {
    if (ver !== "llegar") return;
    let vigente = true;
    alTrazar(null);
    pedir<RespuestaRuta>(`/api/analisis/ruta?${consulta}`)
      .then((dato) => { if (vigente) { setR({ de: consulta, dato }); setElegida(0); alTrazar(dato.rutas[0]?.linea ?? null); } })
      .catch((e: Error) => vigente && setR({ de: consulta, error: e.message }));
    return () => { vigente = false; };
  }, [ver, consulta, pedir, alTrazar]);

  const listo = r?.de === consulta ? r : null;
  const tiempo = (x: Ruta) => duracion(medio === "bus" ? minutosEnBus(x.metros, bus.kmh, bus.espera) : x.minutos);
  return (
    <section className="space-y-3 border-b border-linea bg-cancha-claro p-4" aria-label="Desde este punto">
      <Encabezado titulo={zona ? `Desde la zona en ${zona.municipio}` : "Desde este punto"} cerrar={cerrar} />
      <Opciones nombre="Qué ver" valor={ver} opciones={[["llegar", "Cómo llegar"], ["alcance", "Hasta dónde se llega a pie"]]} alCambiar={setVer} />
      {ver === "alcance" ? <Alcanza r={al?.de === donde_ ? al : null} nombre={deporte === "todos" ? "espacios" : `espacios de ${m.nombre.toLowerCase()}`} /> : <>
      <Opciones nombre="Medio" valor={medio} opciones={MEDIOS} alCambiar={setMedio} />
      <Opciones nombre="Destino" valor={destino} opciones={[["espacio", deporte === "todos" ? "Cualquier espacio" : m.nombre], ["municipal", "Sede municipal"], ["nacional", "Sede nacional"], ["indes", "INDES"]]} alCambiar={setDestino} />
      {medio === "bus" && <EscenarioBus bus={bus} alBus={alBus} />}
      <div aria-live="polite">
        {!listo ? <p className="py-2 text-sm">Buscando el camino…</p>
          : listo.error ? <p className="py-2 text-sm">{listo.error}</p>
          : listo.dato!.rutas.length === 0 ? <p className="py-2 text-sm">No hay camino mapeado desde este punto. Puede ser una isla o una calle sin conectar.</p>
          : <ul>{listo.dato!.rutas.map((x, i) => {
              const e = espacios.get(x.id)?.properties, s = sedes.find((i) => i.id === x.id) ?? indes.find((i) => i.numero === x.id), departamento = e?.departamento ?? s?.departamento;
              return (
                <li key={x.id}>
                  <button aria-pressed={i === elegida} onClick={() => { setElegida(i); alTrazar(x.linea); }} className={`flex min-h-12 w-full items-center gap-3 rounded px-2 text-left text-sm ${i === elegida ? "bg-white font-semibold" : "hover:bg-white/60"}`}>
                    <span className="flex-1">{e ? (destino === "municipal" && e.sede) || titulo(e) : s?.nombre ?? "Espacio sin nombre"}{departamento && <span className="block text-xs font-normal text-tenue">{departamento}</span>}</span>
                    <span className="text-right tabular-nums">{distancia(x.metros)}<span className="block text-xs font-normal text-tenue">{tiempo(x)}</span></span>
                  </button>
                </li>);
            })}</ul>}
      </div>
      <p className="text-xs text-tenue">
        {medio === "pie" ? "Por calles y veredas mapeadas, a 4.5 km por hora. No dice si es seguro: puede ir por la orilla de una carretera." : medio === "carro" ? "Sin tráfico, con velocidades supuestas por tipo de vía." : "Solo ida, y sin contar lo que se camina hasta la parada."}
        {destino === "municipal" && " Incluye las sedes nacionales y departamentales. El nivel sale sobre todo del nombre de cada lugar."}
        {destino === "nacional" && " Son sedes de competencia nacional, de un programa nacional de obras o del INDES; confirme que presten el espacio."}
        {destino === "indes" && " Son las instalaciones de la lista del INDES de 2019 que se pudieron ubicar; confirme que sigan abiertas."}
        {(listo?.dato?.acceso_m ?? 0) > 300 && ` La calle mapeada más cercana está a ${distancia(listo!.dato!.acceso_m)} del punto.`}
      </p>
      </>}
      {cercania && <div className="border-t border-linea pt-3">
        <h3 className="font-semibold">Si aquí hubiera {m.un}</h3>
        {cercania.gente === 0 ? <p className="mt-1 text-sm">No hay población estimada{donde && ` de ${donde}`} a menos de {radio} km de este punto.</p>
          : <p className="mt-1 text-sm">Hasta <strong>{aprox(cercania.sin)}</strong> personas que hoy no tienen {m.ninguno} vivirían a menos de {radio} km de {m.uno === "una" ? "ella" : "él"}, en línea recta; por calle serían menos. En total viven ahí {aprox(cercania.gente)} personas{donde && ` de ${donde}`}. No considera si el terreno está disponible.</p>}
      </div>}
      <Verificar punto={punto} />
    </section>
  );
}

function Alcanza({ r, nombre }: { r: { dato?: Alcance; error?: string } | null; nombre: string }) {
  if (!r) return <p className="py-2 text-sm">Calculando…</p>;
  if (!r.dato) return <p className="py-2 text-sm">{r.error}</p>;
  return (
    <div className="space-y-2 text-sm">
      <table className="w-full">
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Caminando</th><th scope="col" className="font-normal">Viven ahí</th><th scope="col" className="font-normal">{nombre[0].toUpperCase() + nombre.slice(1)}</th></tr></thead>
        <tbody>{r.dato.pasos.map((p, i) => <tr key={p.minutos} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium"><span aria-hidden className="mr-2 inline-block h-1 w-5 rounded align-middle" style={{ background: COLORES_ALCANCE[i] }} />{p.minutos} min</th><td>{aprox(p.personas)}</td><td>{entero(p.espacios)}</td></tr>)}</tbody>
      </table>
      <p className="text-xs text-tenue">Cada fila incluye a la anterior. Solo por calles y veredas mapeadas, a 4.5 km por hora y sin contar cuestas. La gente es una estimación a partir del censo.</p>
    </div>
  );
}

export function EscenarioBus({ bus, alBus }: { bus: Escenario; alBus: (b: Escenario) => void }) {
  return (
    <div className="space-y-2 rounded bg-aviso-fondo p-3 text-sm text-aviso">
      <p><strong>Escenario, no dato.</strong> Supone que un bus hace ese camino completo. No tenemos los recorridos ni las demoras reales. Referencia para la espera: la mitad de las rutas urbanas del área metropolitana pasa cada 6 minutos o menos, según el VMT (2026).</p>
      <div className="grid grid-cols-2 gap-3 font-medium">
        <label>Velocidad: {bus.kmh} km/h<input type="range" className="mt-1 w-full accent-cancha" min={BUS.kmh.min} max={BUS.kmh.max} value={bus.kmh} onChange={(e) => alBus({ ...bus, kmh: Number(e.target.value) })} /></label>
        <label>Espera: {bus.espera} min<input type="range" className="mt-1 w-full accent-cancha" min={BUS.espera.min} max={BUS.espera.max} step={1} value={bus.espera} onChange={(e) => alBus({ ...bus, espera: Number(e.target.value) })} /></label>
      </div>
    </div>
  );
}
