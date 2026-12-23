"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { claves } from "@/lib/aportes";
import { TERRITORIOS, TIPOS_INSTITUCION } from "@/lib/solicitudes";

const campo = "mt-1 h-12 w-full rounded border border-linea bg-white px-3 font-normal";

export default function Solicitud() {
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const cima = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (listo) cima.current?.focus(); }, [listo]);

  const enviar = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const d = new FormData(ev.currentTarget);
    setEnviando(true); setError("");
    try {
      const r = await fetch("/api/solicitudes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...Object.fromEntries(d), acepta: d.get("acepta") === "on" }) });
      if (r.ok) setListo(true);
      else setError(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "No pudimos guardar su solicitud. Intente de nuevo.");
    } catch {
      setError("No hay conexión. Lo que escribió sigue aquí; intente de nuevo.");
    }
    setEnviando(false);
  };

  if (listo) {
    return (
      <div className="space-y-4 rounded border border-linea bg-white p-6">
        <h2 ref={cima} tabIndex={-1} className="font-titulo text-3xl font-bold outline-none">Recibimos su solicitud</h2>
        <p>El equipo la revisa y le responde al correo que dejó. Mientras tanto puede usar el mapa público.</p>
        <Link href="/" className="inline-flex min-h-12 items-center rounded bg-cancha px-5 font-semibold text-white">Ver el mapa</Link>
      </div>
    );
  }
  return (
    <form onSubmit={enviar} className="space-y-5">
      <label className="block font-medium">Institución<input name="institucion" required minLength={2} maxLength={160} autoComplete="organization" className={campo} /></label>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block font-medium">Tipo
          <select name="tipo" required defaultValue="" className={campo}><option value="" disabled>Elija uno</option>{claves(TIPOS_INSTITUCION).map((k) => <option key={k} value={k}>{TIPOS_INSTITUCION[k]}</option>)}</select>
        </label>
        <label className="block font-medium">Territorio que le interesa
          <select name="territorio" required defaultValue="" className={campo}><option value="" disabled>Elija uno</option>{TERRITORIOS.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label className="block font-medium">Su nombre<input name="contacto_nombre" required minLength={2} maxLength={120} autoComplete="name" className={campo} /></label>
        <label className="block font-medium">Correo<input name="contacto_correo" type="email" required maxLength={254} autoComplete="email" className={campo} /></label>
      </div>
      <label className="block font-medium">¿Para qué usaría el análisis?
        <textarea name="uso" required minLength={10} maxLength={1000} className={`${campo} h-32 py-2`} />
        <span className="text-sm font-normal text-tenue">Por ejemplo: decidir en qué zonas construir canchas de baloncesto.</span>
      </label>
      <div hidden aria-hidden="true"><label>No llenar<input name="sitio" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex cursor-pointer items-start gap-3 rounded border border-linea bg-white p-4">
        <input type="checkbox" name="acepta" required className="mt-1 size-5 shrink-0 accent-cancha" />
        <span>Acepto que guarden mi nombre y correo para responder a esta solicitud. No se publican ni se usan para otra cosa, y puedo pedir que los borren cuando me escriban.</span>
      </label>
      <p role="alert" className={error ? "rounded bg-aviso-fondo px-4 py-3 text-aviso" : ""}>{error}</p>
      <button disabled={enviando} className="min-h-12 w-full rounded bg-cancha px-6 text-lg font-semibold text-white disabled:opacity-60 sm:w-auto">{enviando ? "Enviando…" : "Enviar solicitud"}</button>
    </form>
  );
}
