import { Download } from "lucide-react";
import { entero } from "@/lib/datos";
import { FUENTE, csv, descargar } from "@/lib/exportar";
import { duracion } from "@/lib/traslado";
import { DIBUJADOS, type Distrito, type ModoViajes, type Viaje, type Viajes, balance, centros, deDistrito } from "@/lib/viajes";
import { Opciones, boton, campo } from "./comunes";

type Props = { v: Viajes | null; depto: string; pctSale: number; modo: ModoViajes; alModo: (m: ModoViajes) => void; distrito: number | null; alDistrito: (k: number | null) => void; viendo: boolean; alVer: () => void; irAlMapa: () => void };
const cien = (n: number) => Math.round(n);
const recorrido = (km: number | null, min: number | null) => (km == null || min == null ? "no se llega por calle" : `${km.toFixed(1)} km, ${duracion(min)} en carro`);

/** A qué distrito va a trabajar la gente: en todo el país, no solo donde los viajes son más */
export default function PanelViajes({ v, depto, pctSale, modo, alModo, distrito, alDistrito, viendo, alVer, irAlMapa }: Props) {
  const elegido = v && distrito != null ? v.distritos[distrito] : null;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">Hacia dónde viaja la gente a trabajar</h2>
      {!v ? <p className="text-tenue">Cargando los viajes…</p> : <>
        <Resumen v={v} depto={depto} pctSale={pctSale} />
        <label className="block font-medium">Ver los viajes de un distrito
          <select className={campo} value={distrito ?? ""} onChange={(e) => alDistrito(e.target.value ? Number(e.target.value) : null)}>
            <option value="">Todos</option>
            {porDepartamento(v).map(([d, l]) => <optgroup key={d} label={d}>{l.map(([k, nombre]) => <option key={k} value={k}>{nombre}</option>)}</optgroup>)}
          </select>
        </label>
        {elegido && distrito != null ? <Ficha v={v} k={distrito} x={elegido} /> : <>
          <Opciones nombre="Qué viajes ver" valor={modo} opciones={[["principal", "Destino de cada distrito"], ["mayores", "Con más gente"]]} alCambiar={alModo} />
          {modo === "principal" ? <Centros v={v} depto={depto} /> : <Lista v={v} flujos={v.flujos.slice(0, 8)} />}
        </>}
        <div className="flex flex-wrap gap-2">
          <button className={boton} aria-pressed={viendo} onClick={alVer}>{viendo ? "Quitar del mapa" : "Ver en el mapa"}</button>
          {viendo && <button className={`${boton} lg:hidden`} onClick={irAlMapa}>Ir al mapa</button>}
          <button className={boton} onClick={() => bajar(v, depto)}><Download size={16} aria-hidden />Descargar los viajes en CSV</button>
        </div>
        <p className="text-xs text-tenue">
          El mapa dibuja {elegido ? `los ${DIBUJADOS.distrito} trayectos con más gente en cada sentido` : modo === "principal" ? "un trayecto por distrito" : `los ${depto ? DIBUJADOS.departamento : DIBUJADOS.pais} con más gente`}; el archivo los trae todos. Censo 2024. Van de centro a centro de población de cada distrito, en carro y sin tráfico; las velocidades son supuestas. Los trayectos de menos de 10 personas no se muestran, para no señalar a nadie.
        </p>
      </>}
    </section>
  );
}

function Resumen({ v, depto, pctSale }: { v: Viajes; depto: string; pctSale: number }) {
  const b = balance(v, depto), regionales = centros(v, depto).filter((c) => !c.metro).slice(0, 3).map((c) => c.nombre), esMetro = Object.values(v.distritos).some((x) => x[1] === depto && x[6] === 1);
  if (!b.total) return <p>El {pctSale.toFixed(1)} % de las personas ocupadas trabaja en otro distrito, pero ningún trayecto llega a 10 personas.</p>;
  return (
    <>
      <p>El {pctSale.toFixed(1)} % de las personas ocupadas {depto ? `de ${depto} ` : ""}trabaja en un distrito distinto al suyo. Recorren en promedio {b.km.toFixed(1)} km de ida, unos {duracion(b.min)} en carro si no hubiera tráfico.</p>
      {depto ? <p>De cada 100 de esos viajes, {cien(b.adentro)} se quedan en el departamento{esMetro ? "" : ` y ${cien(b.alMetro)} van al área metropolitana de San Salvador`}.</p>
        : <p>El área metropolitana de San Salvador recibe {cien(b.alMetro)} de cada 100 viajes. Otros {cien(b.sinMetro)} no la tocan: van a centros propios como {regionales.slice(0, 2).join(", ")} y {regionales[2]}.</p>}
    </>
  );
}

function Centros({ v, depto }: { v: Viajes; depto: string }) {
  const lista = centros(v, depto), fila = (c: (typeof lista)[number]) => (
    <tr key={c.codigo} className="border-t border-linea text-right tabular-nums"><th scope="row" className="py-1.5 text-left font-medium">{c.nombre}{c.nombre !== c.departamento && <span className="block text-xs font-normal text-tenue">{c.departamento}</span>}</th><td className="pl-2">{c.distritos}</td><td className="pl-2 font-semibold">{entero(c.llegan)}</td></tr>);
  const cabeza = <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Destino</th><th scope="col" className="pl-2 font-normal">Distritos que lo tienen primero</th><th scope="col" className="pl-2 font-normal">Personas que llegan{depto && ` de ${depto}`}</th></tr></thead>;
  return (
    <>
      <p>El destino con más gente de cada distrito. No siempre es la mayoría: muchos viajes se reparten entre varios lugares.</p>
      <table className="w-full">{cabeza}<tbody>{lista.slice(0, 8).map(fila)}</tbody></table>
      {lista.length > 8 && <details><summary className="min-h-8 cursor-pointer font-medium leading-8">Ver los otros {lista.length - 8}</summary><table className="w-full">{cabeza}<tbody>{lista.slice(8).map(fila)}</tbody></table></details>}
    </>
  );
}

/** `ver` dice qué extremo nombrar cuando el otro ya se sabe */
function Lista({ v, flujos, ver }: { v: Viajes; flujos: Viaje[]; ver?: 0 | 1 }) {
  const nombre = (k: number) => v.distritos[k][0];
  return (
    <ul>{flujos.map((f) => (
      <li key={`${f[0]}-${f[1]}`} className="flex justify-between gap-3 border-t border-linea py-1.5"><span>{ver === undefined ? `${nombre(f[0])} → ${nombre(f[1])}` : nombre(f[ver])}<span className="block text-xs text-tenue">{ver !== undefined && `${v.distritos[f[ver]][1]}. `}{recorrido(f[3], f[4])}</span></span><strong className="tabular-nums">{entero(f[2])}</strong></li>))}</ul>
  );
}

function Ficha({ v, k, x }: { v: Viajes; k: number; x: Distrito }) {
  const { salen, llegan } = deDistrito(v, k), parte = (titulo: string, f: Viaje[], ver: 0 | 1) => (
    <div>
      <h3 className="font-semibold">{titulo}</h3>
      {f.length ? <Lista v={v} flujos={f.slice(0, 5)} ver={ver} /> : <p className="text-tenue">Ningún trayecto llega a 10 personas.</p>}
      {f.length > 5 && <p className="border-t border-linea pt-1.5 text-xs text-tenue">Y {f.length - 5} distritos más, con {entero(f.slice(5).reduce((s, y) => s + y[2], 0))} personas.</p>}
    </div>
  );
  return (
    <div className="space-y-3">
      {x[4] != null && x[5] != null && <p>De {entero(x[4])} personas ocupadas que viven en {x[0]}, {entero(x[5])} trabajan en otro distrito: el {((100 * x[5]) / x[4]).toFixed(0)} %.</p>}
      {parte("Adónde van", salen, 1)}
      {parte("De dónde llegan", llegan, 0)}
    </div>
  );
}

/** Solo los distritos del territorio suscrito: de los demás se conoce el trayecto, no sus cifras */
function porDepartamento(v: Viajes) {
  const grupos = new Map<string, [string, string][]>();
  for (const [k, x] of Object.entries(v.distritos)) if (x[4] != null) grupos.set(x[1], [...(grupos.get(x[1]) ?? []), [k, x[0]]]);
  const orden = (a: string, b: string) => a.localeCompare(b, "es");
  return [...grupos].sort((a, b) => orden(a[0], b[0])).map(([d, l]) => [d, l.sort((a, b) => orden(a[1], b[1]))] as const);
}

const bajar = (v: Viajes, depto: string) => descargar(`viajes-al-trabajo${depto ? `-${depto}` : ""}.csv`, csv([
  ["origen", "departamento_origen", "destino", "departamento_destino", "personas_censo_2024", "km_por_calle", "minutos_en_carro_sin_trafico", "fuente"],
  ...v.flujos.map(([o, d, n, km, min]) => [v.distritos[o][0], v.distritos[o][1], v.distritos[d][0], v.distritos[d][1], n, km ?? "", min ?? "", FUENTE]),
]), "text/csv;charset=utf-8");
