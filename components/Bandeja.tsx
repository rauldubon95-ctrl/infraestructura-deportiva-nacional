import Link from "next/link";
import type { ReactNode } from "react";

export const botonBandeja = "min-h-10 rounded border border-linea bg-white px-3 text-sm font-medium hover:border-cancha";
export const botonPrincipal = `${botonBandeja} !border-cancha !bg-cancha text-white`;

export const fecha = (f: string) => new Date(f).toLocaleString("es-SV", { timeZone: "America/El_Salvador", dateStyle: "medium", timeStyle: "short" });

type Props<V extends string> = {
  titulo: string; nota: string; vistas: Record<V, string>; vista: V; alCambiar: (v: V) => void; error: string;
  datos: { conectada: boolean; filas: unknown[] } | null; vacio: string; children: ReactNode;
};

/** Marco común de las pantallas donde el equipo revisa lo recibido */
export default function Bandeja<V extends string>(p: Props<V>) {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <nav aria-label="Equipo" className="flex flex-wrap gap-x-5 gap-y-1 font-medium text-cancha [&_a]:underline [&_a]:underline-offset-2">
        <Link href="/analisis">Análisis</Link><Link href="/revision">Aportes</Link><Link href="/solicitudes">Solicitudes</Link><Link href="/instituciones">Cuentas</Link>
      </nav>
      <div className="space-y-2">
        <h1 className="font-titulo text-4xl font-bold">{p.titulo}</h1>
        <p className="text-tenue">{p.nota}</p>
      </div>
      <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
        {(Object.keys(p.vistas) as V[]).map((v) => <button key={v} aria-pressed={p.vista === v} onClick={() => p.alCambiar(v)} className={p.vista === v ? botonPrincipal : botonBandeja}>{p.vistas[v]}</button>)}
      </div>
      {p.error && <p role="alert" className="rounded bg-aviso-fondo px-4 py-3 text-aviso">{p.error}</p>}
      {!p.datos && !p.error && <p>Cargando…</p>}
      {p.datos && !p.datos.conectada && <p className="rounded bg-aviso-fondo px-4 py-3 text-aviso">La base todavía no está conectada.</p>}
      {p.datos?.conectada && !p.datos.filas.length && <p className="text-tenue">{p.vacio}</p>}
      <ul className="space-y-4">{p.children}</ul>
    </main>
  );
}

export function Tarjeta({ titulo, cuando, datos, children }: { titulo: string; cuando: string; datos: [string, ReactNode][]; children: ReactNode }) {
  return (
    <li className="space-y-3 rounded border border-linea bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-titulo text-xl font-semibold">{titulo}</h2><span className="text-sm text-tenue">{fecha(cuando)}</span></div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {datos.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-tenue">{k}</dt><dd className="whitespace-pre-line [overflow-wrap:anywhere]">{v}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-2">{children}</div>
    </li>
  );
}
