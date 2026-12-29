"use client";

import { useEffect, useRef, useState } from "react";
import { boton, botonFuerte } from "./Campos";

/** Devuelve siempre algo que se puede mostrar: el dato o el motivo por el que no se pudo */
export async function pedirA<T extends object>(ruta: string, metodo: string, cuerpo?: unknown): Promise<Partial<T> & { error?: string; codigo?: number }> {
  try {
    const r = await fetch(ruta, { method: metodo, headers: cuerpo ? { "Content-Type": "application/json" } : undefined, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    const o = ((await r.json().catch(() => null)) ?? {}) as Partial<T> & { error?: string };
    return r.ok ? o : ({ error: o.error ?? "No se pudo completar. Intente de nuevo.", codigo: r.status } as Partial<T> & { error: string; codigo: number });
  } catch {
    return { error: "No hay conexión. Intente de nuevo." } as Partial<T> & { error: string };
  }
}
export function bajar(nombre: string, texto: string, tipo: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Botones que copian un texto y dicen si se pudo */
export function Copiar({ textos, children }: { textos: Record<string, string>; children?: React.ReactNode }) {
  const [aviso, setAviso] = useState("");
  const copiar = (t: string) => (navigator.clipboard?.writeText(t) ?? Promise.reject()).then(() => setAviso("Copiado."), () => setAviso("No se pudo copiar. Selecciónelo a mano."));
  return (
    <>
      <div className="flex flex-wrap gap-2">{Object.entries(textos).map(([k, t]) => <button key={k} type="button" className={boton} onClick={() => copiar(t)}>{k}</button>)}{children}</div>
      <p role="status" className="text-sm text-tenue">{aviso}</p>
    </>
  );
}

/** La clave se muestra una sola vez: aquí no queda guardada de forma que se pueda volver a leer */
export function Guardar({ clave, ruta, nota, seguir }: { clave: string; ruta: string; nota: string; seguir: () => void }) {
  const cima = useRef<HTMLHeadingElement>(null);
  useEffect(() => { cima.current?.focus(); }, []);
  return (
    <div className="space-y-5 rounded border border-cancha bg-white p-5 sm:p-6">
      <h2 ref={cima} tabIndex={-1} className="font-titulo text-3xl font-bold outline-none">Guarde su clave</h2>
      <p>Es la única forma de entrar desde otro aparato, y solo se muestra ahora. {nota}</p>
      <p data-clave className="select-all rounded bg-cancha-claro px-3 py-4 text-center font-mono text-xl font-semibold leading-relaxed sm:text-2xl">{clave}</p>
      <Copiar textos={{ Copiar: clave }}>
        <button className={boton} onClick={() => bajar("clave-onid.txt", `Clave de ONID: ${clave}\nPara entrar: ${location.origin}${ruta}\nQuien tenga esta clave puede abrir su cuenta. No la comparta.\n`, "text/plain;charset=utf-8")}>Descargar</button>
      </Copiar>
      <button className={botonFuerte} onClick={seguir}>Ya la guardé</button>
    </div>
  );
}
