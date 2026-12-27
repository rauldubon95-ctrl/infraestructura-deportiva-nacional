"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { entero } from "@/lib/datos";
import { FUENTE, csv, descargar } from "@/lib/exportar";
import { aprox } from "@/lib/presion";
import { type FirmeSede, NIVELES_SEDE, type NivelSede, type PresionNivel, type SedePresion } from "@/lib/sedes";
import { Cifra, Encabezado, Opciones, boton } from "./comunes";

type Props = { p: PresionNivel; nivel: NivelSede; paso: number; depto: string; alElegir: (s: SedePresion) => void };
/** Redondeado: la población es estimada */
const cifra = (n: number) => entero(n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10);
const VEREDICTO = { 1: "más gente por sede que el país", 0: "depende de cómo se mida", [-1]: "menos gente por sede que el país" } as const;

/** Cuánta gente hay por cada sede municipal o nacional. Aquí una sede cuenta entera: no se sabe el aforo ni las horas. */
export default function PanelPresionSedes({ p, nivel, paso, depto, alElegir }: Props) {
  const n = NIVELES_SEDE[nivel], km = p.radios_km[paso], total = p.total.km[km];
  const cargadas = [...p.lista].sort((a, b) => b.dependen[paso] - a.dependen[paso]);
  const bajar = () => descargar(`gente-por-sede-${nivel}${depto ? `-${depto}` : ""}.csv`, csv([
    ["id", "nombre", "departamento", "lat", "lng", "jugadores_a_la_vez_en_lo_dibujado", "en_la_lista_del_indes_2019", ...p.radios_km.map((k) => `personas_que_dependen_a_${k}km`), "fuente"],
    ...cargadas.map((s) => [s.id, s.nombre, s.departamento, s.lat, s.lng, s.jugadores ?? "Sin dato", s.indes ? "sí" : "no", ...s.dependen, FUENTE]),
  ]), "text/csv;charset=utf-8");
  return (
    <>
      <section className="space-y-3 border-b border-linea p-4">
        <h1 className="font-titulo text-3xl font-bold leading-tight">{total.personas_por_sede === null ? `Nadie tiene una ${n.una} a ${km} km por calle` : `Hay una ${n.una} por cada ${cifra(total.personas_por_sede)} personas`}</h1>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Cifra valor={`${total.pct_sin_sede.toFixed(1)} %`} texto={`de la gente no tiene ninguna a ${km} km por calle: cerca de ${aprox(total.sin_sede)} personas`} />
          <Cifra valor={entero(p.lista.length)} texto={`${p.lista.length === 1 ? "sede" : "sedes"} en ${depto || "El Salvador"}`} />
        </dl>
        <p className="text-sm text-tenue">{n.cual} Cada sede se reparte entre la gente que la tiene a su alcance, y cuenta más para quien vive más cerca.{depto && ` Entran también las sedes de los departamentos vecinos.`}</p>
      </section>

      <Territorios p={p} nivel={nivel} paso={paso} depto={depto} />

      <section className="space-y-3 border-b border-linea p-4">
        <h2 className="font-titulo text-xl font-semibold">Las sedes de las que depende más gente</h2>
        <ul>{cargadas.slice(0, 8).map((s) => (
          <li key={s.id}><button className="flex min-h-11 w-full items-center gap-3 rounded px-1 text-left text-sm hover:bg-cancha-claro" onClick={() => alElegir(s)}>
            <span className="flex-1">{s.nombre}<span className="block text-xs text-tenue">{s.departamento}</span></span>
            <span className="text-right font-semibold tabular-nums">{cifra(s.dependen[paso])}</span></button></li>))}
        </ul>
        {!cargadas.length && <p className="text-sm text-tenue">No hay ninguna en este territorio.</p>}
        <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar {entero(p.lista.length)} sedes en CSV</button>
      </section>

      <section className="space-y-2 p-4 text-sm text-tenue">
        <h2 className="font-titulo text-xl font-semibold text-tinta">Supuestos y límites</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>No sabemos el aforo, las horas ni si la sede se presta a la gente. Por eso se cuenta cada sede como una y no se calcula cuántas personas podrían practicar.</li>
          <li>{nivel === "municipal" ? "El nivel municipal sale del nombre. Una sede que nadie nombró en el mapa no cuenta aquí, y donde pasa eso las personas por sede salen de más." : "La lista de sedes es nuestra, con la fuente de cada una. Puede faltar alguna."}</li>
          <li>Las distancias de {p.radios_km.join(", ")} km son supuestos nuestros, no una norma.</li>
          <li>Las {p.formas} formas de medir combinan esas tres distancias y una variable, donde quien no tiene nada cerca viaja más; que la cercanía pese o no; contar igual todas las sedes o según los jugadores que caben en lo dibujado; y dos criterios de qué es una sede de este nivel. {nivel === "municipal"
            ? `El criterio contrario suma los estadios que quedaron sin confirmar: ${p.sedes_contrario} sedes en el país en vez de ${p.sedes}.`
            : `El criterio contrario quita las que solo están en la lista del INDES: ${p.sedes_contrario} sedes en el país en vez de ${p.sedes}.`}</li>
          <li>De {p.sin_tamano} sedes del país la cancha no está dibujada y no se sabe cuántos jugadores caben. Al contar por tamaño se les pone la mediana de las demás.</li>
          <li>El recorrido es en carro. Quien no tiene carro ni moto la tiene más lejos de lo que dice esta tabla; vea «Traslado».</li>
        </ul>
      </section>
    </>
  );
}

function Territorios({ p, nivel, paso, depto }: Omit<Props, "alElegir">) {
  const [ambito, setAmbito] = useState<"departamentos" | "municipios">("departamentos");
  const [dato, setDato] = useState<"gente" | "sin">("gente");
  const ver = depto ? "municipios" : ambito, radio = p.radios_km[paso];
  // Quien no tiene ninguna sede a su alcance va primero: es el caso extremo, no un dato que falta
  const orden = (x: FirmeSede) => (dato === "sin" ? x.km[radio].pct_sin_sede : x.km[radio].personas_por_sede ?? Infinity);
  const filas = (ver === "municipios" ? Object.values(p.municipios).map((x): [string, string, FirmeSede] => [x.nombre, x.departamento, x]) : Object.entries(p.departamentos).map(([n, x]): [string, string, FirmeSede] => [n, n, x]))
    .sort((a, b) => (orden(a[2]) === orden(b[2]) ? 0 : orden(b[2]) - orden(a[2])));
  const firmes = filas.filter((f) => f[2].lado !== 0).length;
  const bajar = () => descargar(`gente-por-sede-${nivel}-${ver}${depto ? `-${depto}` : ""}.csv`, csv([
    ["territorio", "departamento", "habitantes_censo_2024", ...p.radios_km.flatMap((k) => [`personas_por_sede_a_${k}km`, `sin_ninguna_a_${k}km`, `pct_sin_ninguna_a_${k}km`]), `formas_de_${p.formas}_con_mas_gente_por_sede_que_el_pais`, `formas_de_${p.formas}_con_menos`, "conclusion", "fuente"],
    ...filas.map(([n, d, x]) => [n, d, x.habitantes, ...p.radios_km.flatMap((k) => [x.km[k].personas_por_sede ?? "Ninguna a su alcance", x.km[k].sin_sede, x.km[k].pct_sin_sede]), x.mas, x.menos, VEREDICTO[x.lado], FUENTE]),
  ]), "text/csv;charset=utf-8");
  return (
    <section className="space-y-3 border-b border-linea p-4">
      <h2 className="font-titulo text-xl font-semibold">Comparación por {ver === "municipios" ? "municipio" : "departamento"}</h2>
      <p className="text-sm">{firmes === 0 ? "Ninguna comparación con el país es firme aquí: todas cambian según cómo se mida." : `${firmes} de ${filas.length} ${ver} ${firmes === 1 ? "queda" : "quedan"} siempre del mismo lado del promedio del país, en las ${p.formas} formas de medir. En los demás, el resultado depende de cómo se mida y no conviene usarlo para decidir.`}</p>
      {!depto && <Opciones nombre="Ámbito" valor={ambito} opciones={[["departamentos", "Departamentos"], ["municipios", "Municipios"]]} alCambiar={setAmbito} />}
      <Opciones nombre="Dato" valor={dato} opciones={[["gente", "Personas por sede"], ["sin", "Sin ninguna cerca"]]} alCambiar={setDato} />
      <table className="w-full text-sm">
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Territorio</th>{p.radios_km.map((k) => <th key={k} scope="col" className={`py-1 pl-2 ${k === radio ? "font-semibold text-tinta" : "font-normal"}`}>{k} km</th>)}</tr></thead>
        <tbody>{filas.map(([n, d, x]) => (
          <tr key={n} className="border-t border-linea align-top">
            <th scope="row" className="py-1.5 text-left font-medium">{n}{ver === "municipios" && !depto && !n.startsWith(d) && <span className="block text-xs font-normal text-tenue">{d}</span>}
              <span className={`block text-xs font-normal ${x.lado === 1 ? "text-[#a8431a]" : x.lado === -1 ? "text-[#1f6f67]" : "text-tenue"}`}>{x.lado === 1 ? "Más gente por sede, firme" : x.lado === -1 ? "Menos gente por sede, firme" : "Depende de cómo se mida"}</span></th>
            {p.radios_km.map((k) => <td key={k} className={`py-1.5 pl-2 text-right tabular-nums ${k === radio ? "font-semibold" : "text-tenue"}`}>{dato === "sin" ? `${x.km[k].pct_sin_sede.toFixed(1)} %` : x.km[k].personas_por_sede === null ? "Ninguna" : cifra(x.km[k].personas_por_sede!)}</td>)}
          </tr>))}</tbody>
      </table>
      <p className="text-xs text-tenue">«Firme» compara con el promedio del país y pide que la diferencia pase de 5 % hacia el mismo lado en las {p.formas} formas. Menos gente por sede no quiere decir que la sede quede cerca: mire también «Sin ninguna cerca».{dato === "gente" && " «Ninguna»: nadie del territorio tiene una a esa distancia."}</p>
      <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar la tabla en CSV</button>
    </section>
  );
}

export function FichaSede({ s, p, paso, cerrar, children }: { s: SedePresion; p: PresionNivel; paso: number; cerrar: () => void; children?: React.ReactNode }) {
  return (
    <section className="space-y-2 border-b border-linea bg-cancha-claro p-4" aria-label="Sede seleccionada">
      <Encabezado titulo={s.nombre} cerrar={cerrar} />
      <p><strong className="text-xl">{cifra(s.dependen[paso])} personas</strong> dependen de esta sede, contando a quienes viven a menos de {p.radios_km[paso]} km por calle.</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt className="text-tenue">Nivel</dt><dd className="text-right font-semibold">{s.nivel === 3 ? "Nacional o departamental" : "Municipal"}</dd>
        <dt className="text-tenue">Jugadores a la vez en lo dibujado</dt><dd className="text-right font-semibold tabular-nums">{s.jugadores ?? "Sin dato"}</dd>
        {p.radios_km.map((k, i) => i !== paso && <div key={k} className="contents"><dt className="text-tenue">Dependen, si se cuenta hasta {k} km</dt><dd className="text-right font-semibold tabular-nums">{cifra(s.dependen[i])}</dd></div>)}
      </dl>
      <p className="text-xs text-tenue">Quien tiene varias sedes a su alcance se reparte entre ellas. No sabemos si esta se presta a la gente ni en qué horas.</p>
      {children}
    </section>
  );
}
