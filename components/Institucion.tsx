"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { irA } from "@/lib/ir";
import { type Acceso, COBERTURA, dia } from "@/lib/solicitudes";
import { Aviso, Bloque, Confirmar, boton, botonFuerte } from "./Campos";
import { Guardar, pedirA } from "./Clave";

type Respuesta = { error?: string; disponible?: boolean; institucion?: Acceso | null; invitacion?: Acceso; clave?: string };
const RUTA = "/api/institucion";
const enlaceDe = (hash: string) => /^#enlace=([\w-]+)$/.exec(hash)?.[1] ?? "";
const enlazado = "font-medium text-cancha underline underline-offset-2";

const Datos = ({ de }: { de: Acceso }) => (
  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
    <dt className="text-tenue">Territorio</dt><dd>{COBERTURA[de.territorio] ?? de.territorio}</dd>
    <dt className="text-tenue">Acceso hasta</dt><dd>{dia(de.vence)}</dd>
  </dl>
);

/** Quien llega con un enlace lo activa aquí y recibe su clave; quien ya entró, ve y maneja su cuenta */
export default function CuentaInstitucion() {
  const [r, setR] = useState<Respuesta | null>(null);
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const marco = useRef<HTMLDivElement>(null);
  const cargar = useCallback(() => {
    const enlace = enlaceDe(location.hash);
    return (enlace ? pedirA<Respuesta>(RUTA, "POST", { enlace }) : pedirA<Respuesta>(RUTA, "GET")).then(setR);
  }, []);
  // El enlace puede pegarse en una pestaña que ya tiene la página abierta: eso no la recarga
  useEffect(() => { cargar(); addEventListener("hashchange", cargar); return () => removeEventListener("hashchange", cargar); }, [cargar]);

  const abrir = async () => {
    setEnviando(true); setError("");
    const x = await pedirA<Respuesta>(RUTA, "POST", { enlace: enlaceDe(location.hash), abrir: true });
    setEnviando(false);
    if (!x.clave) return setError(x.error ?? "");
    history.replaceState(null, "", location.pathname); // ya se usó: que no quede en la barra
    setClave(x.clave);
  };
  const cambiar = async () => {
    const x = await pedirA<Respuesta>(RUTA, "PATCH", {});
    setError(x.error ?? "");
    if (x.clave) setClave(x.clave);
  };
  const salir = async () => {
    const x = await pedirA<Respuesta>("/api/sesion", "DELETE");
    if (x.error) setError(x.error); else irA("/acceso");
  };

  if (clave) return <Guardar clave={clave} ruta="/acceso" nota="Compártala solo con quien deba entrar. Si la pierde, pídanos otro enlace." seguir={() => { setClave(""); cargar().then(() => marco.current?.focus()); }} />;
  if (!r) return <p>Cargando…</p>;
  if (r.invitacion) {
    return (
      <div className="space-y-5 rounded border border-linea bg-white p-5 sm:p-6">
        <h2 className="font-titulo text-3xl font-bold [overflow-wrap:anywhere]">{r.invitacion.nombre}</h2>
        <Datos de={r.invitacion} />
        <p>Al activarla le damos una clave. El enlace sirve una sola vez, así que hágalo cuando pueda guardarla.</p>
        <Aviso>{error}</Aviso>
        <button disabled={enviando} className={botonFuerte} onClick={abrir}>{enviando ? "Activando…" : "Activar la cuenta"}</button>
      </div>
    );
  }
  const i = r.institucion;
  if (!i) {
    return (
      <div className="space-y-5">
        <Aviso>{r.error ?? (r.disponible ? "" : "Las cuentas de instituciones todavía no están habilitadas.")}</Aviso>
        <p>Si ya tiene su clave, <Link href="/acceso" className={enlazado}>entre aquí</Link>. Si su institución todavía no tiene cuenta, <Link href="/solicitar" className={enlazado}>solicite acceso</Link>.</p>
      </div>
    );
  }
  return (
    <div ref={marco} tabIndex={-1} className="space-y-10 outline-none">
      <div className="space-y-4 rounded border border-linea bg-white p-5 sm:p-6">
        <h2 className="font-titulo text-3xl font-bold [overflow-wrap:anywhere]">{i.nombre}</h2>
        <Datos de={i} />
        {i.estado === "activa" ? <Link href="/analisis" className={`${botonFuerte} inline-flex items-center`}>Ver el análisis de su territorio</Link>
          : <Aviso>{i.estado === "vencida" ? "Su acceso ya venció. Escriba al equipo para renovarlo." : "Su acceso está suspendido. Escriba al equipo para saber por qué."}</Aviso>}
      </div>
      <Bloque titulo="Su clave">
        <Aviso>{error}</Aviso>
        {i.estado === "activa" && <Confirmar texto="Cambiar la clave" pregunta="Se cierra en todos los aparatos y la clave de ahora deja de servir. Tendrá que compartir la nueva con quien deba entrar." si="Darme otra clave" alConfirmar={cambiar} />}
        <button className={boton} onClick={salir}>Cerrar en este aparato</button>
      </Bloque>
    </div>
  );
}
