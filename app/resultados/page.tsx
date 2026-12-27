import type { Metadata } from "next";
import Link from "next/link";
import { entero } from "@/lib/datos";
import { mapeo } from "@/lib/mapeo";
import { type Lado, azar, departamentos, intervencion, junto, sede, siFaltaraUnTercio, total } from "@/lib/resultados";
import resumen from "@/public/datos/sv/resumen.json";

export const metadata: Metadata = { title: "Resultados", description: "Qué se puede concluir sobre el acceso a espacios deportivos en El Salvador, y qué no." };

const ENLACE = "font-medium text-cancha underline underline-offset-2";
/** Naranja y verde azulado se distinguen también con daltonismo. El gris es para lo que no se puede afirmar */
const COLOR: Record<string, string> = { "1": "#c8552b", "0": "#87928c", "-1": "#008b7a" };
const LADOS: Lado[] = [1, 0, -1];
/** Con espacio duro, para que el signo no quede solo en otra línea */
const pct = (n: number) => `${n.toFixed(1)}\u00a0%`, cien = (n: number) => entero(Math.round(n / 100) * 100);
const lista = (x: string[]) => (x.length > 1 ? `${x.slice(0, -1).join(", ")} y ${x.at(-1)}` : x[0]);

/** Escala de razones: la misma distancia para «el doble» y «la mitad». Lo que pasa de 4 se corta y se marca */
const TOPE = 4, enEscala = (v: number) => 50 + (50 * Math.log2(Math.min(TOPE, Math.max(1 / TOPE, v)))) / Math.log2(TOPE);

const sin2 = total.todos["2"], { municipal, nacional } = sede;
const grupo = (pie: Lado, sedes: Lado) => departamentos.filter((d) => d.ladoPie === pie && d.municipal.lado === sedes).map((d) => d.nombre);
const CRUCE = [
  ["Más gente sin un espacio cerca", "Y menos gente por sede municipal", grupo(1, -1)],
  ["Más gente por sede municipal", "Y menos gente sin un espacio cerca", grupo(-1, 1)],
  ["Las dos cosas", "Más gente sin un espacio cerca y más por sede municipal", grupo(1, 1)],
] as const;
const poco = Object.entries(mapeo.departamentos).filter(([, d]) => d.poco_dibujado).map(([n]) => n);

type Fila = { nombre: string; lado: Lado; de: number; a: number; punto?: number; corta?: boolean; dato: string; titulo: string };

/** Una barra por departamento, de la menor a la mayor de las formas de medir. Agrupadas por conclusión, para no depender solo del color */
function Rangos({ filas, grupos, marcas, centro, pais }: { filas: Fila[]; grupos: Record<string, string>; marcas: [number, string][]; centro?: number; pais?: Fila }) {
  const barra = (f: Fila, color: string) => (
    <li key={f.nombre} title={f.titulo} className="grid grid-cols-[5.5rem_1fr_3.75rem] items-center gap-x-2.5 py-1 sm:grid-cols-[6.25rem_1fr_4.5rem] sm:gap-x-3 text-sm">
      <span className="text-right">{f.nombre}</span>
      <span className="relative h-5">
        {marcas.map(([x]) => <span key={x} aria-hidden className={`absolute inset-y-[-4px] w-px ${x === centro ? "bg-tinta/60" : "bg-linea"}`} style={{ left: `${x}%` }} />)}
        <span className="absolute top-1.5 h-2 rounded-full" style={{ left: `${f.de}%`, width: `${Math.max(f.a - f.de, 1.5)}%`, background: color }} />
        {f.punto !== undefined && <span className="absolute top-1 size-3 rounded-full ring-2 ring-white" style={{ left: `calc(${f.punto}% - 6px)`, background: color }} />}
        {f.corta && <span aria-hidden className="absolute -right-3 -top-0.5 text-base font-semibold text-tenue">›</span>}
      </span>
      <span className="text-right font-semibold tabular-nums">{f.dato}</span>
    </li>
  );
  return (
    <div className="space-y-3">
      {pais && <ul>{barra(pais, "#14201b")}</ul>}
      {LADOS.map((l) => {
        const suyas = filas.filter((f) => f.lado === l);
        return suyas.length > 0 && (
          <div key={l}>
            <h3 className="flex items-center gap-2 text-sm font-semibold"><span aria-hidden className="size-3 rounded-full" style={{ background: COLOR[l] }} />{grupos[l]}</h3>
            <ul>{suyas.map((f) => barra(f, COLOR[l]))}</ul>
          </div>
        );
      })}
      <div aria-hidden className="grid grid-cols-[5.5rem_1fr_3.75rem] gap-x-2.5 text-xs sm:grid-cols-[6.25rem_1fr_4.5rem] sm:gap-x-3 text-tenue">
        <span /><span className="relative h-4">{marcas.map(([x, t]) => <span key={x} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${x}%` }}>{t}</span>)}</span><span />
      </div>
    </div>
  );
}

const porSede = (nivel: typeof municipal, cual: "municipal" | "nacional"): Fila[] => {
  const km = nivel.radios_km[1];
  return departamentos.map((d) => ({ d, gente: d[cual].km[km].personas_por_sede ?? Infinity })).sort((a, b) => b.gente - a.gente).map(({ d, gente }) => {
    const { veces: [menor, mayor], lado } = d[cual];
    return {
      nombre: d.nombre, lado, de: enEscala(menor ?? TOPE), a: enEscala(mayor ?? TOPE), corta: mayor === null || mayor > TOPE, dato: Number.isFinite(gente) ? cien(gente) : "Ninguna",
      titulo: `${d.nombre}: de ${menor ?? "sin límite"} a ${mayor ?? "sin límite"} veces la cifra del país, según cómo se mida`,
    };
  });
};
const VECES: [number, string][] = [[0, "¼"], [25, "½"], [50, "igual"], [75, "2×"], [100, "4×"]];

export default function Resultados() {
  const firmesPie = departamentos.filter((d) => d.ladoPie).length, firmes = (n: typeof municipal) => Object.values(n.departamentos).filter((d) => d.lado).length;
  const pie: Fila[] = [...departamentos].sort((a, b) => b.pie[1] - a.pie[1]).map((d) => ({
    nombre: d.nombre, lado: d.ladoPie, de: d.pie[2], a: d.pie[0], punto: d.pie[1], dato: pct(d.pie[1]), titulo: `${d.nombre}: ${pct(d.pie[0])} a 1 km, ${pct(d.pie[1])} a 2 km y ${pct(d.pie[2])} a 3 km`,
  }));
  const p = total.todos;
  return (
    <main className="mx-auto max-w-5xl space-y-14 px-4 py-8 sm:py-12 [&_h2]:max-w-3xl [&_h2]:font-titulo [&_h2]:text-3xl [&_h2]:font-semibold [&_h2]:leading-tight">
      <section className="space-y-4">
        <h1 className="max-w-3xl font-titulo text-4xl font-bold leading-tight sm:text-5xl">El {pct(sin2.pct_sin_espacio)} de la gente no tiene un espacio deportivo mapeado a 2 kilómetros a pie</h1>
        <p className="max-w-2xl">
          Son cerca de {(sin2.sin_espacio / 1e6).toFixed(1)} millones de personas. Si se cuenta solo hasta 1 kilómetro es el {pct(p["1"].pct_sin_espacio)}, y hasta 3, el {pct(p["3"].pct_sin_espacio)}.
          Se mide por calle, con la población del Censo 2024 y los {entero(resumen.total.espacios)} espacios que están dibujados en mapas abiertos.
        </p>
        <p className="max-w-2xl rounded bg-aviso-fondo px-4 py-3 text-aviso">
          Un vacío en el mapa no prueba que falte una cancha. De {mapeo.referencia} canchas y estadios que conoce otra fuente, el {Math.round(mapeo.coinciden["150"].pct)} % está dibujado. Si en todo el país faltara dibujar
          un tercio de los lugares, el {pct(sin2.pct_sin_espacio)} bajaría a cerca de {Math.round(siFaltaraUnTercio)} %. Ese tercio es un supuesto, no una medición.
        </p>
      </section>

      <section className="space-y-4">
        <h2>Son dos problemas distintos, y pocas veces coinciden</h2>
        <p className="max-w-2xl">
          Uno es no tener un espacio cerca. El otro es que cada sede se reparta entre mucha gente. «Más» y «menos» comparan con el promedio del país. Un departamento aparece solo si queda del mismo lado en todas las formas de medir que probamos.
        </p>
        <dl className="divide-y divide-linea rounded border border-linea bg-white">
          {CRUCE.map(([que, detalle, donde]) => (
            <div key={que} className="grid gap-1 p-4 sm:grid-cols-[1fr_1.2fr] sm:gap-6">
              <dt><span className="font-semibold">{que}</span><span className="block text-sm text-tenue">{detalle}</span></dt>
              <dd className="font-titulo text-xl font-semibold">{lista(donde)}</dd>
            </div>
          ))}
          <div className="grid gap-1 p-4 sm:grid-cols-[1fr_1.2fr] sm:gap-6">
            <dt><span className="font-semibold">Solo se puede afirmar una</span><span className="block text-sm text-tenue">La otra cambia según cómo se mida</span></dt>
            <dd className="text-sm leading-relaxed">
              {lista(grupo(1, 0))}: más gente sin un espacio cerca. {lista(grupo(-1, 0))}: menos gente sin un espacio cerca. {lista(grupo(0, -1))}: menos gente por sede municipal.
            </dd>
          </div>
        </dl>
        {poco.length > 0 && <p className="max-w-2xl text-sm text-tenue">En {lista(poco)} el mapa está claramente más incompleto que en el resto. Ahí, parte de lo que falta puede ser dibujo y no canchas.</p>}
      </section>

      <section className="space-y-4">
        <h2>En {departamentos.filter((d) => d.ladoPie === 1).length} departamentos hay más gente sin un espacio cerca que en el promedio del país</h2>
        <p className="max-w-2xl">
          El punto es la gente sin ningún espacio a 2 kilómetros por calle. La barra va de contar hasta 3 kilómetros, a la izquierda, a contar solo hasta 1. Cada radio se compara con el mismo radio del país, por calle y en línea recta:
          son 6 formas, y {firmesPie} de {departamentos.length} departamentos quedan siempre del mismo lado.
        </p>
        <div className="max-w-3xl rounded border border-linea bg-white p-4">
          <Rangos filas={pie} grupos={{ "1": "Más gente sin espacio que en el país", "0": "Depende de cómo se mida", "-1": "Menos gente sin espacio que en el país" }} marcas={[[0, "0 %"], [25, "25 %"], [50, "50 %"], [75, "75 %"], [100, "100 %"]]}
            pais={{ nombre: "El Salvador", lado: 0, de: p["3"].pct_sin_espacio, a: p["1"].pct_sin_espacio, punto: p["2"].pct_sin_espacio, dato: pct(p["2"].pct_sin_espacio), titulo: "Todo el país" }} />
        </div>
        <table className="w-full max-w-3xl text-sm">
          <caption className="pb-2 text-left font-semibold">Gente sin ningún espacio de cada tipo, por calle</caption>
          <thead><tr className="border-b border-linea text-right text-tenue"><th scope="col" className="py-2 text-left font-normal">Deporte</th>{[1, 2, 3].map((r) => <th key={r} scope="col" className="py-2 pl-2 font-normal">A {r} km</th>)}</tr></thead>
          <tbody>{([["Cualquiera", total.todos], ["Fútbol y futsal", total.futbol], ["Baloncesto", total.baloncesto]] as const).map(([n, t]) => (
            <tr key={n} className="border-b border-linea"><th scope="row" className="py-2 text-left font-medium">{n}</th>{(["1", "2", "3"] as const).map((r) => <td key={r} className="py-2 pl-2 text-right tabular-nums">{pct(t[r].pct_sin_espacio)}</td>)}</tr>))}
          </tbody>
        </table>
      </section>

      <section className="space-y-4">
        <h2>Las sedes municipales se pueden comparar entre departamentos; las nacionales, todavía no</h2>
        <p className="max-w-2xl">
          Hay {municipal.sedes} sedes municipales o mayores: una por cada {cien(municipal.total.km["10"].personas_por_sede!)} personas. De nivel nacional o departamental hay {nacional.sedes}, una por cada {cien(nacional.total.km["50"].personas_por_sede!)}.
          La barra muestra entre qué valores se mueve cada departamento, comparado con el país, en {municipal.formas} formas de medir. Si cruza la línea de «igual», o queda a menos de 5 % de ella, no se puede concluir nada.
        </p>
        <div className="grid gap-6 lg:grid-cols-2">
          {([["Municipal o mayor", municipal, "municipal"], ["Nacional o departamental", nacional, "nacional"]] as const).map(([titulo, nivel, cual]) => (
            <div key={cual} className="rounded border border-linea bg-white p-4">
              <p className="mb-3 flex items-baseline justify-between gap-3"><strong className="font-titulo text-xl font-semibold">{titulo}</strong><span className="text-right text-xs text-tenue">Personas por sede,<br />hasta {nivel.radios_km[1]} km</span></p>
              <Rangos filas={porSede(nivel, cual)} centro={50} marcas={VECES} grupos={{ "1": "Más gente por sede que en el país", "0": "Depende de cómo se mida", "-1": "Menos gente por sede que en el país" }} />
              <p className="mt-4 text-sm text-tenue">{firmes(nivel) ? `${firmes(nivel)} de ${departamentos.length} departamentos quedan siempre del mismo lado.` : "Ningún departamento queda siempre del mismo lado. El orden cambia al mover la distancia y la lista de sedes."}</p>
            </div>
          ))}
        </div>
        <ul className="max-w-2xl list-disc space-y-1 pl-5 text-sm text-tenue">
          <li>No sabemos el aforo, las horas ni si una sede se presta. Cada una cuenta como una, y no se puede decir si alcanza.</li>
          <li>Menos gente por sede no quiere decir que quede cerca: a {municipal.radios_km[1]} kilómetros por calle, el {pct(municipal.total.km["10"].pct_sin_sede)} de la gente no tiene ninguna sede municipal.</li>
          <li>«2×» es el doble de gente por sede que en el país. La flecha indica que la barra sigue más allá de 4 veces.</li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2>El baloncesto está concentrado en {lista(junto.departamentos)}</h2>
        <p className="max-w-2xl">Ahí vive el {pct(junto.pct_gente)} de la gente. Se comparan los jugadores que caben a la vez en las canchas dibujadas.</p>
        <ul className="max-w-3xl space-y-2 rounded border border-linea bg-white p-4 text-sm">
          {([["Población", junto.pct_gente, "#87928c"], ["Fútbol y futsal", junto.futbol.pct_capacidad, "#257de0"], ["Baloncesto", junto.baloncesto.pct_capacidad, "#f47230"]] as const).map(([n, v, c]) => (
            <li key={n} className="grid grid-cols-[6.25rem_1fr] items-center gap-3"><span className="text-right">{n}</span>
              <span className="flex items-center gap-2"><span className="h-5 rounded-r" style={{ width: `${v * 0.8}%`, background: c }} /><span className="whitespace-nowrap font-semibold tabular-nums">{pct(v)}</span></span></li>))}
        </ul>
        <p className="max-w-2xl text-sm text-tenue">
          De {junto.sin_deporte} espacios no se sabe el deporte. Aun si todos los de los otros departamentos fueran de baloncesto, estos dos tendrían el {pct(junto.baloncesto.pct_limite)}. Lo que no se puede descartar es que en las ciudades se
          dibujen más las canchas de baloncesto.
        </p>
      </section>

      <section className="space-y-4">
        <h2>{intervencion.canchas} canchas bien ubicadas ayudan, pero no resuelven la falta</h2>
        <p className="max-w-2xl">
          En los puntos donde más rinden, darían un espacio a 2 kilómetros a {entero(intervencion.gana)} personas: el {pct(intervencion.pct)} de quienes hoy no lo tienen. Pesa más cuántos espacios hay que dónde están: si los mismos se repartieran
          al azar entre la gente, quedaría sin uno entre el {pct(azar.azar_rango[0])} y el {pct(azar.azar_rango[1])}; hoy es el {pct(azar.real)}.
        </p>
        <p className="max-w-2xl text-sm text-tenue">El cálculo no sabe si hay terreno, de quién es ni cuánto cuesta. Cuáles son los mejores puntos cambia según el radio y a quién se cuente.</p>
      </section>

      <section className="space-y-4">
        <h2>Lo que estos datos no permiten decir</h2>
        <ul className="max-w-2xl list-disc space-y-2 pl-5">
          <li>Si un espacio está en buen estado, abierto o es gratuito.</li>
          <li>Cuánta gente practica. La distancia mide oportunidad, no práctica.</li>
          <li>Cómo está cada distrito: las fuentes abiertas no coinciden en sus límites.</li>
          <li>Qué departamento tiene peor acceso a sedes nacionales.</li>
        </ul>
        <p className="max-w-2xl">
          Los supuestos, las fuentes y lo que dicen los estudios están en <Link className={ENLACE} href="/metodo">Método</Link>. El detalle por municipio, el mapa y las zonas propuestas son parte del análisis para
          instituciones, que se pide en <Link className={ENLACE} href="/solicitar">Solicitar acceso</Link>. Si conoce una cancha que falta, puede <Link className={ENLACE} href="/aportar">reportarla</Link>.
        </p>
      </section>
    </main>
  );
}
