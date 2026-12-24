import type { Metadata } from "next";
import { DEPORTES, NIVELES, type Nivel, distancia, entero } from "@/lib/datos";
import resumen from "@/public/datos/sv/resumen.json";

export const metadata: Metadata = { title: "Departamentos" };

const filas = Object.entries(resumen.departamentos).sort((a, b) => b[1].pct_mas_2km - a[1].pct_mas_2km);
const deportes = Object.entries(resumen.total.por_deporte).sort((a, b) => b[1] - a[1]);
const maximo = deportes[0][1];
const cobertura = resumen.cobertura;
const cuantos = (n: object, nivel: Nivel) => (n as Record<string, number>)[nivel === "0" ? "sin_clasificar" : nivel] ?? 0;

export default function Departamentos() {
  const t = resumen.total;
  return (
    <main className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:py-12">
      <section className="space-y-4">
        <h1 className="max-w-3xl font-titulo text-4xl font-bold leading-tight sm:text-5xl">
          En {filas.filter(([, d]) => d.pct_mas_2km > 50).length} de {filas.length} departamentos, más de la mitad de la gente vive a más de 2 km de un espacio deportivo mapeado
        </h1>
        <p className="max-w-2xl text-tenue">
          En todo el país es el {t.pct_mas_2km} %. La mitad de la población tiene un espacio a menos de {distancia(t.distancia_mediana_m)} en línea recta,
          y una de cada diez personas lo tiene a más de {distancia(t.distancia_p90_m)}.
        </p>
        <p className="max-w-2xl rounded bg-aviso-fondo px-4 py-3 text-aviso">
          Lea estas cifras como una hipótesis. De {cobertura.lugares} canchas y estadios que menciona otra fuente, solo el {cobertura.pct} % está dibujado en este mapa.
          Una parte de la brecha es falta de mapa y no falta de canchas.
        </p>
      </section>

      <section>
        <h2 className="mb-4 font-titulo text-2xl font-semibold">Población a más de 2 km de un espacio mapeado</h2>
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
        <div className="overflow-x-auto rounded border border-linea bg-white">
          <table className="w-full min-w-[48rem] text-sm">
            <thead>
              <tr className="border-b border-linea text-left">
                <th className="p-3 font-semibold">Departamento</th>
                {["Habitantes", "Espacios", "Municipales o mayores", "Habitantes por espacio", "Distancia mediana", "A más de 2 km"].map((c) => <th key={c} className="p-3 text-right font-semibold">{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {filas.map(([nombre, d]) => (
                <tr key={nombre} className="border-b border-linea last:border-0">
                  <th scope="row" className="p-3 text-left font-medium">{nombre}</th>
                  {[entero(d.habitantes), entero(d.espacios), entero(cuantos(d.niveles, "2") + cuantos(d.niveles, "3")), entero(d.habitantes / d.espacios), distancia(d.distancia_mediana_m), `${d.pct_mas_2km.toFixed(1)} %`].map((v, i) => <td key={i} className="p-3 text-right tabular-nums">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-tenue">Los habitantes son los del censo de 2024 por departamento y suman {entero(t.habitantes)}; el total nacional publicado es 6,029,976. La diferencia podría ser población que el censo no ubicó en ningún departamento; falta confirmarlo. Dentro de cada departamento, la población se ubica con la cuadrícula HRSL. Límites departamentales provisionales.</p>
      </section>

      <section className="max-w-2xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Espacios por nivel</h2>
        <dl className="divide-y divide-linea rounded border border-linea bg-white text-sm">
          {(["3", "2", "1", "0"] as const).map((n) => (
            <div key={n} className="flex justify-between gap-4 p-3"><dt>{NIVELES[n]}</dt><dd className="font-semibold tabular-nums">{entero(cuantos(t.niveles, n))}</dd></div>
          ))}
        </dl>
        <p>
          La mitad de la población vive a menos de {distancia(t.mediana_a_municipal_m)} de una sede municipal o mayor, y una de cada diez personas, a más de {distancia(t.p90_a_municipal_m)}, en línea recta.
        </p>
        <p className="text-sm text-tenue">
          Se cuentan canchas y pistas, no sedes: un estadio con cancha y pista suma dos. El nivel se dedujo del nombre, el tamaño y una lista de sedes con su fuente.
          «Comunitario» quiere decir que nada indica un nivel mayor. De los {entero(t.espacios)} espacios, {entero(t.en_centro_educativo.escuela)} están dentro de escuelas y {t.en_centro_educativo.universidad} dentro de universidades.
        </p>
      </section>

      <section className="max-w-2xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Cuánto le falta al mapa</h2>
        <p>
          Comparamos el mapa con {cobertura.lugares} canchas y estadios publicados por Meta, que no salen de OpenStreetMap. El {cobertura.pct} % tiene un espacio dibujado a menos
          de {cobertura.distancia_m} m; por el tamaño de la muestra, el valor puede estar entre {cobertura.desde} % y {cobertura.hasta} %.
        </p>
        <p className="text-sm text-tenue">
          El resultado casi no cambia entre las zonas menos pobladas ({cobertura.por_zona.menos_poblada.pct} %) y las más pobladas ({cobertura.por_zona.mas_poblada.pct} %), aunque
          son menos de 50 lugares en cada grupo. Es una señal, no un conteo: la otra fuente favorece los lugares con página en redes y su ubicación puede fallar. No alcanza para dar una cifra por departamento.
        </p>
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
