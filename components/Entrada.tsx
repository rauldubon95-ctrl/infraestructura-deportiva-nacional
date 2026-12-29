"use client";

import { useState } from "react";
import { irA } from "@/lib/ir";

export default function Entrada() {
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const entrar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setEnviando(true); setError("");
    try {
      const r = await fetch("/api/sesion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clave }) });
      const o = (await r.json().catch(() => null)) as { error?: string; ir?: string } | null;
      if (r.ok && o?.ir) return irA(o.ir);
      setError(o?.error ?? "No se pudo entrar. Intente de nuevo.");
    } catch {
      setError("No hay conexión. Intente de nuevo.");
    }
    setEnviando(false);
  };
  return (
    <form onSubmit={entrar} className="space-y-3 rounded border border-linea bg-white p-5">
      <label className="block font-medium">Clave o contraseña
        <input type="password" required autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} className="mt-1 h-12 w-full rounded border border-linea px-3" />
      </label>
      <p role="alert" className={error ? "rounded bg-aviso-fondo px-3 py-2 text-sm text-aviso" : ""}>{error}</p>
      <button disabled={enviando || !clave} className="min-h-12 w-full rounded bg-cancha font-semibold text-white disabled:opacity-60">{enviando ? "Entrando…" : "Entrar"}</button>
    </form>
  );
}
