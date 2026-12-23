"use client";

import { useEffect, useState } from "react";
import { type Entidad, distancia, titulo } from "@/lib/datos";
import type { Punto } from "@/lib/mapa";
import { DEPORTES_MODELO, type Deporte, aprox } from "@/lib/presion";
import { BUS, type ModoRuta, type RespuestaRuta, type Ruta, type Zona, duracion, minutosEnBus } from "@/lib/traslado";
import { Encabezado, Opciones } from "./comunes";

export type Medio = "pie" | "bus" | "carro";
export type Escenario = { kmh: number; espera: number };
const MEDIOS = [["pie", "A pie"], ["bus", "En bus"], ["carro", "En carro"]] as const;

type Props = {
  punto: Punto; zona: Zona | null; deporte: Deporte; radio: number; donde: string; espacios: Map<string, Entidad>;
  cercania: { gente: number; sin: number } | null; bus: Escenario; alBus: (b: Escenario) => void;
  pedir: <T>(url: string) => Promise<T>; alTrazar: (linea: [number, number][] | null) => void; cerrar: () => void;
};

/** Cómo llegar desde un punto a los espacios más cercanos por calle, y qué cambiaría con una cancha ahí. */
export default function PanelPunto({ punto, zona, deporte, radio, donde, espacios, cercania, bus, alBus, pedir, alTrazar, cerrar }: Props) {
  const [medio, setMedio] = useState<Medio>("pie");
  const [destino, setDestino] = useState<"espacio" | "estadio">("espacio");
  const [r, setR] = useState<{ de: string; dato?: RespuestaRuta; error?: string } | null>(null);
  const [elegida, setElegida] = useState(0);
  const m = DEPORTES_MODELO[deporte];
  const modo: ModoRuta = medio === "pie" ? "pie" : "carro"; // el bus va por donde va un carro
  const consulta = new URLSearchParams({ lat: punto.lat.toFixed(5), lng: punto.lng.toFixed(5), modo, destino: destino === "estadio" ? "estadio" : deporte }).toString();

  useEffect(() => {
    let vigente = true;
    alTrazar(null);
    pedir<RespuestaRuta>(`/api/analisis/ruta?${consulta}`)
      .then((dato) => { if (vigente) { setR({ de: consulta, dato }); setElegida(0); alTrazar(dato.rutas[0]?.linea ?? null); } })
      .catch((e: Error) => vigente && setR({ de: consulta, error: e.message }));
    return () => { vigente = false; };
  }, [consulta, pedir, alTrazar]);

  const listo = r?.de === consulta ? r : null;
  const tiempo = (x: Ruta) => duracion(medio === "bus" ? minutosEnBus(x.metros, bus.kmh, bus.espera) : x.minutos);
  return (
    <section className="space-y-3 border-b border-linea bg-cancha-claro p-4" aria-label="Desde este punto">
      <Encabezado titulo={zona ? `Desde la zona en ${zona.municipio}` : "Cómo llegar desde aquí"} cerrar={cerrar} />
      <Opciones nombre="Medio" valor={medio} opciones={MEDIOS} alCambiar={setMedio} />
      <Opciones nombre="Destino" valor={destino} opciones={[["espacio", deporte === "todos" ? "Cualquier espacio" : m.nombre], ["estadio", "Estadio"]]} alCambiar={setDestino} />
      {medio === "bus" && <EscenarioBus bus={bus} alBus={alBus} />}
      <div aria-live="polite">
        {!listo ? <p className="py-2 text-sm">Buscando el camino…</p>
          : listo.error ? <p className="py-2 text-sm">{listo.error}</p>
          : listo.dato!.rutas.length === 0 ? <p className="py-2 text-sm">No hay camino mapeado desde este punto. Puede ser una isla o una calle sin conectar.</p>
          : <ul>{listo.dato!.rutas.map((x, i) => {
              const e = espacios.get(x.id)?.properties;
              return (
                <li key={x.id}>
                  <button aria-pressed={i === elegida} onClick={() => { setElegida(i); alTrazar(x.linea); }} className={`flex min-h-12 w-full items-center gap-3 rounded px-2 text-left text-sm ${i === elegida ? "bg-white font-semibold" : "hover:bg-white/60"}`}>
                    <span className="flex-1">{e ? titulo(e) : "Espacio sin nombre"}{e?.departamento && <span className="block text-xs font-normal text-tenue">{e.departamento}</span>}</span>
                    <span className="text-right tabular-nums">{distancia(x.metros)}<span className="block text-xs font-normal text-tenue">{tiempo(x)}</span></span>
                  </button>
                </li>);
            })}</ul>}
      </div>
      <p className="text-xs text-tenue">
        {medio === "pie" ? "Por calles y veredas mapeadas, a 4.5 km por hora. No dice si es seguro: puede ir por la orilla de una carretera." : medio === "carro" ? "Sin tráfico, con velocidades supuestas por tipo de vía." : "Solo ida, y sin contar lo que se camina hasta la parada."}
        {(listo?.dato?.acceso_m ?? 0) > 300 && ` La calle mapeada más cercana está a ${distancia(listo!.dato!.acceso_m)} del punto.`}
      </p>
      {cercania && <div className="border-t border-linea pt-3">
        <h3 className="font-semibold">Si aquí hubiera {m.un}</h3>
        <p className="mt-1 text-sm">Hasta <strong>{aprox(cercania.sin)}</strong> personas que hoy no tienen {m.ninguno} vivirían a menos de {radio} km de {m.uno === "una" ? "ella" : "él"}, en línea recta; por calle serían menos. En total viven ahí {aprox(cercania.gente)} personas{donde && ` de ${donde}`}. No considera si el terreno está disponible.</p>
      </div>}
    </section>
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
