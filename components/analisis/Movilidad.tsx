import { useState } from "react";
import type { Encima, Tema } from "@/lib/capas";
import { entero } from "@/lib/datos";
import type { Movilidad, Padron, RutaBus } from "@/lib/traslado";
import { duracion } from "@/lib/traslado";
import { Cifra, boton } from "./comunes";

const signo = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)} %`;
/** Con decimales solo cuando al redondear parecería que no cambia nada */
const deA = (libre: number, pico: number) => (Math.round(libre) === Math.round(pico) ? `${libre.toFixed(1)} → ${pico.toFixed(1)} min` : `${Math.round(libre)} → ${duracion(pico)}`);
const cambio = (x: { antes: number; ahora: number }) => 100 * (x.ahora / x.antes - 1);

/** Hora pico y ejes de bus. Solo el área metropolitana: es lo que cubren los mapas oficiales. */
export function Trafico({ a, tema, encima, alTema, alEncima }: { a: NonNullable<Movilidad["amss"]>; tema: Tema; encima: ReadonlySet<Encima>; alTema: (t: Tema) => void; alEncima: (e: Encima) => void }) {
  const t = a.total, viajes = a.trabajo.reduce((s, f) => s + f.personas, 0);
  const medio = (k: "libre" | "pico") => a.trabajo.reduce((s, f) => s + f[k] * f.personas, 0) / viajes;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">Tráfico y buses, solo en el área metropolitana</h2>
      <p>Es la única zona del país con mapa oficial de tráfico y de rutas entre los documentos públicos que encontramos. En el resto, los minutos son sin tráfico.</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {viajes > 0 && <Cifra valor={deA(medio("libre"), medio("pico"))} texto="viaje al trabajo en carro, sin tráfico y en hora pico" />}
        {t.sede && <Cifra valor={deA(t.sede.libre.media, t.sede.pico.media)} texto="en carro a una sede municipal o mayor, sin tráfico y en hora pico" />}
        <Cifra valor={`${t.espacios_cerca_eje.cualquiera} de ${t.espacios}`} texto="espacios deportivos, al menos, a 500 m o menos de un eje con buses" />
        <Cifra valor={`${t.pct_cerca_eje.cualquiera.toFixed(0)} %`} texto="de la gente, al menos, vive a 500 m o menos de un eje con buses" />
      </dl>
      <div className="flex flex-wrap gap-2">
        <button className={boton} aria-pressed={tema === "demora"} onClick={() => alTema(tema === "demora" ? "pie" : "demora")}>{tema === "demora" ? "Quitar la demora" : "Ver la demora"}</button>
        <button className={boton} aria-pressed={encima.has("ejes")} onClick={() => alEncima("ejes")}>{encima.has("ejes") ? "Quitar los ejes de bus" : "Ver los ejes de bus"}</button>
      </div>

      {viajes > 0 && (
        <table className="w-full">
          <caption className="pb-1 text-left font-semibold">Viajes al trabajo dentro de esta zona, en carro</caption>
          <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Trayecto</th><th scope="col" className="pl-2 font-normal">Personas</th><th scope="col" className="pl-2 font-normal">Sin tráfico</th><th scope="col" className="pl-2 font-normal">Hora pico</th></tr></thead>
          <tbody>{a.trabajo.slice(0, 6).map((f) => (
            <tr key={`${f.origen}-${f.destino}`} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{f.origen} → {f.destino}</th><td className="pl-2">{entero(f.personas)}</td><td className="pl-2">{duracion(f.libre)}</td><td className="pl-2 font-semibold">{duracion(f.pico)}</td></tr>))}</tbody>
        </table>
      )}

      <table className="w-full">
        <caption className="pb-1 text-left font-semibold">Por municipio, solo sus distritos metropolitanos</caption>
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Municipio</th><th scope="col" className="pl-2 font-normal">Demora a sede municipal o mayor</th><th scope="col" className="pl-2 font-normal">Espacios junto a un eje con buses</th></tr></thead>
        <tbody>{Object.values(a.municipios).map((m) => (
          <tr key={m.nombre} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{m.nombre}</th><td className="pl-2">{m.sede ? <>{m.sede.demora.media.toFixed(1)} min<span className="block text-xs text-tenue">{m.pct_con_dato.toFixed(0)} % de su gente</span></> : "Sin dato"}</td><td className="pl-2">{m.espacios_cerca_eje.cualquiera} de {m.espacios}</td></tr>))}</tbody>
      </table>
      <p className="text-xs text-tenue">
        El mapa oficial marca las calles que van a 20 km/h en hora pico, pero no llega a toda el área metropolitana: la demora cubre al {t.pct_con_dato.toFixed(0)} % de su gente. Viajes al trabajo sin dato: {a.trabajo_sin_dato.join(", ")}.
        En las demás calles se deja la velocidad sin tráfico, así que la demora real es probablemente mayor. Los ejes son solo las calles principales. Fuente: OPAMSS con datos del Ministerio de Obras Públicas, sin fecha; Censo 2024.
      </p>
    </section>
  );
}

const DOCUMENTOS = "https://transparencia.gob.sv/descarga_archivo.php?id=";
const buscable = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
/** AB029C2E es la ruta 29. Las letras son variantes del VMT: se deja el código tal cual */
const numeroRuta = (codigo: string) => Number(/\d{3}/.exec(codigo)?.[0] ?? NaN);

/** Unidades de 2019, frecuencia de 2026 y un buscador por número de ruta o lugar. */
export function Rutas({ r }: { r: NonNullable<Movilidad["amss"]>["rutas"] }) {
  const [texto, setTexto] = useState("");
  const pedido = buscable(texto.trim());
  // Un número busca la ruta con ese número; lo demás, por dónde pasa o el código
  const coincide = ([codigo, recorrido]: RutaBus) => (/^\d+$/.test(pedido) ? numeroRuta(codigo) === Number(pedido) : buscable(`${codigo} ${recorrido ?? ""}`).includes(pedido));
  const halladas = pedido ? r.lista.filter(coincide) : [];
  const [antes, ahora] = r.unidades;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">Rutas de bus, solo del área metropolitana</h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        <Cifra valor={`${entero(antes)} → ${entero(ahora)}`} texto={`unidades en circulación, 2019 y 2026 (${signo(cambio({ antes, ahora }))})`} />
        <Cifra valor={`cada ${r.cada_min} min o menos`} texto="pasa la mitad de las rutas urbanas, 2026" />
      </dl>
      <label className="block">
        <span className="font-semibold">Buscar una ruta</span>
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="44, Soyapango, Metrocentro…" className="mt-1 w-full rounded border border-linea bg-white px-3 py-2" />
      </label>
      <div aria-live="polite">
        {pedido && <p className="text-tenue">{halladas.length === 0 ? "Ninguna ruta coincide." : `${halladas.length} ${halladas.length === 1 ? "ruta" : "rutas"}${halladas.length > 12 ? "; se muestran 12" : ""}`}</p>}
        {halladas.length > 0 && (
          <ul className="divide-y divide-linea">{halladas.slice(0, 12).map(([codigo, recorrido, unidades, minutos]) => (
            <li key={codigo} className="py-2">
              <p className="flex justify-between gap-3"><span className="font-semibold">{Number.isNaN(numeroRuta(codigo)) ? codigo : `Ruta ${numeroRuta(codigo)}`} · {codigo.startsWith("MB") ? "microbús" : "bus"}</span><span className="tabular-nums">{minutos == null ? "Frecuencia sin dato" : `cada ${minutos} min`}</span></p>
              <p className="text-xs">{recorrido ?? "Recorrido sin dato"}</p>
              <p className="text-xs text-tenue">{unidades == null ? "No estaba en el listado de 2019" : `${unidades} ${unidades === 1 ? "unidad" : "unidades"} en 2019`} · código {codigo}</p>
            </li>))}</ul>
        )}
      </div>
      <p className="text-xs text-tenue">
        La frecuencia es la del registro del VMT, no una medición en la calle. {r.fuera_de_lista} de las {r.lista.filter((x) => x[2] != null).length} rutas de 2019 no salen en la lista de 2026, pero eso no prueba que se cerraran: la de 2026 solo trae
        las principales rutas urbanas. Los dos totales pueden no cubrir exactamente la misma zona. Fuente: respuestas del VMT de{" "}
        <a className="underline underline-offset-2" href={`${DOCUMENTOS}MzU2NDA5&inst=356409`} target="_blank" rel="noreferrer">septiembre de 2019</a> y{" "}
        <a className="underline underline-offset-2" href={`${DOCUMENTOS}NjU3MzM2&inst=657336`} target="_blank" rel="noreferrer">marzo de 2026</a>.
      </p>
    </section>
  );
}

/** Autobuses y microbuses por departamento: dónde están inscritos y, aparte, dónde tienen permiso de línea. */
export function Buses({ padron, depto }: { padron: Record<string, Padron>; depto: string }) {
  const filas = Object.entries(padron).sort((a, b) => cambio(a[1]) - cambio(b[1]));
  const total = filas.reduce((s, [, x]) => ({ antes: s.antes + x.antes, ahora: s.ahora + x.ahora }), { antes: 0, ahora: 0 });
  const bajaron = filas.filter(([, x]) => x.ahora < x.antes).length;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">{depto ? "Buses inscritos, 2015 y 2026" : "Dónde hay menos buses inscritos que en 2015"}</h2>
      <p>{depto ? `${depto} tenía` : "El país tenía"} {entero(total.antes)} autobuses y microbuses inscritos en octubre de 2015 y {entero(total.ahora)} en abril de 2026: <strong>{signo(cambio(total))}</strong>.{!depto && ` Bajaron en ${bajaron} de ${filas.length} departamentos.`}</p>
      <table className="w-full">
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Departamento</th><th scope="col" className="pl-2 font-normal">2015</th><th scope="col" className="pl-2 font-normal">2026</th><th scope="col" className="pl-2 font-normal">Cambio</th><th scope="col" className="pl-2 font-normal">Permisos 2026</th><th scope="col" className="pl-2 font-normal">Permisos por 10 mil hab.</th></tr></thead>
        <tbody>{filas.map(([n, x]) => (
          <tr key={n} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{n}</th><td className="pl-2">{entero(x.antes)}</td><td className="pl-2">{entero(x.ahora)}</td><td className="whitespace-nowrap pl-2 font-semibold">{signo(cambio(x))}</td><td className="pl-2">{entero(x.permisos)}</td><td className="pl-2">{x.por_10000.toFixed(1)}</td></tr>))}</tbody>
      </table>
      <p className="text-xs text-tenue">
        Las tres primeras columnas cuentan dónde está inscrito el vehículo, no dónde trabaja. Los permisos de línea vigentes en enero de 2026 se acercan más al servicio: Cuscatlán tiene 226 unidades inscritas y 417 con
        permiso. No hay permisos por departamento de años anteriores para comparar. Fuente: VMT, padrones de{" "}
        <a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=MTA3MDQy&inst=107042" target="_blank" rel="noreferrer">octubre de 2015</a> y del{" "}
        <a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=NjU1MDg3&inst=655087" target="_blank" rel="noreferrer">16 de abril de 2026</a> y{" "}
        <a className="underline underline-offset-2" href={`${DOCUMENTOS}NjU3MzMw&inst=657330`} target="_blank" rel="noreferrer">permisos</a>; Censo 2024.
      </p>
    </section>
  );
}
