import type { Metadata } from "next";
import Link from "next/link";
import Universidades from "@/components/Universidades";
import { DEPORTES, entero } from "@/lib/datos";
import { conAlternativa, enlace, porDepartamento, resumen as r, sedes } from "@/lib/universidades";

export const metadata: Metadata = { title: "Universidades", description: "Dónde están las universidades e institutos superiores de El Salvador y qué instalaciones deportivas tienen dibujadas en el mapa." };

const ENLACE = "font-medium text-cancha underline underline-offset-2";
const s = r.por_situacion, deportes = Object.entries(r.por_deporte).sort((a, b) => b[1] - a[1]);
const e = r.escenario["2"], pierden = e.si_las_universitarias_cierran - e.sin_espacio_hoy, ganan = e.sin_espacio_hoy - e.si_abren_las_privadas;
const sinSaber = s.sin_contorno.sedes + s.sin_ubicar.sedes;

export default function PaginaUniversidades() {
  return (
    <main className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:py-12">
      <section className="space-y-4">
        <h1 className="max-w-3xl font-titulo text-4xl font-bold leading-tight sm:text-5xl">
          De {r.sedes} sedes universitarias, {s.con_instalaciones.sedes} tienen instalaciones deportivas en el mapa
        </h1>
        <p className="max-w-2xl text-tenue">
          Son {r.instituciones} universidades e institutos superiores. En otras {s.ninguna_dibujada.sedes} sedes el campus está dibujado y no se ve ninguna instalación adentro, y en {sinSaber} no se puede saber: falta el
          contorno del campus o no se pudo ubicar la sede.
        </p>
        <p className="max-w-2xl rounded bg-aviso-fondo px-4 py-3 text-aviso">
          Que no aparezca una cancha no prueba que falte. El mapa abierto trae pocos gimnasios, y solo si alguien les puso nombre. De otras {r.por_verificar} instalaciones que mencionan otras fuentes falta confirmar que existan hoy y dónde están.
          Si usted estudia o trabaja en una de estas sedes, <Link className="font-semibold underline underline-offset-2" href="/aportar">puede registrarlas</Link>.
        </p>
      </section>

      <section aria-labelledby="lista" className="space-y-4">
        <h2 id="lista" className="font-titulo text-2xl font-semibold">Mapa y lista de sedes</h2>
        <Universidades lista={sedes} />
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Qué hay adentro</h2>
        <p>{r.instalaciones} instalaciones dibujadas, que suman {entero(r.area_m2)} metros cuadrados. {r.cerradas} están marcadas como privadas y no entran en las cifras del país, igual que las piscinas y los gimnasios; de las demás no sabemos si abren a quienes no estudian ahí. El nombre y el deporte son los que trae OpenStreetMap, con sus errores.</p>
        <table className="w-full max-w-md rounded border border-linea bg-white text-sm">
          <thead><tr className="border-b border-linea text-left"><th className="p-3 font-semibold">Deporte</th><th className="p-3 text-right font-semibold">Instalaciones</th></tr></thead>
          <tbody>{deportes.map(([k, n]) => <tr key={k} className="border-b border-linea last:border-0"><th scope="row" className="p-3 text-left font-medium">{DEPORTES[k]}</th><td className="p-3 text-right tabular-nums">{n}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Qué cambiaría si abrieran al público</h2>
        <p>
          Unas {entero(r.viven_cerca["1"])} personas viven a un kilómetro o menos, a pie, de una instalación universitaria, y {entero(r.viven_cerca["2"])} a dos kilómetros o menos. Pero casi todas tienen además otro espacio cerca:
          si las universidades cerraran las suyas al público, {entero(pierden)} personas más quedarían sin ningún espacio a dos kilómetros. Si abrieran las marcadas como privadas, {entero(ganan)} personas pasarían a tener uno. Este cálculo solo usa canchas, estadios y pistas; las piscinas y los gimnasios no entran.
        </p>
        <p className="text-tenue">
          Es un escenario calculado por la red de calles, no una medición. Dice que el aporte de las universidades a la cobertura es pequeño porque están en ciudades que ya tienen canchas. No dice nada de su calidad ni de si las
          canchas de afuera están llenas.
        </p>
        <p>De las {conAlternativa.de} sedes con campus dibujado y sin instalaciones, {conAlternativa.a1km} tienen un espacio deportivo fuera del campus a un kilómetro o menos a pie.</p>
      </section>

      <section className="space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Por departamento</h2>
        <div role="region" aria-label="Sedes por departamento" tabIndex={0} className="overflow-x-auto rounded border border-linea bg-white">
          <table className="w-full min-w-[34rem] text-sm">
            <thead><tr className="border-b border-linea text-left"><th className="p-3 font-semibold">Departamento</th>{["Sedes", "Con instalaciones dibujadas", "No se puede saber", "Estudiantes en 2018"].map((c) => <th key={c} className="p-3 text-right font-semibold">{c}</th>)}</tr></thead>
            <tbody>{porDepartamento.map((d) => <tr key={d.nombre} className="border-b border-linea last:border-0"><th scope="row" className="p-3 text-left font-medium">{d.nombre}</th>{[d.sedes, d.con, d.sin_saber, d.estudiantes].map((n, i) => <td key={i} className="p-3 text-right tabular-nums">{entero(n)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="text-sm text-tenue">En la lista oficial no hay ninguna sede en Cuscatlán.</p>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">De dónde sale</h2>
        <p>
          La lista y los estudiantes vienen de la <a className={ENLACE} href={enlace} target="_blank" rel="noreferrer">matrícula por institución y sede de 2018</a>, del Ministerio de Educación. Es la más reciente que encontramos con detalle por sede:
          pudo haber instituciones que cerraron o abrieron después. Dos sedes que no están en la lista aparecen en el mapa abierto y se agregaron sin matrícula. La lista no trae direcciones: la ubicación se buscó por nombre en OpenStreetMap y Overture Maps.
        </p>
      </section>
    </main>
  );
}
