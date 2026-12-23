"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { distancia, entero } from "@/lib/datos";
import { csv, descargar } from "@/lib/exportar";
import { type Deporte, aprox } from "@/lib/presion";
import type { Encima, Tema } from "@/lib/capas";
import { type Flujo, type MedidaTraslado, type Movilidad, type ResumenTraslado, duracion, minutosAPie, minutosEnBus } from "@/lib/traslado";
import { type Escenario, EscenarioBus } from "./Punto";
import { Buses, Rutas, Trafico } from "./Movilidad";
import { Cifra, Opciones, boton } from "./comunes";

type Orden = "pie" | "estadio" | "vehiculo";
type Props = { t: ResumenTraslado; mov: Movilidad; tema: Tema; encima: ReadonlySet<Encima>; alTema: (t: Tema) => void; alEncima: (e: Encima) => void; depto: string; deporte: Deporte; bus: Escenario; alBus: (b: Escenario) => void; viendoTrabajo: boolean; alVerTrabajo: () => void };
const km = (m: number) => `${(m / 1000).toFixed(1)} km`;

/** Promedios de recorrido por territorio. En todo el país compara departamentos o municipios; en uno, sus municipios. */
export default function PanelTraslado({ t, mov, tema, encima, alTema, alEncima, depto, deporte, bus, alBus, viendoTrabajo, alVerTrabajo }: Props) {
  const [nivel, setNivel] = useState<"departamentos" | "municipios">("departamentos");
  const [orden, setOrden] = useState<Orden>("pie");
  const [medio, setMedio] = useState<"carro" | "bus">("carro");
  const total = t.total[`pie-${deporte}`];
  const ver = depto ? "municipios" : nivel;
  const valor = (x: MedidaTraslado) => (orden === "pie" ? x[`pie-${deporte}`].media : orden === "estadio" ? x["estadio-m"].media : x.pct_hogares_sin_vehiculo);
  const filas = (ver === "municipios" ? Object.values(t.municipios).map((x): [string, string, MedidaTraslado] => [x.nombre, x.departamento, x]) : Object.entries(t.departamentos).map(([n, x]): [string, string, MedidaTraslado] => [n, n, x]))
    .sort((a, b) => valor(b[2]) - valor(a[2]));
  const alEstadio = (x: MedidaTraslado) => duracion(medio === "carro" ? x["estadio-min"].media : minutosEnBus(x["estadio-m"].media, bus.kmh, bus.espera));
  const bajar = () => descargar(`traslado-${ver}-${deporte}${depto ? `-${depto}` : ""}.csv`, csv([
    ["territorio", "departamento", "habitantes_censo_2024", "a_pie_promedio_m", "a_pie_mediana_m", "a_pie_percentil_90_m", "linea_recta_promedio_m", "pct_a_mas_de_2_km", "estadio_promedio_m", "estadio_carro_sin_trafico_min", "pct_hogares_sin_carro_ni_moto", "pct_rural", "camina_con_mucha_dificultad"],
    ...filas.map(([n, d, x]) => { const p = x[`pie-${deporte}`]; return [n, d, x.habitantes, p.media, p.mediana, p.p90, p.recta_media, p.pct_mas_2km, x["estadio-m"].media, x["estadio-min"].media, x.pct_hogares_sin_vehiculo, x.pct_rural, x.camina_con_mucha_dificultad]; }),
  ]), "text/csv;charset=utf-8");

  const columna = (id: Orden, texto: string) => (
    <th scope="col" aria-sort={orden === id ? "descending" : undefined} className="py-1 pl-2 align-bottom font-normal"><button onClick={() => setOrden(id)} className={`min-h-9 text-right underline-offset-2 hover:underline ${orden === id ? "font-semibold text-tinta" : ""}`}>{texto}{orden === id && " ↓"}</button></th>
  );
  return (
    <>
      <section className="space-y-4 border-b border-linea p-4">
        <h1 className="font-titulo text-3xl font-bold leading-tight">La mitad de la gente vive a más de {distancia(total.mediana)}, por calle, {deporte === "todos" ? "del espacio deportivo más cercano" : `de la cancha de ${deporte === "futbol" ? "fútbol" : "baloncesto"} más cercana`}</h1>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Cifra valor={km(total.media)} texto={`promedio por calle, ${duracion(minutosAPie(total.media))} a pie`} />
          <Cifra valor={km(total.p90)} texto="o más tendría que recorrer 1 de cada 10 personas" />
          <Cifra valor={`${t.total.pct_hogares_sin_vehiculo.toFixed(1)} %`} texto="de los hogares no tiene carro ni moto" />
          <Cifra valor={duracion(t.total["estadio-min"].media)} texto="en carro al estadio, en promedio y sin tráfico" />
        </dl>
        <p className="text-sm text-tenue">En línea recta el promedio sería {km(total.recta_media)}: medir por calle lo sube {Math.round(100 * (total.media / total.recta_media - 1))}&nbsp;%. Toque el mapa para trazar el camino desde un lugar.</p>
      </section>

      <section className="space-y-3 border-b border-linea p-4">
        <h2 className="font-titulo text-xl font-semibold">Promedios por {ver === "municipios" ? "municipio" : "departamento"}</h2>
        {!depto && <Opciones nombre="Nivel" valor={nivel} opciones={[["departamentos", "Departamentos"], ["municipios", "Municipios"]]} alCambiar={setNivel} />}
        <Opciones nombre="Medio para llegar al estadio" valor={medio} opciones={[["carro", "Estadio en carro"], ["bus", "Estadio en bus"]]} alCambiar={setMedio} />
        {medio === "bus" && <EscenarioBus bus={bus} alBus={alBus} />}
        <table className="w-full text-sm">
          <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left align-bottom font-normal">Territorio</th>{columna("pie", "A pie")}{columna("estadio", "Estadio")}{columna("vehiculo", "Sin carro ni moto")}</tr></thead>
          <tbody>{filas.map(([n, d, x]) => (
            <tr key={n} className="border-t border-linea align-top">
              <th scope="row" className="py-1.5 text-left font-medium">{n}{ver === "municipios" && !depto && !n.startsWith(d) && <span className="block text-xs font-normal text-tenue">{d}</span>}</th>
              <td className="py-1.5 pl-2 text-right tabular-nums">{km(x[`pie-${deporte}`].media)}<span className="block text-xs text-tenue">{duracion(minutosAPie(x[`pie-${deporte}`].media))}</span></td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{km(x["estadio-m"].media)}<span className="block text-xs text-tenue">{alEstadio(x)}</span></td>
              <td className="py-1.5 pl-2 text-right tabular-nums">{x.pct_hogares_sin_vehiculo.toFixed(1)} %</td>
            </tr>))}</tbody>
        </table>
        <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar la tabla en CSV</button>
      </section>

      <Trabajo t={t} depto={depto} viendo={viendoTrabajo} alVer={alVerTrabajo} />

      {mov.amss && <Trafico a={mov.amss} tema={tema} encima={encima} alTema={alTema} alEncima={alEncima} />}
      {mov.amss && <Rutas r={mov.amss.rutas} />}
      <Buses padron={mov.padron} depto={depto} />

      <section className="space-y-2 p-4 text-sm">
        <h2 className="font-titulo text-xl font-semibold">Lo que sigue sin dato</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Recorrido y paradas de cada ruta.</strong> En 2019 el VMT respondió por escrito que no tenía ese registro en mapa (<a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=MzUzMzA2&inst=353306" target="_blank" rel="noreferrer">resolución 207-2019</a>).</li>
          <li><strong>Velocidad y demora medidas.</strong> En marzo de 2026 el VMT respondió que las direcciones consultadas no tienen ese dato y que está instalando GPS en las unidades (<a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=NjU3MzM2&inst=657336" target="_blank" rel="noreferrer">respuesta 10-2026</a>).</li>
          <li><strong>Frecuencias fuera del área metropolitana.</strong> Por eso los minutos en bus son un escenario que usted ajusta.</li>
          <li><strong>Unidades por ruta después de 2019,</strong> para saber cuáles perdieron servicio.</li>
        </ul>
      </section>
    </>
  );
}

function Trabajo({ t, depto, viendo, alVer }: { t: ResumenTraslado; depto: string; viendo: boolean; alVer: () => void }) {
  const w = t.trabajo, ruta = (f: Flujo) => `${f.origen} → ${f.destino}`;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">Hacia dónde viaja la gente a trabajar</h2>
      <p>{depto ? `El ${t.total.pct_trabaja_en_otro_distrito.toFixed(1)} % de las personas ocupadas de ${depto} trabaja en otro distrito.` : `${entero(w.personas)} personas trabajan en un distrito distinto al suyo: el ${t.total.pct_trabaja_en_otro_distrito.toFixed(1)} % de las ocupadas. Recorren en promedio ${w.km_medio.toFixed(1)} km de ida.`} Es lo más cercano a un mapa de demanda de transporte que hay con datos oficiales.</p>
      <ul>{w.flujos.slice(0, 8).map((f) => <li key={ruta(f)} className="flex justify-between gap-3 border-t border-linea py-1.5"><span>{ruta(f)}<span className="block text-xs text-tenue">{f.km.toFixed(1)} km por calle</span></span><strong className="tabular-nums">{entero(f.personas)}</strong></li>)}</ul>
      <button className={boton} aria-pressed={viendo} onClick={alVer}>{viendo ? "Quitar del mapa" : "Ver en el mapa"}</button>
      <p className="text-xs text-tenue">Censo 2024. Distancia entre los centros de población de cada distrito, con {aprox(w.con_distancia)} personas cuyo origen y destino se pudieron ubicar.</p>
    </section>
  );
}
