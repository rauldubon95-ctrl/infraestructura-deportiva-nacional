"use client";

import { Crosshair } from "lucide-react";
import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ACCESO, BARRERAS, DEPORTES_APORTE, ESTADOS, HORARIOS, INFRAESTRUCTURA, MUJERES, claves } from "@/lib/aportes";
import { CLASES, DEPORTES, type Entidad, cargarEspacios, entero, titulo } from "@/lib/datos";
import type { Punto } from "@/lib/mapa";

const MapaPunto = dynamic(() => import("./MapaPunto"), { ssr: false });

const VACIO = {
  nombre_lugar: "", deportes: [] as string[], infraestructura: "", personas_dia: "", dias_semana: "", mujeres: "", horarios: [] as string[],
  estado_percibido: "", acceso: "", barreras: [] as string[], comentario: "", sitio: "",
};
const PAIS = { lat: [13, 14.5], lng: [-90.2, -87.6] };
const campo = "mt-1 h-12 w-full rounded border border-linea bg-white px-3 font-normal";
const opcion = "flex min-h-11 cursor-pointer items-center gap-2 rounded border border-linea bg-white px-2.5 py-2 leading-tight has-[:checked]:border-cancha has-[:checked]:bg-cancha-claro";

export default function Formulario() {
  const [espacios, setEspacios] = useState<Entidad[]>([]);
  const [punto, setPunto] = useState<Punto | null>(null);
  const [origen, setOrigen] = useState<"gps" | "mapa" | "espacio">("mapa");
  const [precision, setPrecision] = useState<number | null>(null);
  const [espacio, setEspacio] = useState<Entidad | null>(null);
  const [d, setD] = useState(VACIO);
  const [aviso, setAviso] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);
  const cima = useRef<HTMLHeadingElement>(null);
  const salida = useRef<HTMLParagraphElement>(null);

  // Si la capa no carga, igual se puede marcar el punto a mano
  useEffect(() => { cargarEspacios().then(setEspacios).catch(() => setAviso("No cargaron las canchas del mapa. Puede marcar el lugar a mano.")); }, []);
  useEffect(() => { if (listo) cima.current?.focus(); }, [listo]);

  const poner = (c: Partial<typeof VACIO>) => { setD({ ...d, ...c }); setError(""); };
  const alternar = (c: "deportes" | "horarios" | "barreras", v: string) => poner({ [c]: d[c].includes(v) ? d[c].filter((x) => x !== v) : [...d[c], v] });

  const elegir = (p: Punto, e: Entidad | null) => {
    setPunto(p); setEspacio(e); setOrigen(e ? "espacio" : "mapa"); setPrecision(null); setAviso(""); setError("");
  };
  const ubicarme = () => {
    if (!navigator.geolocation) return setAviso("Este navegador no da la ubicación. Toque el lugar en el mapa.");
    setAviso("Buscando su ubicación…");
    navigator.geolocation.getCurrentPosition(({ coords: c }) => {
      if (c.latitude < PAIS.lat[0] || c.latitude > PAIS.lat[1] || c.longitude < PAIS.lng[0] || c.longitude > PAIS.lng[1]) return setAviso("Su ubicación está fuera de El Salvador. Toque el lugar en el mapa.");
      setPunto({ lat: c.latitude, lng: c.longitude }); setEspacio(null); setOrigen("gps"); setPrecision(Math.round(c.accuracy)); setError("");
      setAviso(c.accuracy > 50 ? `La señal es imprecisa (±${entero(c.accuracy)} m). Si el círculo no cayó en el lugar, tóquelo en el mapa.` : "");
    }, () => setAviso("No se pudo obtener la ubicación. Toque el lugar en el mapa."), { enableHighAccuracy: true, timeout: 15000 });
  };

  const nadie = d.personas_dia !== "" && Number(d.personas_dia) === 0;
  const porSemana = Number(d.personas_dia) * Number(d.dias_semana);
  const falta = !punto ? "Marque el lugar en el mapa." : !d.infraestructura ? "Elija qué instalación hay." : !d.deportes.length ? "Elija al menos un deporte."
    : d.personas_dia === "" ? "Escriba cuántas personas llegan. Si nadie la usa, ponga 0." : !nadie && !d.dias_semana ? "Elija cuántos días a la semana hay gente." : "";

  const enviar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (falta) { setError(falta); salida.current?.scrollIntoView({ block: "center" }); return; }
    setEnviando(true); setError("");
    try {
      const o = (v: string) => v || null, lista = (v: string[]) => (v.length ? v : null);
      const r = await fetch("/api/aportes", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          espacio_mapa: espacio?.properties.id ?? null, lat: Number(punto!.lat.toFixed(6)), lng: Number(punto!.lng.toFixed(6)), punto_origen: origen, precision_gps_m: precision,
          nombre_lugar: o(d.nombre_lugar.trim()), deportes: d.deportes, infraestructura: d.infraestructura, personas_dia: Number(d.personas_dia), dias_semana: nadie ? 0 : Number(d.dias_semana),
          mujeres: nadie ? null : o(d.mujeres), horarios: nadie ? null : lista(d.horarios), estado_percibido: d.estado_percibido ? Number(d.estado_percibido) : null,
          acceso: o(d.acceso), barreras: lista(d.barreras), comentario: o(d.comentario.trim()), sitio: d.sitio,
        }),
      });
      if (r.ok) setListo(true);
      else setError(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "No pudimos guardar su aporte. Intente de nuevo.");
    } catch {
      setError("No hay conexión. Lo que escribió sigue aquí; intente de nuevo.");
    }
    setEnviando(false);
  };

  if (listo) {
    return (
      <div className="space-y-4 rounded border border-linea bg-white p-6">
        <h2 ref={cima} tabIndex={-1} className="font-titulo text-3xl font-bold outline-none">Gracias. Recibimos su aporte</h2>
        <p>El equipo lo revisa antes de usarlo en los cálculos. No guardamos quién lo envió, así que no podremos escribirle.</p>
        <button className="min-h-12 rounded bg-cancha px-5 font-semibold text-white" onClick={() => { setD(VACIO); setPunto(null); setEspacio(null); setAviso(""); setListo(false); window.scrollTo(0, 0); }}>
          Contar de otro lugar
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-10">
      <Bloque titulo="¿Dónde es?" ayuda="Acérquese y toque la cancha. Si no aparece, toque el punto donde está.">
        <div className="relative isolate h-80 overflow-hidden rounded border border-linea"><MapaPunto espacios={espacios} punto={punto} alElegir={elegir} /></div>
        <button type="button" onClick={ubicarme} className="inline-flex min-h-11 items-center gap-2 rounded border border-linea bg-white px-4 font-medium hover:border-cancha"><Crosshair size={18} aria-hidden /> Estoy ahí ahora</button>
        <p role="status" className="text-sm">
          {aviso || (espacio ? `Eligió: ${titulo(espacio.properties)} (${CLASES[espacio.properties.clase].toLowerCase()}${espacio.properties.deportes.length ? `, ${espacio.properties.deportes.map((x) => DEPORTES[x].toLowerCase()).join(", ")}` : ""})`
            : punto ? "Lugar marcado. Si no quedó bien, toque de nuevo." : "Todavía no ha marcado el lugar.")}
        </p>
        <label className="block font-medium">¿Cómo le dicen? <span className="font-normal text-tenue">(opcional)</span>
          <input className={campo} maxLength={120} value={d.nombre_lugar} onChange={(e) => poner({ nombre_lugar: e.target.value })} />
        </label>
      </Bloque>

      <Bloque titulo="¿Qué hay y qué se practica?">
        <label className="block font-medium">Instalación
          <select className={campo} value={d.infraestructura} onChange={(e) => poner({ infraestructura: e.target.value })}>
            <option value="">Elija una</option>{claves(INFRAESTRUCTURA).map((k) => <option key={k} value={k}>{INFRAESTRUCTURA[k]}</option>)}
          </select>
        </label>
        <Varias titulo="Deportes que se practican ahí (hasta 6)" opciones={DEPORTES_APORTE} elegidas={d.deportes} alternar={(v) => (d.deportes.length < 6 || d.deportes.includes(v)) && alternar("deportes", v)} />
      </Bloque>

      <Bloque titulo="¿Cuánta gente llega?" ayuda="Un cálculo a ojo sirve. Cuente a quienes practican, no a quienes miran.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-medium">Personas en un día normal
            <input className={campo} type="number" inputMode="numeric" min={0} max={20000} step={1} value={d.personas_dia} onChange={(e) => poner({ personas_dia: e.target.value.replace(/\D/g, "").slice(0, 5) })} />
          </label>
          <label className="block font-medium">Días a la semana que hay gente
            <select className={campo} disabled={nadie} value={nadie ? "" : d.dias_semana} onChange={(e) => poner({ dias_semana: e.target.value })}>
              <option value="">{nadie ? "No aplica" : "Elija"}</option>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n}>{n}</option>)}
            </select>
          </label>
        </div>
        {porSemana > 0 && <p className="text-sm text-tenue">Son unas {entero(porSemana)} asistencias por semana.</p>}
        {!nadie && <>
          <Varias titulo="¿A qué hora? (opcional)" opciones={HORARIOS} elegidas={d.horarios} alternar={(v) => alternar("horarios", v)} />
          <label className="block font-medium">¿Cuántas son mujeres? <span className="font-normal text-tenue">(opcional)</span>
            <select className={campo} value={d.mujeres} onChange={(e) => poner({ mujeres: e.target.value })}><option value="">No sé</option>{claves(MUJERES).map((k) => <option key={k} value={k}>{MUJERES[k]}</option>)}</select>
          </label>
        </>}
      </Bloque>

      <Bloque titulo="¿En qué condiciones está?" ayuda="Todo esto es opcional.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-medium">Estado
            <select className={campo} value={d.estado_percibido} onChange={(e) => poner({ estado_percibido: e.target.value })}><option value="">No sé</option>{([4, 3, 2, 1] as const).map((k) => <option key={k} value={k}>{ESTADOS[k]}</option>)}</select>
          </label>
          <label className="block font-medium">¿Quién puede entrar?
            <select className={campo} value={d.acceso} onChange={(e) => poner({ acceso: e.target.value })}><option value="">No sé</option>{claves(ACCESO).map((k) => <option key={k} value={k}>{ACCESO[k]}</option>)}</select>
          </label>
        </div>
        <Varias titulo="¿Qué le impide a la gente practicar ahí?" opciones={BARRERAS} elegidas={d.barreras} alternar={(v) => alternar("barreras", v)} />
        <label className="block font-medium">¿Algo más?
          <textarea className={`${campo} h-28 py-2`} maxLength={600} value={d.comentario} onChange={(e) => poner({ comentario: e.target.value })} />
          <span className="text-sm font-normal text-tenue">No escriba nombres, teléfonos ni correos.</span>
        </label>
        <div hidden aria-hidden="true"><label>No llenar<input tabIndex={-1} autoComplete="off" value={d.sitio} onChange={(e) => poner({ sitio: e.target.value })} /></label></div>
      </Bloque>

      <div className="space-y-3">
        <p ref={salida} role="alert" className={error ? "rounded bg-aviso-fondo px-4 py-3 text-aviso" : ""}>{error}</p>
        <button disabled={enviando} className="min-h-12 w-full rounded bg-cancha px-6 text-lg font-semibold text-white disabled:opacity-60 sm:w-auto">{enviando ? "Enviando…" : "Enviar aporte"}</button>
        <p className="text-sm text-tenue">No pedimos su nombre. Junto al aporte no se guarda su dirección de internet, solo un código que cambia cada día y sirve para frenar envíos masivos.</p>
      </div>
    </form>
  );
}

function Bloque({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: ReactNode }) {
  return <section className="space-y-4"><div><h2 className="font-titulo text-2xl font-semibold">{titulo}</h2>{ayuda && <p className="text-tenue">{ayuda}</p>}</div>{children}</section>;
}

function Varias({ titulo, opciones, elegidas, alternar }: { titulo: string; opciones: Record<string, string>; elegidas: string[]; alternar: (v: string) => void }) {
  return (
    <fieldset><legend className="mb-2 font-medium">{titulo}</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {claves(opciones).map((k) => <label key={k} className={opcion}><input type="checkbox" className="size-5 shrink-0 accent-cancha" checked={elegidas.includes(k)} onChange={() => alternar(k)} />{opciones[k]}</label>)}
      </div>
    </fieldset>
  );
}
