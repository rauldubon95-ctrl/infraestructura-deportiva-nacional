"use client";

import { Layers } from "lucide-react";
import { useState } from "react";
import { CLASES_EJES, CRUCE, ENCIMA, type Encima, SIN_DATO, SOLO_AMSS, TEMAS, type Tema } from "@/lib/capas";
import { COLORES_VIAJE } from "@/lib/viajes";

type Props = {
  tema: Tema; alTema: (t: Tema) => void; encima: ReadonlySet<Encima>; alEncima: (e: Encima) => void;
  opacidad: number; alOpacidad: (n: number) => void; aportes: boolean; metropolitano: boolean;
  /** El distrito cuyos viajes se están viendo */
  distrito: string | null;
};

/** Control de capas y leyenda, sobre el mapa. La leyenda siempre está a la vista: un color sin clave no dice nada. */
export default function Capas(p: Props) {
  const [abierto, setAbierto] = useState(false);
  const hay = (k: Tema | Encima) => p.metropolitano || !SOLO_AMSS.has(k);
  return (
    <>
      <div className="absolute right-3 top-3 z-[1000] w-64 max-w-[calc(100%-1.5rem)] text-sm">
        <button aria-expanded={abierto} onClick={() => setAbierto(!abierto)} className="ml-auto flex min-h-10 items-center gap-2 rounded bg-white px-3 font-medium shadow-sm hover:text-cancha"><Layers size={17} aria-hidden />Capas</button>
        {abierto && (
          <div className="mt-2 max-h-[calc(55dvh-5rem)] space-y-3 overflow-y-auto rounded bg-white p-3 shadow-md lg:max-h-[70dvh]">
            <fieldset>
              <legend className="mb-1 font-semibold">Pintar el territorio</legend>
              {(Object.keys(TEMAS) as Tema[]).filter(hay).map((t) => (
                <label key={t} className="flex min-h-9 items-center gap-2"><input type="radio" name="tema" className="size-4 accent-cancha" checked={p.tema === t} onChange={() => p.alTema(t)} />{TEMAS[t].nombre}</label>
              ))}
            </fieldset>
            <label className="block">Intensidad del color<input type="range" className="mt-1 w-full accent-cancha" min={0.3} max={1} step={0.05} value={p.opacidad} disabled={p.tema === "nada"} onChange={(e) => p.alOpacidad(Number(e.target.value))} /></label>
            <fieldset className="border-t border-linea pt-2">
              <legend className="sr-only">Poner encima</legend>
              <p className="mb-1 font-semibold" aria-hidden>Poner encima</p>
              {(Object.keys(ENCIMA) as Encima[]).filter(hay).map((k) => (
                <label key={k} className="flex items-start gap-2 py-1.5"><input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-cancha" checked={p.encima.has(k)} onChange={() => p.alEncima(k)} /><span>{ENCIMA[k].nombre}<span className="block text-xs text-tenue">{ENCIMA[k].nota}</span></span></label>
              ))}
            </fieldset>
          </div>
        )}
      </div>
      <Leyenda {...p} />
    </>
  );
}

function Leyenda({ tema, encima, aportes, distrito }: Props) {
  const t = TEMAS[tema];
  if (tema === "nada" && !encima.size && !aportes) return null;
  return (
    <details open className={`absolute ${encima.has("satelite") ? "bottom-12" : "bottom-6"} left-3 z-[1000] max-w-72 rounded bg-white/95 p-3 text-xs shadow-sm max-lg:hidden`}>
      <summary className="cursor-pointer text-sm font-semibold">{tema === "nada" ? "Símbolos" : t.nombre}</summary>
      <Clave tema={tema} encima={encima} aportes={aportes} distrito={distrito} />
    </details>
  );
}

/** En el teléfono la leyenda va debajo del mapa, donde no lo tapa */
export function Clave({ tema, encima, aportes, distrito }: Pick<Props, "tema" | "encima" | "aportes" | "distrito">) {
  const t = TEMAS[tema];
  return (
    <div className="space-y-1.5 text-xs">
      {tema !== "nada" && <p className="pt-1.5">{t.pregunta}</p>}
      {tema === "cruce" ? <LeyendaCruce /> : t.tramos.length > 0 && (
        <div className="space-y-0.5">{t.tramos.map((x) => <Muestra key={x.texto} color={x.color} texto={x.texto} />)}</div>
      )}
      {tema !== "nada" && <>
        {!["presion", "sedes-municipal", "sedes-nacional", "patron", "vehiculo"].includes(tema) && <Muestra color={SIN_DATO} texto={tema === "demora" ? "Sin dato: el mapa oficial no llega" : "Sin ruta mapeada"} />}
        <p className="text-tenue">{t.nota} Hexágono pequeño: vive poca gente.</p>
        <p className="text-tenue">Fuente: {t.fuente}.</p>
      </>}
      {encima.has("espacios") && <Muestra redondo color="#f2a600" texto="Espacio deportivo: más grande, más gente depende" />}
      {encima.has("sedes") && <Muestra redondo color="#f2a600" texto="Sede municipal o nacional: más grande, más gente depende" />}
      {encima.has("indes") && <Muestra color="#14201b" texto="Instalación del INDES, lista de 2019 (blanca: ubicación probable)" />}
      {encima.has("candidatos") && <Muestra redondo color="#ffffff" borde="#b3245f" texto="Lugar por verificar: quizá ya hay una cancha" />}
      {encima.has("zonas") && <Muestra redondo color="#14201b" texto="Zona donde rendiría más una cancha" />}
      {encima.has("trabajo") && (distrito ? <>
        <Muestra color={COLORES_VIAJE.sale} texto={`Salen de ${distrito} a trabajar`} />
        <Muestra color={COLORES_VIAJE.llega} texto={`Llegan a ${distrito} a trabajar`} />
      </> : <Muestra color={COLORES_VIAJE.sale} texto="Viajes al trabajo. El círculo es adonde llegan" />)}
      {encima.has("pico") && <Muestra color="#e60000" texto="Calle a 20 km/h en hora pico (OPAMSS, sin fecha)" />}
      {encima.has("ejes") && <>
        <p className="pt-1 font-medium">Rutas de bus que pasan por el eje</p>
        <div className="space-y-0.5">{CLASES_EJES.map(([color, texto]) => <Muestra key={texto} color={color} texto={texto} />)}</div>
        <p className="text-tenue">Fuente: OPAMSS con datos del Ministerio de Obras Públicas, sin fecha. Una calle sin color puede tener buses.</p>
      </>}
      {encima.has("paradas") && <Muestra redondo color="#ffffff" texto="Parada de bus mapeada" />}
      {aportes && <Muestra redondo color="#0b5d43" texto="Asistencia reportada" />}
    </div>
  );
}

const Muestra = ({ color, texto, redondo, borde }: { color: string; texto: string; redondo?: boolean; borde?: string }) => (
  <p className="flex items-center gap-2"><span className={`size-3.5 shrink-0 border border-black/25 ${redondo ? "rounded-full" : ""}`} style={borde ? { background: color, border: `3px dashed ${borde}` } : { background: color }} />{texto}</p>
);

function LeyendaCruce() {
  return (
    <table className="border-separate border-spacing-0.5">
      <caption className="text-left text-tenue">Hogares sin carro ni moto ↑ &nbsp; Distancia a pie →</caption>
      <tbody>
        {[2, 1, 0].map((f) => <tr key={f}><th scope="row" className="pr-1 text-right font-normal">{CRUCE.vehiculo[f]}</th>{CRUCE.colores[f].map((c) => <td key={c} className="h-6 w-11" style={{ background: c }} />)}</tr>)}
        <tr><td />{CRUCE.distancia.map((d) => <th key={d} scope="col" className="align-top text-[0.65rem] font-normal leading-tight">{d}</th>)}</tr>
      </tbody>
    </table>
  );
}
