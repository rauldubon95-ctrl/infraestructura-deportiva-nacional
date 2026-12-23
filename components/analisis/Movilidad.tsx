import type { Encima, Tema } from "@/lib/capas";
import { entero } from "@/lib/datos";
import type { Movilidad, Padron } from "@/lib/traslado";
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
      <h2 className="font-titulo text-xl font-semibold">Tráfico y buses en el área metropolitana</h2>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {viajes > 0 && <Cifra valor={deA(medio("libre"), medio("pico"))} texto="viaje al trabajo en carro, sin tráfico y en hora pico" />}
        {t.estadio && <Cifra valor={deA(t.estadio.libre.media, t.estadio.pico.media)} texto="en carro al estadio, sin tráfico y en hora pico" />}
        <Cifra valor={`${t.espacios_cerca_eje.cualquiera} de ${t.espacios}`} texto="espacios deportivos, al menos, a 500 m o menos de un eje con buses" />
        <Cifra valor={`${t.pct_cerca_eje.cualquiera.toFixed(0)} %`} texto="de la gente, al menos, vive a 500 m o menos de un eje con buses" />
      </dl>
      <div className="flex flex-wrap gap-2">
        <button className={boton} aria-pressed={tema === "demora"} onClick={() => alTema(tema === "demora" ? "pie" : "demora")}>{tema === "demora" ? "Quitar la demora" : "Ver la demora"}</button>
        <button className={boton} aria-pressed={encima.has("ejes")} onClick={() => alEncima("ejes")}>{encima.has("ejes") ? "Quitar los ejes de bus" : "Ver los ejes de bus"}</button>
      </div>

      {viajes > 0 && (
        <table className="w-full">
          <caption className="pb-1 text-left font-semibold">Viajes al trabajo más numerosos, en carro</caption>
          <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Trayecto</th><th scope="col" className="pl-2 font-normal">Personas</th><th scope="col" className="pl-2 font-normal">Sin tráfico</th><th scope="col" className="pl-2 font-normal">Hora pico</th></tr></thead>
          <tbody>{a.trabajo.slice(0, 6).map((f) => (
            <tr key={`${f.origen}-${f.destino}`} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{f.origen} → {f.destino}</th><td className="pl-2">{entero(f.personas)}</td><td className="pl-2">{duracion(f.libre)}</td><td className="pl-2 font-semibold">{duracion(f.pico)}</td></tr>))}</tbody>
        </table>
      )}

      <table className="w-full">
        <caption className="pb-1 text-left font-semibold">Por municipio, solo sus distritos metropolitanos</caption>
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Municipio</th><th scope="col" className="pl-2 font-normal">Demora al estadio</th><th scope="col" className="pl-2 font-normal">Espacios junto a un eje con buses</th></tr></thead>
        <tbody>{Object.values(a.municipios).map((m) => (
          <tr key={m.nombre} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{m.nombre}</th><td className="pl-2">{m.estadio ? <>{m.estadio.demora.media.toFixed(1)} min<span className="block text-xs text-tenue">{m.pct_con_dato.toFixed(0)} % de su gente</span></> : "Sin dato"}</td><td className="pl-2">{m.espacios_cerca_eje.cualquiera} de {m.espacios}</td></tr>))}</tbody>
      </table>
      <p className="text-xs text-tenue">
        El mapa oficial marca las calles que van a 20 km/h en hora pico, pero no llega a toda el área metropolitana: la demora al estadio cubre al {t.pct_con_dato.toFixed(0)} % de su gente. Viajes al trabajo sin dato: {a.trabajo_sin_dato.join(", ")}.
        En las demás calles se deja la velocidad sin tráfico, así que la demora real es probablemente mayor. Los ejes son solo las calles principales. Fuente: OPAMSS con datos del Ministerio de Obras Públicas, sin fecha; Censo 2024.
      </p>
    </section>
  );
}

/** Autobuses y microbuses inscritos: lo único oficial que permite ver dónde hay menos que antes. */
export function Buses({ padron, depto }: { padron: Record<string, Padron>; depto: string }) {
  const filas = Object.entries(padron).sort((a, b) => cambio(a[1]) - cambio(b[1]));
  const total = filas.reduce((s, [, x]) => ({ antes: s.antes + x.antes, ahora: s.ahora + x.ahora }), { antes: 0, ahora: 0 });
  const bajaron = filas.filter(([, x]) => x.ahora < x.antes).length;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">{depto ? "Buses inscritos, 2015 y 2026" : "Dónde hay menos buses que en 2015"}</h2>
      <p>{depto ? `${depto} tenía` : "El país tenía"} {entero(total.antes)} autobuses y microbuses inscritos en octubre de 2015 y {entero(total.ahora)} en abril de 2026: <strong>{signo(cambio(total))}</strong>.{!depto && ` Bajaron en ${bajaron} de ${filas.length} departamentos.`}</p>
      <table className="w-full">
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Departamento</th><th scope="col" className="pl-2 font-normal">2015</th><th scope="col" className="pl-2 font-normal">2026</th><th scope="col" className="pl-2 font-normal">Cambio</th><th scope="col" className="pl-2 font-normal">Por 10,000 hab.</th></tr></thead>
        <tbody>{filas.map(([n, x]) => (
          <tr key={n} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{n}</th><td className="pl-2">{entero(x.antes)}</td><td className="pl-2">{entero(x.ahora)}</td><td className="pl-2 font-semibold">{signo(cambio(x))}</td><td className="pl-2">{x.por_10000.toFixed(1)}</td></tr>))}</tbody>
      </table>
      <p className="text-xs text-tenue">
        Cuenta dónde están inscritos, no por dónde circulan, y no aclara si incluye transporte especial. No equivale a rutas canceladas. Fuente: padrones del VMT de{" "}
        <a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=MTA3MDQy&inst=107042" target="_blank" rel="noreferrer">octubre de 2015</a> y del{" "}
        <a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=NjU1MDg3&inst=655087" target="_blank" rel="noreferrer">16 de abril de 2026</a>; Censo 2024.
      </p>
    </section>
  );
}
