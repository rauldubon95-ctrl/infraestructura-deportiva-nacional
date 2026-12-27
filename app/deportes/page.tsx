import type { Metadata } from "next";
import Link from "next/link";
import { entero } from "@/lib/datos";
import json from "@/public/datos/sv/deportes.json";

export const metadata: Metadata = { title: "Deportes", description: "Los deportes que registra el INDES en El Salvador, dónde se pueden practicar según el mapa y los hechos que marcaron su historia." };

type Deporte = { id: string; deporte: string; adaptado: boolean; donde: string; nota: string | null; espacios: number | null; departamentos: number | null; sueltos: number | null; memorias: string[] };
const datos = json as { total_departamentos: number; sin_deporte: number; espacios: number; piscinas: { dibujadas: number; de_25_m: number }; deportes: Deporte[]; historia: { ano: string; fecha: string; hecho: string; detalle: string; fuente: string; enlace: string }[] };
const ENLACE = "font-medium text-cancha underline underline-offset-2";
const MEMORIAS = [
  ["2014-2019", "https://transparencia.gob.sv/descarga_archivo.php?id=MzE5NDI1&inst=319425"],
  ["2020-2021", "https://transparencia.gob.sv/descarga_archivo.php?id=NDUyMjU4&inst=452258"],
  ["2021-2022", "https://transparencia.gob.sv/descarga_archivo.php?id=NTEyNTEz&inst=512513"],
] as const;

const medidos = datos.deportes.filter((d) => d.espacios != null).sort((a, b) => b.espacios! - a.espacios!), maximo = medidos[0].espacios!;
const conEspacio = medidos.filter((d) => d.espacios! > 0), enTodos = medidos.filter((d) => d.departamentos === datos.total_departamentos), ninguno = medidos.filter((d) => !d.espacios);
const resto = datos.deportes.filter((d) => d.espacios == null);
const lugares = [...new Set(resto.map((d) => d.donde))].sort((a, b) => resto.filter((d) => d.donde === b).length - resto.filter((d) => d.donde === a).length);
const juntar = (l: string[]) => l.length < 2 ? l.join() : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`;
const minuscula = (s: string) => s[0].toLowerCase() + s.slice(1);

export default function PaginaDeportes() {
  return (
    <main className="mx-auto max-w-5xl space-y-12 px-4 py-8 sm:py-12">
      <section className="space-y-4">
        <h1 className="max-w-3xl font-titulo text-4xl font-bold leading-tight sm:text-5xl">
          El INDES registra {datos.deportes.length} deportes. De los {medidos.length} que el mapa puede contar, solo {juntar(enTodos.map((d) => minuscula(d.deporte)))} tienen espacios en todos los departamentos
        </h1>
        <p className="max-w-2xl text-tenue">
          La lista sale de las tablas de presupuesto de federaciones y asociaciones de tres memorias de labores del Instituto Nacional de los Deportes. Se cruzó con los {entero(datos.espacios)} espacios que se cuentan en el mapa.
          De los otros {resto.length} deportes no se sabe cuántos lugares hay.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="font-titulo text-2xl font-semibold">Deportes de cancha y pista: cuántos espacios hay</h2>
        <ul className="max-w-3xl space-y-2">
          {medidos.map((d) => (
            <li key={d.id} className="grid grid-cols-[8.5rem_1fr] items-center gap-3 text-sm">
              <span className="text-right leading-tight">{d.deporte}</span>
              <span className="flex items-center gap-2">
                {d.espacios! > 0 && <span className="h-5 min-w-0.5 shrink-0 rounded-r bg-[#257de0]" style={{ width: `${(d.espacios! / maximo) * 36}%` }} />}
                <span className={d.espacios ? "" : "text-tenue"}>{d.espacios ? <><strong className="font-semibold tabular-nums">{entero(d.espacios)}</strong> en {d.departamentos} {d.departamentos === 1 ? "departamento" : "departamentos"}</> : "Ninguno dibujado"}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="max-w-3xl text-sm text-tenue">
          Se cuenta la etiqueta que trae OpenStreetMap; {datos.sin_deporte} espacios no dicen de qué deporte son. Un espacio con varios deportes cuenta en cada uno. Que {juntar(ninguno.map((d) => minuscula(d.deporte)))} salgan sin ninguno
          no prueba que no haya: se pueden jugar en una cancha registrada con otro deporte.
        </p>
        <p className="max-w-3xl text-sm text-tenue">Fuera del fútbol, el baloncesto y el tenis, los otros {conEspacio.length - 3} suman pocas canchas. Si usted conoce una, <Link className={ENLACE} href="/aportar">regístrela</Link>.</p>
      </section>

      <section className="space-y-4">
        <h2 className="font-titulo text-2xl font-semibold">Los otros {resto.length}: no sabemos cuántos lugares hay</h2>
        <p className="max-w-3xl">Se practican en gimnasios, piscinas, instalaciones especiales o al aire libre, o en canchas que el mapa no distingue. El mapa abierto trae pocos de esos lugares, y sin decir para qué deporte sirven. Aquí «sin dato» no es cero.</p>
        <p className="max-w-3xl">
          Las piscinas son un ejemplo: hay {datos.piscinas.dibujadas} dibujadas en el país y {datos.piscinas.de_25_m} miden unos 25 metros de largo o más, lo mínimo para una piscina corta de competencia. Pero el mapa casi nunca dice si son de un complejo deportivo, de un hotel, de un
          turicentro o de una casa, así que no se pueden contar como piscinas para natación.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {lugares.map((l) => (
            <div key={l} className="rounded border border-linea bg-white p-4">
              <h3 className="font-titulo text-lg font-semibold">{l}</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {resto.filter((d) => d.donde === l).map((d) => (
                  <li key={d.id}>{d.deporte}{d.adaptado && <span className="ml-2 rounded bg-cancha-claro px-1.5 py-0.5 text-xs font-medium text-cancha">Adaptado</span>}
                    {(d.nota || d.sueltos) && <span className="block text-xs text-tenue">{d.nota && `${d.nota}. `}{d.sueltos && `El mapa trae ${d.sueltos}, sin que sea un conteo completo.`}</span>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="max-w-3xl text-sm text-tenue">El tipo de lugar es una clasificación nuestra, según dónde se practica normalmente cada deporte. «Adaptado» son los que el INDES lista entre los de personas con discapacidad.</p>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Qué dicen y qué no dicen esas listas</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Las memorias consultadas son {MEMORIAS.map(([m, u], i) => <span key={m}>{i > 0 && (i === MEMORIAS.length - 1 ? " y " : ", ")}<a className={ENLACE} href={u} target="_blank" rel="noreferrer">{m}</a></span>)}. Son tablas del presupuesto que el INDES entregó: que un deporte falte un año no prueba que dejó de practicarse.</li>
          <li>El fútbol aparece en la primera y no tiene renglón propio en las otras dos. No sabemos por qué.</li>
          <li>También figuran entidades que reúnen varios deportes, como el Comité Olímpico, el Paralímpico, Olimpiadas Especiales y las asociaciones de personas sordas, con discapacidad intelectual o con parálisis cerebral. No se cuentan como un deporte.</li>
          <li>De tres siglas de la lista (ADUSAL, ASDEPORTE y ADBRUJOS) no encontramos el significado y quedaron fuera.</li>
          <li>La memoria 2023-2024 habla de 46 federaciones y 52 asociaciones reconocidas, pero no trae sus nombres.</li>
        </ul>
      </section>

      <section className="max-w-3xl space-y-4">
        <h2 className="font-titulo text-2xl font-semibold">Hechos que marcaron la infraestructura deportiva</h2>
        <p className="text-tenue">Solo están los que pudimos leer en un documento o en la prensa. No es una historia completa del deporte salvadoreño.</p>
        <ol className="space-y-6 border-l-2 border-linea pl-5">
          {datos.historia.map((h) => (
            <li key={h.ano + h.hecho} className="relative">
              <span aria-hidden className="absolute -left-[1.72rem] top-1.5 size-3 rounded-full border-2 border-fondo bg-cancha" />
              <p className="text-sm font-semibold text-cancha">{h.fecha}</p>
              <h3 className="font-titulo text-xl font-semibold leading-tight">{h.hecho}</h3>
              <p className="mt-1">{h.detalle}</p>
              <p className="mt-1 text-sm text-tenue"><a className="underline underline-offset-2 hover:text-cancha" href={h.enlace} target="_blank" rel="noreferrer">{h.fuente}</a></p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
