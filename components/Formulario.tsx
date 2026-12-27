"use client";

import { Crosshair } from "lucide-react";
import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ACCESO, BARRERAS, CONOCE, DENTRO_DE, DEPORTES_APORTE, ESTADOS, HORARIOS, INFRAESTRUCTURA, LUZ, MEDIDA_COMO, MUJERES, SUPERFICIES_APORTE, claves } from "@/lib/aportes";
import { DEPORTES, type Entidad, cargarEspacios, entero, metros, tipo, titulo } from "@/lib/datos";
import type { Punto } from "@/lib/mapa";
import { type Lectura, PASO_M, VECINO_M, afinarGps, enElPais, masCercano, reglamentarias } from "@/lib/medidas";

const MapaPunto = dynamic(() => import("./MapaPunto"), { ssr: false });

const VACIO = {
  nombre_lugar: "", deportes: [] as string[], infraestructura: "", personas_dia: "", dias_semana: "", mujeres: "", horarios: [] as string[],
  estado_percibido: "", acceso: "", barreras: [] as string[], comentario: "", sitio: "",
  conoce: "", dentro_de: "", cantidad: "", superficie: "", techada: "", luz: "", largo: "", ancho: "", medida_como: "pasos",
};
const FUERA_DEL_PAIS = "Ese punto está fuera de El Salvador. Marque el lugar en el mapa.";
const nombrar = (e: Entidad) => `${titulo(e.properties)} (${tipo(e.properties).toLowerCase()}${e.properties.deportes.length ? `, ${e.properties.deportes.map((x) => DEPORTES[x].toLowerCase()).join(", ")}` : ""})`;
const campo = "mt-1 h-12 w-full rounded border border-linea bg-white px-3 font-normal";
const opcion = "flex min-h-11 cursor-pointer items-center gap-2 rounded border border-linea bg-white px-2.5 py-2 leading-tight has-[:checked]:border-cancha has-[:checked]:bg-cancha-claro";

export default function Formulario() {
  const [espacios, setEspacios] = useState<Entidad[]>([]);
  const [punto, setPunto] = useState<Punto | null>(null);
  const [origen, setOrigen] = useState<"gps" | "mapa" | "espacio">("mapa");
  const [precision, setPrecision] = useState<number | null>(null);
  const [espacio, setEspacio] = useState<Entidad | null>(null);
  /** Dónde estaba el teléfono, aunque después se corrija el punto a mano */
  const [gps, setGps] = useState<Lectura | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [esOtra, setEsOtra] = useState("");
  const [completo, setCompleto] = useState(true);
  const parar = useRef<(() => void) | null>(null);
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
  useEffect(() => () => parar.current?.(), []);

  const poner = (c: Partial<typeof VACIO>) => { setD({ ...d, ...c }); setError(""); };
  const alternar = (c: "deportes" | "horarios" | "barreras", v: string) => poner({ [c]: d[c].includes(v) ? d[c].filter((x) => x !== v) : [...d[c], v] });

  const elegir = (p: Punto, e: Entidad | null) => {
    if (!enElPais(p)) return setAviso(FUERA_DEL_PAIS);
    parar.current?.();
    setPunto(p); setEspacio(e); setOrigen(e ? "espacio" : "mapa"); setPrecision(null); setAviso(""); setError("");
  };
  const cerca = punto && !espacio ? masCercano(punto, espacios) : null;
  const vecino = cerca && cerca.metros <= VECINO_M && esOtra !== cerca.espacio.properties.id ? cerca : null;
  const delGps = gps && punto && origen !== "gps" ? Math.round(metros(gps.lat, gps.lng, punto.lat, punto.lng)) : null;
  const ubicarme = () => {
    if (!navigator.geolocation) return setAviso("Este navegador no da la ubicación. Toque el lugar en el mapa.");
    parar.current?.();
    setBuscando(true); setAviso("Buscando la señal. Quédese quieto, de preferencia sin techo encima…");
    parar.current = afinarGps((l) => {
      if (!enElPais(l)) return;
      setPunto({ lat: l.lat, lng: l.lng }); setEspacio(null); setOrigen("gps"); setPrecision(Math.round(l.precision)); setGps(l); setError("");
      setAviso(`Precisión de ±${entero(l.precision)} m. Esperando una señal mejor…`);
    }, (l) => {
      parar.current = null; setBuscando(false);
      if (!l) return setAviso("No se pudo obtener la ubicación. Toque el lugar en el mapa.");
      if (!enElPais(l)) return setAviso("Su ubicación está fuera de El Salvador. Toque el lugar en el mapa.");
      setAviso(`Precisión de ±${entero(l.precision)} m. ${l.precision > 15 ? "No alcanza para distinguir una cancha de la de al lado: arrastre la marca hasta el lugar exacto." : "Si no cayó en el centro de la cancha, arrastre la marca."}`);
    });
  };

  const nadie = d.personas_dia !== "" && Number(d.personas_dia) === 0;
  const porSemana = Number(d.personas_dia) * Number(d.dias_semana);
  const enMetros = (v: string) => Math.round(Number(v.replace(",", ".")) * (d.medida_como === "pasos" ? PASO_M : 1) * 10) / 10;
  const lados = [enMetros(d.largo), enMetros(d.ancho)].sort((x, y) => y - x), medida = !!d.largo && !!d.ancho;
  const calza = medida ? reglamentarias(lados[0], lados[1], d.deportes) : [];
  const falta = !punto ? "Marque el lugar en el mapa." : !d.infraestructura ? "Elija qué instalación hay." : !d.deportes.length ? "Elija al menos un deporte."
    : !!d.largo !== !!d.ancho ? "Falta uno de los lados de la cancha. Escriba los dos o ninguno." : medida && !(lados[1] >= 1 && lados[0] <= 500) ? "Revise las medidas de la cancha: tienen que estar entre 1 y 500 metros."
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
          espacio_mapa: espacio?.properties.id ?? null, lat: Number(punto!.lat.toFixed(6)), lng: Number(punto!.lng.toFixed(6)), punto_origen: origen, precision_gps_m: precision ?? (delGps === null ? null : Math.round(gps!.precision)), gps_a_m: delGps,
          nombre_lugar: o(d.nombre_lugar.trim()), deportes: d.deportes, infraestructura: d.infraestructura, personas_dia: Number(d.personas_dia), dias_semana: nadie ? 0 : Number(d.dias_semana),
          mujeres: nadie ? null : o(d.mujeres), horarios: nadie ? null : lista(d.horarios), estado_percibido: d.estado_percibido ? Number(d.estado_percibido) : null,
          acceso: o(d.acceso), barreras: lista(d.barreras), comentario: o(d.comentario.trim()), sitio: d.sitio,
          conoce: o(d.conoce), dentro_de: o(d.dentro_de), cantidad: d.cantidad ? Number(d.cantidad) : null, superficie: o(d.superficie), techada: d.techada ? d.techada === "si" : null, luz: o(d.luz),
          largo_m: medida ? lados[0] : null, ancho_m: medida ? lados[1] : null, medida_como: medida ? d.medida_como : null,
        }),
      });
      if (r.ok) { setCompleto(((await r.json().catch(() => null)) as { completo?: boolean } | null)?.completo !== false); setListo(true); }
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
        {!completo && <p className="rounded bg-aviso-fondo px-4 py-3 text-aviso">Guardamos el lugar, los deportes y cuánta gente va. Las medidas y los detalles de la instalación todavía no se pueden guardar.</p>}
        <button className="min-h-12 rounded bg-cancha px-5 font-semibold text-white" onClick={() => { setD(VACIO); setPunto(null); setEspacio(null); setGps(null); setPrecision(null); setEsOtra(""); setAviso(""); setListo(false); window.scrollTo(0, 0); }}>
          Contar de otro lugar
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-10">
      <Bloque titulo="¿Dónde es?" ayuda="Acérquese y toque la cancha. Si no aparece, mueva el mapa hasta que la mira quede en el centro del lugar.">
        <div className="relative isolate h-96 overflow-hidden rounded border border-linea"><MapaPunto espacios={espacios} punto={punto} precision={origen === "gps" ? precision : null} fijo={!!espacio || buscando} alElegir={elegir} alMover={(p) => elegir(p, null)} /></div>
        <button type="button" onClick={buscando ? () => parar.current?.() : ubicarme} className="inline-flex min-h-11 items-center gap-2 rounded border border-linea bg-white px-4 font-medium hover:border-cancha">
          <Crosshair size={18} aria-hidden className={buscando ? "animate-pulse" : ""} /> {buscando ? "Usar la señal que ya hay" : "Estoy ahí ahora"}
        </button>
        <p role="status" className="text-sm">
          {aviso || (espacio ? `Eligió: ${nombrar(espacio)}` : punto ? "Lugar marcado. Si no quedó bien, arrastre la marca." : "Todavía no ha marcado el lugar.")}
        </p>
        {delGps !== null && delGps > Math.max(100, gps!.precision * 2) && <p className="rounded bg-aviso-fondo px-4 py-3 text-aviso">El punto quedó a {entero(delGps)} m de donde está su teléfono. Si está en el lugar, revise la marca.</p>}
        {vecino && !buscando && (
          <div className="space-y-3 rounded border border-cancha bg-cancha-claro p-4">
            <p>A {entero(vecino.metros)} m hay un espacio que ya está en el mapa: <strong>{nombrar(vecino.espacio)}</strong>. ¿Es el mismo?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="min-h-11 rounded bg-cancha px-4 font-medium text-white" onClick={() => { const e = vecino.espacio.properties; elegir({ lat: e.lat, lng: e.lng }, vecino.espacio); }}>Sí, es ese</button>
              <button type="button" className="min-h-11 rounded border border-linea bg-white px-4 font-medium" onClick={() => setEsOtra(vecino.espacio.properties.id)}>No, es otro</button>
            </div>
          </div>
        )}
        <label className="block font-medium">¿Cómo le dicen? <span className="font-normal text-tenue">(opcional)</span>
          <input className={campo} maxLength={120} value={d.nombre_lugar} onChange={(e) => poner({ nombre_lugar: e.target.value })} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Lista titulo="¿Dentro de qué está?" vacio="No sé" opciones={DENTRO_DE} valor={d.dentro_de} poner={(v) => poner({ dentro_de: v })} />
          <Lista titulo="¿Cómo conoce el lugar?" vacio="Prefiero no decir" opciones={CONOCE} valor={d.conoce} poner={(v) => poner({ conoce: v })} />
        </div>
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

      <Bloque titulo="¿Cómo es y cuánto mide?" ayuda="Todo esto es opcional, y es lo que más falta en el mapa.">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-medium">¿Cuántas canchas iguales hay?
            <input className={campo} type="number" inputMode="numeric" min={1} max={50} step={1} value={d.cantidad} onChange={(e) => poner({ cantidad: e.target.value.replace(/\D/g, "").slice(0, 2).replace(/^0+/, "") })} />
          </label>
          <Lista titulo="Piso" vacio="No sé" opciones={SUPERFICIES_APORTE} valor={d.superficie} poner={(v) => poner({ superficie: v })} />
          <Lista titulo="¿Tiene techo?" vacio="No sé" opciones={{ si: "Sí", no: "No" }} valor={d.techada} poner={(v) => poner({ techada: v })} />
          <Lista titulo="¿Tiene luz de noche?" vacio="No sé" opciones={LUZ} valor={d.luz} poner={(v) => poner({ luz: v })} />
        </div>
        <fieldset className="space-y-3">
          <legend className="font-medium">Medida de una cancha <span className="font-normal text-tenue">(sin las gradas)</span></legend>
          <div className="grid grid-cols-3 gap-1 rounded border border-linea bg-white p-1" role="radiogroup" aria-label="Cómo midió">
            {claves(MEDIDA_COMO).map((k) => <label key={k} className="flex min-h-11 cursor-pointer items-center justify-center rounded px-2 text-center text-sm font-medium leading-tight has-[:checked]:bg-cancha has-[:checked]:text-white has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-[#257de0]"><input type="radio" name="medida_como" className="sr-only" checked={d.medida_como === k} onChange={() => poner({ medida_como: k })} />{MEDIDA_COMO[k]}</label>)}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {(["largo", "ancho"] as const).map((k) => (
              <label key={k} className="block font-medium">{k === "largo" ? "Largo" : "Ancho"}, en {d.medida_como === "pasos" ? "pasos" : "metros"}
                <input className={campo} inputMode="decimal" value={d[k]} onChange={(e) => poner({ [k]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 5) })} />
              </label>
            ))}
          </div>
          <p role="status" className="text-sm text-tenue">
            {medida && lados[1] > 0 ? `Son unos ${lados[0].toLocaleString("es-SV")} × ${lados[1].toLocaleString("es-SV")} m, ${entero(lados[0] * lados[1])} m².${calza.length ? ` Es la medida de una cancha de ${calza.join(" o ")}.` : ""}`
              : d.medida_como === "pasos" ? `Camine por la orilla dando pasos largos. Cada paso se toma como ${PASO_M} m.` : "Mida las líneas de la cancha, no el terreno."}
          </p>
        </fieldset>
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

function Lista({ titulo, vacio, opciones, valor, poner }: { titulo: string; vacio: string; opciones: Record<string, string>; valor: string; poner: (v: string) => void }) {
  return <label className="block font-medium">{titulo}<select className={campo} value={valor} onChange={(e) => poner(e.target.value)}><option value="">{vacio}</option>{claves(opciones).map((k) => <option key={k} value={k}>{opciones[k]}</option>)}</select></label>;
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
