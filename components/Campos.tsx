"use client";

import { type ReactNode, useState } from "react";
import { claves } from "@/lib/aportes";

export const campo = "mt-1 h-12 w-full rounded border border-linea bg-white px-3 font-normal";
export const boton = "min-h-11 rounded border border-linea bg-white px-4 font-medium hover:border-cancha disabled:opacity-60";
export const botonFuerte = "min-h-12 rounded bg-cancha px-5 font-semibold text-white disabled:opacity-60";
const opcion = "flex min-h-11 cursor-pointer items-center gap-2 rounded border border-linea bg-white px-2.5 py-2 leading-tight has-[:checked]:border-cancha has-[:checked]:bg-cancha-claro";

export function Bloque({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) {
  return <section className="space-y-4"><div><h2 className="font-titulo text-2xl font-semibold">{titulo}</h2>{ayuda && <p className="text-tenue">{ayuda}</p>}</div>{children}</section>;
}

export function Lista({ titulo, vacio, opciones, valor, poner }: { titulo: string; vacio: string; opciones: Record<string, string>; valor: string; poner: (v: string) => void }) {
  return <label className="block font-medium">{titulo}<select className={campo} value={valor} onChange={(e) => poner(e.target.value)}><option value="">{vacio}</option>{claves(opciones).map((k) => <option key={k} value={k}>{opciones[k]}</option>)}</select></label>;
}

export function Varias({ titulo, opciones, elegidas, alternar }: { titulo: string; opciones: Record<string, string>; elegidas: string[]; alternar: (v: string) => void }) {
  return (
    <fieldset><legend className="mb-2 font-medium">{titulo}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {claves(opciones).map((k) => <label key={k} className={opcion}><input type="checkbox" className="size-5 shrink-0 accent-cancha" checked={elegidas.includes(k)} onChange={() => alternar(k)} />{opciones[k]}</label>)}
      </div>
    </fieldset>
  );
}

export const Aviso = ({ children }: { children: ReactNode }) => <p role="alert" className={children ? "rounded bg-aviso-fondo px-4 py-3 text-aviso" : ""}>{children}</p>;

/** Pide confirmar lo que no se puede deshacer. El foco cae en «no». */
export function Confirmar({ texto, pregunta, si, alConfirmar }: { texto: string; pregunta: string; si: string; alConfirmar: () => Promise<void> }) {
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  if (!abierto) return <button className={`${boton} block`} onClick={() => setAbierto(true)}>{texto}</button>;
  return (
    <div role="group" aria-label={texto} className="w-full space-y-3 rounded bg-aviso-fondo p-4 text-base text-aviso">
      <p>{pregunta}</p>
      <div className="flex flex-wrap gap-2 text-tinta">
        <button autoFocus className={boton} onClick={() => setAbierto(false)}>No, dejarlo así</button>
        <button disabled={enviando} className={`${boton} !border-aviso`} onClick={async () => { setEnviando(true); await alConfirmar(); setEnviando(false); setAbierto(false); }}>{si}</button>
      </div>
    </div>
  );
}
