"use client";

import { Download } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { type Aporte, BARRERAS, DEPORTES_APORTE, INFRAESTRUCTURA, type Reportes, VOCES_MINIMAS } from "@/lib/aportes";
import { type Entidad, entero, titulo } from "@/lib/datos";
import { FUENTE, csv, descargar } from "@/lib/exportar";
import type { Punto } from "@/lib/mapa";
import type { Comparado, Patrones } from "@/lib/patrones";
import { DEPORTES_MODELO, type Deporte, type Ficha, type MedidaBase, type ResumenPresion, SESION, alcanza, aprox, asistencias, turnos } from "@/lib/presion";
import { Encabezado, Opciones, boton } from "./comunes";

export const RADIOS = [1, 2, 3];
const pct = (n: number) => (n > 0 && n < 1 ? "menos de 1" : n.toFixed(0));
const lugar = (a: Aporte) => a.nombre_lugar ?? `${INFRAESTRUCTURA[a.infraestructura]} sin nombre`;

type Elegir = (id: string, p: Punto) => void;
type Props = {
  firmeza: ReactNode; patrones: Patrones; resumen: ResumenPresion; depto: string; deporte: Deporte; radio: number; horas: number; fichas: Ficha[];
  asistencia: ReactNode; alElegir: Elegir;
};

export default function PanelPresion({ firmeza, patrones, resumen, depto, deporte, radio, horas, fichas, asistencia, alElegir }: Props) {
  const m = DEPORTES_MODELO[deporte], actual = resumen.total[deporte][radio];
  const presionados = useMemo(() => fichas.filter((f) => f.dependen >= 500).sort((a, b) => alcanza(a.jugadores, a.dependen, horas) - alcanza(b.jugadores, b.dependen, horas)).slice(0, 8), [fichas, horas]);
  const bajar = () => descargar(`presion-${deporte}-${radio}km${depto ? `-${depto}` : ""}.csv`, csv([
    ["id", "nombre", "departamento", "lat", "lng", "jugadores_a_la_vez", "personas_que_dependen", "turnos_por_semana", "practican_1_vez_por_semana_de_cada_100", "fuente"],
    ...fichas.map((f) => [f.espacio.id, f.espacio.nombre, f.espacio.departamento, f.espacio.lat, f.espacio.lng, f.jugadores, f.dependen, Math.round(turnos(f.jugadores, horas)), Number(alcanza(f.jugadores, f.dependen, horas).toFixed(1)), FUENTE]),
  ]), "text/csv;charset=utf-8");

  return (
    <>
      <section className="space-y-3 border-b border-linea p-4">
        <h1 className="font-titulo text-3xl font-bold leading-tight">Cerca de {aprox(actual.sin_espacio)} personas no tienen {m.ninguno} a {radio} km por calle</h1>
        <p className="text-tenue">Es el {actual.pct_sin_espacio.toFixed(1)} % de la población de {depto || "El Salvador"}. Medido en línea recta sería el {actual.pct_sin_espacio_recta.toFixed(1)} %; la diferencia es el rodeo que obligan las calles.</p>
        <p className="text-tenue">En promedio, de cada espacio dependen {aprox(actual.dependen_por_espacio ?? 0)} personas, y cabrían {((100 * turnos(actual.jugadores, horas)) / actual.habitantes).toFixed(1)} turnos semanales por cada 100 habitantes.</p>
      </section>

      {firmeza}
      <Territorios patrones={patrones} resumen={resumen} depto={depto} deporte={deporte} radio={radio} />

      <section className="space-y-3 border-b border-linea p-4">
        <h2 className="font-titulo text-xl font-semibold">Donde menos alcanza</h2>
        <ul>{presionados.map((f) => (
          <li key={f.espacio.id}><button className="flex min-h-11 w-full items-center gap-3 rounded px-1 text-left text-sm hover:bg-cancha-claro" onClick={() => alElegir(f.espacio.id, f.espacio)}>
            <span className="flex-1">{titulo(f.espacio)}<span className="block text-xs text-tenue">{f.espacio.departamento ?? "Sin departamento"} · dependen {aprox(f.dependen)} personas</span></span>
            <span className="text-right font-semibold tabular-nums">{pct(alcanza(f.jugadores, f.dependen, horas))} de 100</span></button></li>))}
        </ul>
        <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar {entero(fichas.length)} espacios en CSV</button>
      </section>

      <section className="space-y-2 border-b border-linea p-4 text-sm">
        <h2 className="font-titulo text-xl font-semibold">Asistencia reportada</h2>
        {asistencia}
      </section>

      <section className="space-y-3 border-b border-linea p-4">
        <h2 className="font-titulo text-xl font-semibold">Por qué es un asunto de derechos</h2>
        <p className="text-sm">La carta de la UNESCO sobre educación física, actividad física y deporte (2015) los reconoce en su artículo 1 como un derecho fundamental para todos. Si no hay dónde practicar cerca, o si no alcanza para quienes viven ahí, ese derecho no se ejerce por igual.</p>
        <p className="text-sm text-tenue">Aquí se miden dos condiciones: que exista un espacio cerca y que alcance. No se mide si es seguro, si cuesta dinero ni si las mujeres pueden usarlo; eso lo preguntan los aportes.</p>
      </section>

      <section className="space-y-2 p-4 text-sm text-tenue">
        <h2 className="font-titulo text-xl font-semibold text-tinta">Supuestos y límites</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Los espacios y las calles vienen de OpenStreetMap. Donde nadie ha mapeado, la presión sale más alta de lo real.</li>
          <li>Horas de uso, {SESION.toString()} horas por sesión y jugadores por cancha son supuestos. Mueva las horas y vea cuánto cambia. Como referencia, el <a className="underline underline-offset-2" href="https://transparencia.gob.sv/descarga_archivo.php?id=NjczNzYz&inst=673763" target="_blank" rel="noreferrer">manual de instalaciones del INDES</a> (2026) pide no usar una cancha de fútbol de grama natural más de 12 horas por semana. Es una pauta para cuidar la grama; no habla de las de tierra o cemento.</li>
          <li>Se quitaron {resumen.descartados_por_acceso_cerrado} espacios privados, {resumen.descartados_por_doble_dibujo} dibujados dos veces y {resumen.descartados_por_ser_pieza} partes sueltas de una pista, como los círculos de lanzamiento. De {entero(resumen.sin_dato_de_acceso)} no se sabe si son de libre acceso y se cuentan como abiertos.</li>
          <li>La población es la del Censo 2024 por municipio, repartida dentro de cada uno con la cuadrícula HRSL y los edificios que se ven desde satélite. Suma 5,922,921: quedan fuera 107,055 personas que el censo publica sin departamento.</li>
        </ul>
      </section>
    </>
  );
}

const SIN_LEER = "No se pudo leer la base de aportes. Recargue la página para intentar de nuevo.", SIN_BASE = "La base de aportes todavía no está conectada.";
const FilaAsistencia = ({ nombre, van, alTocar }: { nombre: ReactNode; van: number; alTocar: () => void }) => (
  <li><button className="flex min-h-11 w-full items-center justify-between gap-3 rounded px-1 text-left hover:bg-cancha-claro" onClick={alTocar}><span>{nombre}</span><strong className="tabular-nums">{entero(van)}</strong></button></li>
);

/** El equipo ve cada aporte aceptado */
export function AsistenciaEquipo({ aportes, conectada, fallo, alElegir }: { aportes: Aporte[]; conectada: boolean; fallo?: boolean; alElegir: Elegir }) {
  const concurridos = useMemo(() => [...aportes].sort((a, b) => asistencias(b) - asistencias(a)).slice(0, 8), [aportes]);
  if (!aportes.length) return <p className="text-tenue">{fallo ? SIN_LEER : conectada ? "Todavía no hay aportes aceptados en este territorio." : SIN_BASE}</p>;
  return (
    <>
      <p>{aportes.length === 1 ? "Un aporte aceptado suma" : `${entero(aportes.length)} aportes aceptados suman`} {entero(aportes.reduce((t, a) => t + asistencias(a), 0))} asistencias por semana. Son cálculos de quienes practican, no conteos. Si varias personas describen la misma cancha, se suman; revise los duplicados.</p>
      <ul>{concurridos.map((a) => <FilaAsistencia key={a.id} nombre={lugar(a)} van={asistencias(a)} alTocar={() => alElegir(a.id, a)} />)}</ul>
    </>
  );
}

/** Una institución ve el promedio de cada lugar, y solo si lo describieron varias personas: así no se expone lo que contó una */
export function AsistenciaPorLugar({ r, espacios, alElegir }: { r: Reportes | null; espacios: Map<string, Entidad>; alElegir: Elegir }) {
  if (!r?.conectada) return <p className="text-tenue">{r ? SIN_BASE : SIN_LEER}</p>;
  const lista = r.lugares.flatMap((l) => { const e = espacios.get(l.id)?.properties; return e ? [{ ...l, e }] : []; });
  const pocos = r.otros > 0 && `${lista.length ? "Hay" : "Todavía no se puede mostrar un promedio: hay"} ${r.otros === 1 ? "un aporte aceptado" : `${entero(r.otros)} aportes aceptados`} de lugares que describieron menos de ${VOCES_MINIMAS} personas${lista.length ? ", y no se muestran" : ""}.`;
  if (!lista.length) return <p className="text-tenue">{pocos || "Todavía no hay aportes aceptados en este territorio."}</p>;
  return (
    <>
      <p>Asistencias por semana, en promedio, según quienes practican en cada lugar. Son cálculos de esas personas, no conteos.</p>
      <ul>{lista.slice(0, 8).map((l) => <FilaAsistencia key={l.id} nombre={<>{titulo(l.e)}<span className="block text-xs text-tenue">Lo describieron {entero(l.personas)} personas</span></>} van={l.asistencias} alTocar={() => alElegir(l.id, l.e)} />)}</ul>
      {pocos && <p className="text-tenue">{pocos}</p>}
    </>
  );
}

type Fila = [string, string, Record<string, MedidaBase>, Record<string, Comparado>];
const VEREDICTO = { 1: "más de lo esperable", 0: "no se distingue con claridad", [-1]: "menos de lo esperable" } as const;

function Territorios({ patrones, resumen, depto, deporte, radio }: { patrones: Patrones; resumen: ResumenPresion; depto: string; deporte: Deporte; radio: number }) {
  const [nivel, setNivel] = useState<"departamentos" | "municipios">("departamentos");
  const m = DEPORTES_MODELO[deporte], ver = depto ? "municipios" : nivel;
  const filas = (ver === "municipios"
    ? Object.entries(resumen.municipios).map(([k, x]): Fila => [x.nombre, x.departamento, x[deporte], patrones.municipios[k][deporte]])
    : Object.entries(resumen.departamentos).map(([n, x]): Fila => [n, n, x[deporte], patrones.departamentos[n][deporte]]))
    .sort((a, b) => b[2][radio].pct_sin_espacio - a[2][radio].pct_sin_espacio);
  const bajar = () => descargar(`sin-espacio-${ver}-${deporte}${depto ? `-${depto}` : ""}.csv`, csv([
    ["territorio", "departamento", "habitantes_censo_2024", ...RADIOS.flatMap((k) => [`sin_espacio_a_${k}km_por_calle`, `pct_a_${k}km_por_calle`, `pct_a_${k}km_en_linea_recta`, `pct_a_${k}km_si_fuera_al_azar`, `falta_a_${k}km`]), "fuente"],
    ...filas.map(([n, d, v, z]) => [n, d, v[1].habitantes, ...RADIOS.flatMap((k) => [v[k].sin_espacio, v[k].pct_sin_espacio, v[k].pct_sin_espacio_recta, z[k][1], VEREDICTO[z[k][2]]]), FUENTE]),
  ]), "text/csv;charset=utf-8");
  return (
    <section className="space-y-3 border-b border-linea p-4">
      <h2 className="font-titulo text-xl font-semibold">Población sin {m.ninguno.replace(/^ning[uú]na? /, "")} a su alcance</h2>
      {!depto && <Opciones nombre="Nivel" valor={nivel} opciones={[["departamentos", "Departamentos"], ["municipios", "Municipios"]]} alCambiar={setNivel} />}
      <table className="w-full text-sm">
        <thead><tr className="text-right text-tenue"><th scope="col" className="py-1 text-left font-normal">Territorio</th>{RADIOS.map((n) => <th key={n} scope="col" className={`py-1 ${n === radio ? "font-semibold text-tinta" : "font-normal"}`}>{n} km</th>)}</tr></thead>
        <tbody>{filas.map(([n, d, v, z]) => <tr key={n} className="border-t border-linea"><th scope="row" className="py-1.5 text-left font-medium">{n}{ver === "municipios" && !depto && !n.startsWith(d) && <span className="block text-xs font-normal text-tenue">{d}</span>}{z[radio][2] !== 0 && <span className={`block text-xs font-normal ${z[radio][2] === 1 ? "text-[#a8431a]" : "text-[#1f6f67]"}`}>{z[radio][2] === 1 ? "Falta más" : "Falta menos"} de lo esperable</span>}</th>{RADIOS.map((k) => <td key={k} className={`py-1.5 text-right tabular-nums ${k === radio ? "font-semibold" : "text-tenue"}`}>{v[k].pct_sin_espacio.toFixed(1)} %</td>)}</tr>)}</tbody>
      </table>
      <p className="text-xs text-tenue">«De lo esperable» compara con repartir al azar las canchas del país según dónde vive la gente, a {radio} km. Lea las tres columnas juntas. Una conclusión que cambia con la distancia no es firme. Un porcentaje alto también puede venir de canchas que nadie ha mapeado.</p>
      <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar la tabla en CSV</button>
    </section>
  );
}

/** `van`: asistencias reportadas por semana, en promedio; null si no hay */
export function FichaEspacio({ f, horas, radio, van, cerrar }: { f: Ficha; horas: number; radio: number; van: number | null; cerrar: () => void }) {
  const cupo = turnos(f.jugadores, horas);
  return (
    <section className="space-y-2 border-b border-linea bg-cancha-claro p-4" aria-label="Espacio seleccionado">
      <Encabezado titulo={titulo(f.espacio)} cerrar={cerrar} />
      <p><strong className="text-xl">{pct(alcanza(f.jugadores, f.dependen, horas))} de cada 100</strong> personas que dependen de este espacio podrían practicar una vez por semana.</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
        <dt className="text-tenue">Personas que dependen, a menos de {radio} km por calle</dt><dd className="text-right font-semibold tabular-nums">{aprox(f.dependen)}</dd>
        <dt className="text-tenue">Turnos posibles por semana</dt><dd className="text-right font-semibold tabular-nums">{aprox(cupo)}</dd>
        <dt className="text-tenue">Asistencias reportadas por semana</dt><dd className="text-right font-semibold tabular-nums">{van === null ? "Sin dato" : entero(van)}</dd>
        {van !== null && <><dt className="text-tenue">Parte del cupo que se usa</dt><dd className="text-right font-semibold tabular-nums">{entero((100 * van) / cupo)} %</dd></>}
      </dl>
      <p className="text-xs text-tenue">La gente se reparte entre todas las opciones a su alcance, según cercanía y tamaño.</p>
    </section>
  );
}

export function FichaAporte({ a, vecinos, radio, depto, cerrar }: { a: Aporte; vecinos: number; radio: number; depto: string; cerrar: () => void }) {
  return (
    <section className="space-y-2 border-b border-linea bg-cancha-claro p-4" aria-label="Asistencia en el lugar">
      <Encabezado titulo={lugar(a)} cerrar={cerrar} />
      <p><strong className="text-xl">{entero(asistencias(a))} asistencias</strong> por semana, según una persona que practica ahí ({entero(a.personas_dia)} al día, {a.dias_semana} días).</p>
      <p>A menos de {radio} km en línea recta viven cerca de {aprox(vecinos)} personas{depto && ` de ${depto}`}: {vecinos > 0 ? `son ${((100 * asistencias(a)) / vecinos).toFixed(1)} asistencias semanales por cada 100 habitantes` : "no hay población estimada para comparar"}.</p>
      <p className="text-sm">Se practica {a.deportes.map((x) => DEPORTES_APORTE[x].toLowerCase()).join(", ")}.{a.barreras && ` Obstáculos que mencionó: ${a.barreras.map((x) => BARRERAS[x].toLowerCase()).join(", ")}.`}</p>
      <p className="text-sm text-tenue">Una persona que va tres veces cuenta como tres asistencias, y puede venir de más lejos.</p>
    </section>
  );
}
