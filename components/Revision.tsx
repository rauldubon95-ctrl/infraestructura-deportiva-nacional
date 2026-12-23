"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACCESO, type Aporte, BARRERAS, DEPORTES_APORTE, ESTADOS, HORARIOS, INFRAESTRUCTURA, MUJERES } from "@/lib/aportes";
import { entero } from "@/lib/datos";
import { irA } from "@/lib/ir";

const VISTAS = { recibido: "Por revisar", aceptado: "Aceptados", rechazado: "Rechazados", duplicado: "Duplicados" } as const;
type Vista = keyof typeof VISTAS;
const boton = "min-h-10 rounded border border-linea bg-white px-3 text-sm font-medium hover:border-cancha";

export default function Revision() {
  const [vista, setVista] = useState<Vista>("recibido");
  const [r, setR] = useState<{ vista: Vista; conectada: boolean; aportes: Aporte[] } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let vigente = true;
    fetch(`/api/aportes?estado=${vista}`).then(async (x) => {
      if (x.status === 401) return irA("/acceso");
      const o = await x.json();
      if (!vigente) return;
      if (x.ok) { setR({ vista, ...o }); setError(""); } else setError(o.error);
    }).catch(() => vigente && setError("No hay conexión."));
    return () => { vigente = false; };
  }, [vista]);

  const decidir = async (id: string, estado: Vista) => {
    const x = await fetch("/api/aportes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, estado }) }).catch(() => null);
    if (x?.ok) { setR((v) => v && { ...v, aportes: v.aportes.filter((a) => a.id !== id) }); setError(""); }
    else setError(((await x?.json().catch(() => null)) as { error?: string } | null)?.error ?? "No se pudo guardar la decisión.");
  };

  const datos = r?.vista === vista ? r : null;
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-titulo text-4xl font-bold">Aportes de la gente</h1>
        <Link href="/analisis" className="font-medium text-cancha underline underline-offset-2">Ver el análisis</Link>
      </div>
      <p className="text-tenue">Solo los aceptados aparecen en el análisis. Aceptar no significa que el dato esté medido: sigue siendo lo que contó una persona.</p>
      <div role="group" aria-label="Estado" className="flex flex-wrap gap-2">
        {(Object.keys(VISTAS) as Vista[]).map((v) => <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)} className={`${boton} ${vista === v ? "!border-cancha !bg-cancha text-white" : ""}`}>{VISTAS[v]}</button>)}
      </div>
      {error && <p role="alert" className="rounded bg-aviso-fondo px-4 py-3 text-aviso">{error}</p>}
      {!datos && !error && <p>Cargando…</p>}
      {datos && !datos.conectada && <p className="rounded bg-aviso-fondo px-4 py-3 text-aviso">La base de aportes todavía no está conectada.</p>}
      {datos?.conectada && !datos.aportes.length && <p className="text-tenue">{vista === "recibido" ? "No hay aportes por revisar." : "Nada en esta lista."}</p>}
      <ul className="space-y-4">
        {datos?.aportes.map((a) => (
          <li key={a.id} className="space-y-3 rounded border border-linea bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-titulo text-xl font-semibold">{a.nombre_lugar ?? INFRAESTRUCTURA[a.infraestructura]}</h2>
              <span className="text-sm text-tenue">{new Date(a.created_at).toLocaleString("es-SV", { timeZone: "America/El_Salvador", dateStyle: "medium", timeStyle: "short" })}</span>
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {([
                ["Qué es", `${INFRAESTRUCTURA[a.infraestructura]} · ${a.deportes.map((x) => DEPORTES_APORTE[x]).join(", ")}`],
                ["Gente", a.personas_dia === 0 ? "Nadie la usa" : `${entero(a.personas_dia)} al día, ${a.dias_semana} días a la semana`],
                ["Mujeres", a.mujeres && MUJERES[a.mujeres]], ["Horario", a.horarios?.map((x) => HORARIOS[x]).join(", ")],
                ["Estado", a.estado_percibido && ESTADOS[a.estado_percibido]], ["Entrada", a.acceso && ACCESO[a.acceso]],
                ["Obstáculos", a.barreras?.map((x) => BARRERAS[x]).join(", ")], ["Comentario", a.comentario],
                ["Ubicación", { gps: `Teléfono, ±${a.precision_gps_m ?? "?"} m`, mapa: "Marcada en el mapa", espacio: "Espacio que ya estaba en el mapa" }[a.punto_origen]],
              ] as [string, string | null | undefined][]).filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-tenue">{k}</dt><dd className="break-words">{v}</dd></div>)}
            </dl>
            <div className="flex flex-wrap gap-2">
              {vista === "recibido" ? <>
                <button className={`${boton} !border-cancha !bg-cancha text-white`} onClick={() => decidir(a.id, "aceptado")}>Aceptar</button>
                <button className={boton} onClick={() => decidir(a.id, "duplicado")}>Es duplicado</button>
                <button className={boton} onClick={() => decidir(a.id, "rechazado")}>Rechazar</button>
              </> : <button className={boton} onClick={() => decidir(a.id, "recibido")}>Volver a revisar</button>}
              <a className={`${boton} inline-flex items-center`} target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${a.lat}&mlon=${a.lng}#map=18/${a.lat}/${a.lng}`}>Ver el punto</a>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
