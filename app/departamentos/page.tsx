import type { Metadata } from "next";
import { DEPORTES, LISTA_INDES, NIVELES, distancia, entero } from "@/lib/datos";
import { mapeo, pocoDibujados } from "@/lib/mapeo";
import resumen from "@/public/datos/sv/resumen.json";

export const metadata: Metadata = { title: "Departamentos" };

const filas = Object.entries(resumen.departamentos).sort((a, b) => b[1].pct_mas_2km - a[1].pct_mas_2km);
const deportes = Object.entries(resumen.total.por_deporte).sort((a, b) => b[1] - a[1]);
const maximo = deportes[0][1];
const { indes, sedes, no_se_cuentan: fuera } = resumen, sinIndes = Object.entries(indes.por_departamento).filter(([, n]) => !n).map(([d]) => d);

export default function Departamentos() {
  const t = resumen.total;
  return (
    <main className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:py-12">
      <section className="space-y-4">
        <h1 className="max-w-3xl font-titulo text-4xl font-bold leading-tight sm:text-5xl">
          En {filas.filter(([, d]) => d.pct_mas_2km > 50).length} de {filas.length} departamentos, más de la mitad de la gente vive a más de 2 km de un espacio deportivo mapeado
        </h1>
        <p className="max-w-2xl text-tenue">
          Medido en línea recta. En todo el país es el {t.pct_mas_2km} %. La mitad de la población tiene un espacio a menos de {distancia(t.distancia_mediana_m)},
          y una de cada diez personas lo tiene a más de {distancia(t.distancia_p90_m)}. Por calle siempre es más lejos.
        </p>
        <p className="max-w-2xl rounded bg-aviso-fondo px-4 py-3 text-aviso">
          Lea estas cifras como una hipótesis. Dependen de lo que está dibujado en OpenStreetMap.
          Una parte de la brecha puede ser falta de mapa y no falta de canchas: de {mapeo.referencia} canchas y estadios que conoce otra fuente, {Math.round(mapeo.coinciden["150"].pct)} de
          cada 100 están dibujados{pocoDibujados.map(([n, d]) => `; en ${n}, solo ${d.dibujados} de ${d.de}`)}.
        </p>
      </section>

      <section>
        <h2 className="mb-4 font-titulo text-2xl font-semibold">Población a más de 2 km, en línea recta, de un espacio mapeado</h2>
        <ul className="space-y-2">
          {filas.map(([nombre, d]) => (
            <li key={nombre} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm" title={`${nombre}: ${d.pct_mas_2km} % de ${entero(d.habitantes)} habitantes`}>
              <span className="text-right">{nombre}</span>
              <span className="flex items-center gap-2">
                <span className="h-5 rounded-r" style={{ width: `${d.pct_mas_2km * 1.25}%`, background: "#6f51bf" }} />
                <span className="whitespace-nowrap font-semibold tabular-nums">{d.pct_mas_2km.toFixed(1)} %</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-4 font-titulo text-2xl font-semibold">Cifras por departamento</h2>
        <div role="region" aria-label="Tabla de cifras por departamento" tabIndex={0} className="overflow-x-auto rounded border border-linea bg-white">
          <table className="w-full min-w-[58rem] text-sm">
            <thead>
              <tr className="border-b border-linea text-left">
                <th className="p-3 font-semibold">Departamento</th>
                {["Habitantes", "Espacios", "Habitantes por espacio", "Distancia mediana", "A más de 2 km", "Mediana a sede municipal", "Mediana a sede nacional", "INDES (2019)"].map((c) => <th key={c} className="p-3 text-right font-semibold">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {filas.map(([nombre, d]) => (
                <tr key={nombre} className="border-b border-linea last:border-0">
                  <th scope="row" className="p-3 text-left font-medium">{nombre}</th>
                  {[entero(d.habitantes), entero(d.espacios), entero(d.habitantes / d.espacios), distancia(d.distancia_mediana_m), `${d.pct_mas_2km.toFixed(1)} %`, distancia(d.mediana_a_municipal_m), distancia(d.mediana_a_nacional_m), entero(indes.por_departamento[nombre as keyof typeof indes.por_departamento])].map((v, i) => <td key={i} className="p-3 text-right tabular-nums">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-tenue">Todas las distancias son en línea recta. Mediana: la mitad de la gente vive más cerca y la otra mitad más lejos. La municipal incluye las sedes de nivel mayor, y la nacional las departamentales.</p>
        <p className="mt-2 text-sm text-tenue">Población del Censo 2024. Suma {entero(t.habitantes)}: el censo cuenta otras 107,055 personas sin decir en qué departamento viven, y aquí no se pueden ubicar. Límites departamentales provisionales.</p>
        <p className="mt-2 max-w-3xl text-sm text-tenue">
          Se cuentan {entero(t.espacios)} de los {entero(resumen.dibujados)} espacios dibujados. Quedan fuera {fuera.uso} parques, áreas de juegos y campos de golf, {fuera.acceso} marcados como privados,{" "}
          {fuera.doble} que repiten canchas ya contadas y {fuera.pieza} partes sueltas de una pista.
        </p>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Tener cancha cerca no es tener una sede cerca</h2>
        <p>
          La mitad de la gente vive a menos de {distancia(t.distancia_mediana_m)} de un espacio deportivo mapeado, pero a más de {distancia(t.mediana_a_municipal_m)} de una sede municipal o mayor
          y a más de {distancia(t.mediana_a_nacional_m)} de una nacional o departamental.
        </p>
        <table className="w-full rounded border border-linea bg-white text-sm">
          <thead><tr className="border-b border-linea text-left"><th className="p-3 font-semibold">Nivel</th><th className="p-3 text-right font-semibold">Espacios</th><th className="p-3 font-semibold">Qué incluye</th></tr></thead>
          <tbody>
            {([["1", t.niveles.comunitario, "Canchas sin nada que indique un nivel mayor"], ["2", t.niveles.municipal, "Su nombre dice estadio, polideportivo, complejo o municipal"], ["3", t.niveles.nacional, `Las que están dentro de ${sedes.nacionales - sedes.sin_dibujar} de las ${sedes.nacionales} sedes de la lista; las otras ${sedes.sin_dibujar} no están dibujadas`], ["0", t.niveles.sin_clasificar, "Pistas y estadios que nada más confirma"]] as const).map(([n, c, que]) => (
              <tr key={n} className="border-b border-linea last:border-0"><th scope="row" className="p-3 text-left font-medium">{NIVELES[n]}</th><td className="p-3 text-right tabular-nums">{entero(c)}</td><td className="p-3 text-tenue">{que}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="text-tenue">
          El nivel lo pusimos nosotros con reglas escritas, porque OpenStreetMap no lo trae. Una sede con varias canchas suma varios espacios. {t.en_centro_educativo.escuela} espacios están dentro de una escuela
          y {t.en_centro_educativo.universidad} dentro de una universidad: cuentan, pero no sabemos si abren al público.
        </p>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Las instalaciones del INDES</h2>
        <p>
          En noviembre de 2019 el Instituto Nacional de los Deportes entregó una <a className="font-medium text-cancha underline underline-offset-2" href={LISTA_INDES} target="_blank" rel="noreferrer">lista de {indes.lista} instalaciones</a> con su dirección.{" "}
          {indes.por_departamento["San Salvador"]} están en San Salvador{sinIndes.length > 0 && <> y ninguna en {sinIndes.join(" ni en ")}</>}. En el mapa ubicamos {indes.ubicadas}; de las otras {indes.lista - indes.ubicadas} la dirección no alcanza para saber dónde quedan.
        </p>
        <p className="text-tenue">Es una lista de hace años: pudo haber cambios, y no dice en qué estado está cada una. Una no aparece en la tabla porque la propia lista le pone el nombre de un lugar de Santa Ana y una dirección de Sonsonate.</p>
      </section>

      <section>
        <h2 className="mb-1 font-titulo text-2xl font-semibold">Espacios por deporte</h2>
        <p className="mb-4 max-w-2xl text-sm text-tenue">Un espacio con varios deportes cuenta en cada uno, por eso la suma supera los {entero(t.espacios)} espacios.</p>
        <ul className="space-y-2">
          {deportes.map(([k, n]) => (
            <li key={k} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm" title={`${DEPORTES[k] ?? k}: ${n}`}>
              <span className="text-right">{DEPORTES[k] ?? k}</span>
              <span className="flex items-center gap-2">
                <span className="h-5 min-w-0.5 rounded-r" style={{ width: `${(n / maximo) * 80}%`, background: k === "sin_dato" ? "#7b8680" : "#257de0" }} />
                <span className="whitespace-nowrap font-semibold tabular-nums">{entero(n)}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
