"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { COBERTURA, type Entrega, diaDe, mensaje } from "@/lib/solicitudes";
import { boton, botonFuerte, campo } from "./Campos";
import { Copiar } from "./Clave";

/** Qué cubre una cuenta y hasta cuándo. Al aprobar, la fecha empieza vacía: es una decisión, no un valor por defecto. */
export function DatosAcceso({ territorio = "sv", vence = "", si, alGuardar, alCancelar, children }: { territorio?: string; vence?: string; si: string; alGuardar: (d: { territorio: string; vence: string; enviar: boolean }) => Promise<void>; alCancelar: () => void; children?: ReactNode }) {
  const [enviando, setEnviando] = useState(false);
  const guardar = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const d = new FormData(ev.currentTarget);
    setEnviando(true);
    await alGuardar({ territorio: String(d.get("territorio")), vence: String(d.get("vence")), enviar: d.get("enviar") === "on" });
    setEnviando(false);
  };
  return (
    <form onSubmit={guardar} className="w-full space-y-4 rounded bg-cancha-claro p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block font-medium">Territorio que cubre<select name="territorio" defaultValue={territorio} className={campo}>{Object.entries(COBERTURA).map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
        <label className="block font-medium">Acceso hasta<input type="date" name="vence" required defaultValue={vence} max="2099-12-31" className={campo} /></label>
      </div>
      {children}
      <div className="flex flex-wrap gap-2"><button disabled={enviando} className={botonFuerte}>{si}</button><button type="button" className={boton} onClick={alCancelar}>Cancelar</button></div>
    </form>
  );
}

/** El enlace recién creado. La base solo guarda su resumen: si se pierde, se crea otro. */
export function EnlaceListo({ entrega, cerrar }: { entrega: Entrega; cerrar: () => void }) {
  const cima = useRef<HTMLHeadingElement>(null);
  useEffect(() => { cima.current?.focus(); }, []);
  return (
    <div className="w-full space-y-3 rounded border border-cancha bg-cancha-claro p-4">
      <h3 ref={cima} tabIndex={-1} className="font-titulo text-xl font-semibold outline-none">{entrega.enviado ? "Enlace enviado por correo" : "Entregue este enlace"}</h3>
      {entrega.enviado === false && <p role="alert" className="rounded bg-aviso-fondo px-3 py-2 text-aviso">El correo no salió. Entregue el enlace a mano.</p>}
      <p data-enlace className="select-all break-all rounded bg-white px-3 py-3 font-mono text-sm">{entrega.enlace}</p>
      <Copiar textos={{ "Copiar enlace": entrega.enlace, "Copiar mensaje": mensaje(entrega) }}>
        <button type="button" className={boton} onClick={cerrar}>Listo</button>
      </Copiar>
      <p className="text-sm">Sirve una sola vez y vence el {diaDe(entrega.vence)}. Solo se muestra ahora. Envíelo únicamente al contacto: quien lo abra primero se queda con la clave.</p>
    </div>
  );
}

/** Quita una entrega ya cerrada de las que siguen a la vista */
export const sin = (e: Record<string, Entrega>, id: string) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== id));

export const PorCorreo = ({ correo }: { correo: string }) => <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" name="enviar" className="mt-1 size-5 shrink-0 accent-cancha" /><span className="[overflow-wrap:anywhere]">Enviar el enlace a {correo}</span></label>;
