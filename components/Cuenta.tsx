"use client";

import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { BARRERAS, DEPORTES_APORTE, INFRAESTRUCTURA } from "@/lib/aportes";
import { entero } from "@/lib/datos";
import { CONSENTIMIENTO, type Cuenta as Datos, EDADES, type Municipios, type Perfil, SEXOS, sueltos } from "@/lib/perfil";
import { fecha } from "./Bandeja";
import { Aviso, Bloque, Lista, Varias, boton, botonFuerte, campo } from "./Campos";

type Respuesta = { error?: string; clave?: string; disponible?: boolean; cuenta?: Datos | null };
const RUTA = "/api/cuenta";
const QUE_PASO = {
  recibido: "Por revisar", aceptado: "Aceptado: ya cuenta en el análisis", rechazado: "No se usó", duplicado: "Repetido: ese lugar ya lo teníamos",
};

/** Devuelve siempre algo que se puede mostrar: el dato o el motivo por el que no se pudo */
async function pedir(metodo: string, cuerpo?: unknown, ruta = RUTA): Promise<Respuesta> {
  try {
    const r = await fetch(ruta, { method: metodo, headers: cuerpo ? { "Content-Type": "application/json" } : undefined, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    const o = ((await r.json().catch(() => null)) ?? {}) as Respuesta;
    return r.ok ? o : { error: o.error ?? "No se pudo completar. Intente de nuevo." };
  } catch {
    return { error: "No hay conexión. Intente de nuevo." };
  }
}
function bajar(nombre: string, texto: string, tipo: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Cuenta({ municipios }: { municipios: Municipios }) {
  const [r, setR] = useState<Respuesta | null>(null);
  const [clave, setClave] = useState("");
  const marco = useRef<HTMLDivElement>(null);
  const cargar = useCallback(() => pedir("GET").then(setR), []);
  /** Al cambiar de pantalla el foco pasa al contenido nuevo: si no, quien usa lector de pantalla no se entera */
  const cambiar = () => cargar().then(() => { marco.current?.focus({ preventScroll: true }); marco.current?.scrollIntoView({ block: "nearest" }); });
  useEffect(() => { cargar(); }, [cargar]);

  if (clave) return <Guardar clave={clave} seguir={() => { setClave(""); cambiar(); }} />;
  if (!r) return <p>Cargando…</p>;
  if (r.error) return <div className="space-y-4"><Aviso>{r.error}</Aviso><button className={boton} onClick={cargar}>Intentar de nuevo</button></div>;
  if (!r.disponible) return <div className="space-y-4"><Aviso>Las cuentas todavía no están habilitadas. Mientras tanto puede aportar sin cuenta.</Aviso><Link href="/aportar" className={`${botonFuerte} inline-flex items-center`}>Aportar</Link></div>;
  return (
    <div ref={marco} tabIndex={-1} className="outline-none">
      {r.cuenta ? <Dentro datos={r.cuenta} municipios={municipios} recargar={cargar} salir={cambiar} conClave={setClave} /> : <Puerta entrar={cambiar} conClave={setClave} />}
    </div>
  );
}

/** Quien llega sin cuenta abierta: crear una o entrar con la clave */
function Puerta({ entrar, conClave }: { entrar: () => void; conClave: (c: string) => void }) {
  const [error, setError] = useState<{ de: "crear" | "entrar"; texto: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const enviar = async (de: "crear" | "entrar", cuerpo: unknown, ruta: string) => {
    setEnviando(true); setError(null);
    const x = await pedir("POST", cuerpo, ruta);
    setEnviando(false);
    if (x.error) return setError({ de, texto: x.error });
    sueltos.olvidar();
    if (x.clave) conClave(x.clave); else entrar();
  };
  const crear = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const d = new FormData(ev.currentTarget);
    enviar("crear", { mayor: d.get("mayor") === "on", acepta: d.get("acepta") === "on", sitio: d.get("sitio"), sueltos: sueltos.leer() }, RUTA);
  };
  const abrir = (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    enviar("entrar", { clave: new FormData(ev.currentTarget).get("clave"), sueltos: sueltos.leer() }, `${RUTA}/sesion`);
  };
  return (
    <div className="space-y-12">
      <Bloque titulo="Crear una cuenta" ayuda="Al terminar le damos una clave. Con ella entra desde cualquier teléfono.">
        <dl className="divide-y divide-linea rounded border border-linea bg-white">
          {CONSENTIMIENTO.map(([k, v]) => <div key={k} className="gap-4 p-4 sm:grid sm:grid-cols-[9rem_1fr]"><dt className="font-medium">{k}</dt><dd>{v}</dd></div>)}
        </dl>
        <form onSubmit={crear} className="space-y-3">
          <Casilla nombre="mayor">Tengo 18 años o más. <span className="text-tenue">Si tiene menos, puede <Link href="/aportar" className="underline underline-offset-2">aportar sin cuenta</Link>.</span></Casilla>
          <Casilla nombre="acepta">Leí lo de arriba y acepto que guarden esos datos para eso.</Casilla>
          <div hidden aria-hidden="true"><label>No llenar<input name="sitio" tabIndex={-1} autoComplete="off" /></label></div>
          <Aviso>{error?.de === "crear" && error.texto}</Aviso>
          <button disabled={enviando} className={`${botonFuerte} w-full sm:w-auto`}>Crear mi cuenta</button>
        </form>
      </Bloque>
      <Bloque titulo="Ya tengo una clave">
        <form onSubmit={abrir} className="space-y-3">
          <label className="block font-medium">Clave
            <input name="clave" required maxLength={40} autoComplete="current-password" autoCapitalize="characters" spellCheck={false} placeholder="ABCD-EFGH-JKMN-PQRS-TVWX" className={`${campo} font-mono placeholder:text-tenue/60`} />
          </label>
          <Aviso>{error?.de === "entrar" && error.texto}</Aviso>
          <button disabled={enviando} className={`${boton} w-full sm:w-auto`}>Entrar</button>
        </form>
      </Bloque>
    </div>
  );
}

const Casilla = ({ nombre, children }: { nombre: string; children: ReactNode }) => (
  <label className="flex cursor-pointer items-start gap-3 rounded border border-linea bg-white p-4"><input type="checkbox" name={nombre} required className="mt-1 size-5 shrink-0 accent-cancha" /><span>{children}</span></label>
);

/** La clave se muestra una sola vez: aquí no queda guardada de forma que se pueda volver a leer */
function Guardar({ clave, seguir }: { clave: string; seguir: () => void }) {
  const [copiada, setCopiada] = useState("");
  const cima = useRef<HTMLHeadingElement>(null);
  useEffect(() => { cima.current?.focus(); }, []);
  const copiar = () => (navigator.clipboard?.writeText(clave) ?? Promise.reject()).then(() => setCopiada("Copiada."), () => setCopiada("No se pudo copiar. Selecciónela o descárguela."));
  return (
    <div className="space-y-5 rounded border border-cancha bg-white p-5 sm:p-6">
      <h2 ref={cima} tabIndex={-1} className="font-titulo text-3xl font-bold outline-none">Guarde su clave</h2>
      <p>Es la única forma de entrar desde otro aparato, y solo se muestra ahora. Si la pierde no la podemos recuperar, porque no sabemos de quién es cada cuenta.</p>
      <p data-clave className="select-all rounded bg-cancha-claro px-3 py-4 text-center font-mono text-xl font-semibold leading-relaxed sm:text-2xl">{clave}</p>
      <div className="flex flex-wrap gap-2">
        <button className={boton} onClick={copiar}>Copiar</button>
        <button className={boton} onClick={() => bajar("clave-onid.txt", `Clave de ONID: ${clave}\nPara entrar: ${location.origin}/cuenta\nQuien tenga esta clave puede abrir su cuenta. No la comparta.\n`, "text/plain;charset=utf-8")}>Descargar</button>
      </div>
      <p role="status" className="text-sm text-tenue">{copiada}</p>
      <button className={botonFuerte} onClick={seguir}>Ya la guardé</button>
    </div>
  );
}

function Dentro({ datos, municipios, recargar, salir, conClave }: { datos: Datos; municipios: Municipios; recargar: () => void; salir: () => void; conClave: (c: string) => void }) {
  const [error, setError] = useState("");
  const [borrada, setBorrada] = useState(false);
  const hacer = async (metodo: string, cuerpo: unknown, bien: (x: Respuesta) => void, ruta = RUTA) => {
    const x = await pedir(metodo, cuerpo, ruta);
    setError(x.error ?? "");
    if (!x.error) bien(x);
  };
  const { aportes } = datos;
  const cuantos = (["aceptado", "recibido", "duplicado", "rechazado"] as const).map((e) => [aportes.filter((a) => a.estado === e).length, { aceptado: "con el visto bueno", recibido: "por revisar", duplicado: "repetidos", rechazado: "sin usar" }[e]] as const).filter(([n]) => n);

  if (borrada) return <div className="space-y-4 rounded border border-linea bg-white p-6"><h2 className="font-titulo text-3xl font-bold">Su cuenta ya no existe</h2><p>Borramos su perfil y la clave dejó de servir. Los aportes que había enviado siguen en la lista, sin relación con usted.</p><Link href="/" className={`${botonFuerte} inline-flex items-center`}>Ver el mapa</Link></div>;
  return (
    <div className="space-y-12">
      <Aviso>{error}</Aviso>
      <Bloque titulo="Mis aportes" ayuda={aportes.length > 1 ? `${aportes.length} aportes: ${cuantos.map(([n, t]) => `${n} ${t}`).join(", ")}.` : undefined}>
        {!aportes.length && <p>Todavía no ha enviado ninguno con esta cuenta. Los que envíe mientras esté abierta van a salir aquí.</p>}
        <ul className="space-y-3">
          {aportes.map((a) => (
            <li key={a.id} className="space-y-2 rounded border border-linea bg-white p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3"><h3 className="font-titulo text-xl font-semibold [overflow-wrap:anywhere]">{a.nombre_lugar ?? INFRAESTRUCTURA[a.infraestructura]}</h3><span className="text-sm text-tenue">{fecha(a.created_at)}</span></div>
              <p className="text-sm">{a.deportes.map((x) => DEPORTES_APORTE[x]).join(", ")} · {a.personas_dia === 0 ? "nadie la usa" : `${entero(a.personas_dia)} al día, ${a.dias_semana} ${a.dias_semana === 1 ? "día" : "días"} a la semana`}</p>
              <p className={`font-medium ${a.estado === "aceptado" ? "text-cancha" : ""}`}>{QUE_PASO[a.estado]}</p>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <a className="inline-flex min-h-11 items-center text-cancha underline underline-offset-2" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${a.lat}&mlon=${a.lng}#map=18/${a.lat}/${a.lng}`}>Ver el punto</a>
                {a.estado === "recibido" && <Confirmar texto="Retirar" pregunta="¿Lo retira? No se puede deshacer." si="Sí, retirarlo" alConfirmar={() => hacer("DELETE", { aporte: a.id }, recargar)} />}
              </div>
            </li>
          ))}
        </ul>
        <Link href="/aportar" className={`${botonFuerte} inline-flex items-center`}>Contar de {aportes.length ? "otro" : "un"} lugar</Link>
      </Bloque>

      <FormularioPerfil inicial={datos.perfil} municipios={municipios} />

      <Bloque titulo="Su cuenta">
        <div className="flex flex-wrap gap-2">
          <button className={boton} onClick={() => hacer("DELETE", {}, salir, `${RUTA}/sesion`)}>Cerrar en este aparato</button>
          <button className={boton} onClick={() => bajar("mis-datos-onid.json", JSON.stringify(datos, null, 2), "application/json")}>Descargar mis datos</button>
        </div>
        <Confirmar texto="Cambiar la clave" pregunta="Se cierra en todos los aparatos y la clave de ahora deja de servir." si="Darme otra clave" alConfirmar={() => hacer("PATCH", {}, (x) => conClave(x.clave ?? ""))} />
        <Confirmar texto="Borrar la cuenta" pregunta="Se borra su perfil y no se puede deshacer. Sus aportes se quedan, sin relación con usted; si quiere quitar alguno que está por revisar, retírelo antes." si="Sí, borrarla" alConfirmar={() => hacer("DELETE", { cuenta: true }, () => setBorrada(true))} />
      </Bloque>
    </div>
  );
}

function Confirmar({ texto, pregunta, si, alConfirmar }: { texto: string; pregunta: string; si: string; alConfirmar: () => Promise<void> }) {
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

function FormularioPerfil({ inicial, municipios }: { inicial: Perfil; municipios: Municipios }) {
  const [p, setP] = useState(inicial);
  const [estado, setEstado] = useState<{ error?: string; listo?: boolean; enviando?: boolean }>({});
  const poner = (c: { [K in keyof Perfil]?: string | number | string[] | null }) => { setP({ ...p, ...c } as Perfil); setEstado({}); };
  const alternar = (c: "deportes" | "quisiera" | "barreras", v: string, maximo: number) => {
    const ya: string[] = p[c] ?? [], nueva = ya.includes(v) ? ya.filter((x) => x !== v) : ya.length < maximo ? [...ya, v] : ya;
    poner({ [c]: nueva.length ? nueva : null });
  };
  const guardar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setEstado({ enviando: true });
    const x = await pedir("PUT", p);
    setEstado(x.error ? { error: x.error } : { listo: true });
  };
  return (
    <form onSubmit={guardar}>
      <Bloque titulo="Mi perfil deportivo" ayuda="Conteste lo que quiera. Sirve para saber qué deportes hacen falta, no solo dónde hay canchas.">
        <Varias titulo="¿Qué deportes practica? (hasta 6)" opciones={DEPORTES_APORTE} elegidas={p.deportes ?? []} alternar={(v) => alternar("deportes", v, 6)} />
        <Varias titulo="¿Cuáles quisiera practicar y hoy no puede? (hasta 6)" opciones={DEPORTES_APORTE} elegidas={p.quisiera ?? []} alternar={(v) => alternar("quisiera", v, 6)} />
        <Varias titulo="¿Qué se lo impide?" opciones={BARRERAS} elegidas={p.barreras ?? []} alternar={(v) => alternar("barreras", v, 8)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-medium">Días a la semana que practica
            <select className={campo} value={p.dias_semana ?? ""} onChange={(e) => poner({ dias_semana: e.target.value === "" ? null : Number(e.target.value) })}><option value="">Prefiero no decir</option>{[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n === 0 ? "Ninguno" : n}</option>)}</select>
          </label>
          <label className="block font-medium">Municipio donde vive
            <select className={campo} value={p.municipio ?? ""} onChange={(e) => poner({ municipio: e.target.value || null })}>
              <option value="">Prefiero no decir</option>{municipios.map((d) => <optgroup key={d.departamento} label={d.departamento}>{d.municipios.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</optgroup>)}
            </select>
          </label>
          <Lista titulo="Edad" vacio="Prefiero no decir" opciones={EDADES} valor={p.edad ?? ""} poner={(v) => poner({ edad: v || null })} />
          <Lista titulo="Sexo" vacio="Prefiero no decir" opciones={SEXOS} valor={p.sexo ?? ""} poner={(v) => poner({ sexo: v || null })} />
        </div>
        <Aviso>{estado.error}</Aviso>
        <div className="flex flex-wrap items-center gap-3"><button disabled={estado.enviando} className={botonFuerte}>Guardar perfil</button><p role="status">{estado.listo && "Guardado."}</p></div>
      </Bloque>
    </form>
  );
}
