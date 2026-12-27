import type { Metadata } from "next";
import Link from "next/link";
import { entero } from "@/lib/datos";
import { mapeo } from "@/lib/mapeo";
import { resumen as universidades } from "@/lib/universidades";
import resumen from "@/public/datos/sv/resumen.json";

export const metadata: Metadata = { title: "Propósito", description: "Para qué existe ONID, a quién le sirve, qué aporta y qué no puede decir." };

const ENLACE = "font-medium text-cancha underline underline-offset-2", t = resumen.total;
const LEY = "https://transparencia.gob.sv/descarga_archivo.php?id=NTMwNjY4&inst=530668";

const PARA_QUIEN = [
  ["Quien practica deporte", "Busca su cantón o su colonia, ve qué hay cerca y cuenta lo que el mapa no sabe: cuánta gente llega, en qué estado está y qué lo impide.", "/", "Abrir el mapa"],
  ["Municipalidades e instituciones públicas", "Ven dónde vive más gente por cada espacio, qué tan lejos queda la sede más cercana y dónde un espacio nuevo daría acceso a más personas.", "/resultados", "Ver los resultados"],
  ["Federaciones, universidades y organizaciones", "Comparan su deporte o su sede con el resto del país y corrigen lo que falta de sus propias instalaciones.", "/deportes", "Ver los deportes"],
  ["Quien investiga o informa", "Descarga los datos y lee cómo se hizo cada cálculo, con sus supuestos y sus límites.", "/metodo", "Leer el método"],
] as const;

const BUSCA = [
  ["Que se sepa qué hay", "No encontramos un inventario público con la ubicación de la infraestructura deportiva del país. Este empieza con datos abiertos y se corrige con lo que aporta la gente."],
  ["Que se discuta con números revisables", "Cada cifra dice de dónde sale, qué supone y qué no permite concluir. Si un dato falta, se escribe «sin dato», no cero."],
  ["Que la distancia y la cantidad de gente cuenten", "Contar canchas no basta. Una cancha para 500 personas y otra para 20,000 no son lo mismo, ni lo es tenerla a la vuelta o a diez kilómetros."],
  ["Que entren todos los departamentos y todos los deportes", "Los datos cubren los catorce departamentos y se separan por deporte y por nivel, del comunitario al nacional. Donde no se sabe, se dice."],
] as const;

export default function Proposito() {
  return (
    <main className="mx-auto max-w-4xl space-y-12 px-4 py-8 sm:py-12">
      <section className="space-y-4">
        <h1 className="max-w-3xl font-titulo text-4xl font-bold leading-tight sm:text-5xl">Para que decidir dónde hace falta una cancha no dependa de la intuición</h1>
        <p className="max-w-2xl text-lg">
          La <a className={ENLACE} href={LEY} target="_blank" rel="noreferrer">Ley General de los Deportes</a> dice que todos los habitantes tienen derecho a practicar deporte sin discriminación. Para ejercerlo hace falta, como mínimo, un lugar
          cerca y que ese lugar alcance. ONID junta en un mapa abierto los datos que permiten revisar esas dos cosas.
        </p>
      </section>

      <section aria-label="ONID en cifras">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded border border-linea bg-linea sm:grid-cols-4">
          {([[entero(t.espacios), "espacios deportivos contados"], [entero(t.habitantes), "habitantes ubicados, Censo 2024"], [`${entero(resumen.indes.ubicadas)} de ${resumen.indes.lista}`, "instalaciones del INDES ubicadas"], [`${universidades.por_situacion.con_instalaciones.sedes} de ${universidades.sedes}`, "sedes universitarias con instalaciones dibujadas"]] as const).map(([n, que]) => (
            <div key={que} className="flex flex-col-reverse justify-end bg-white p-4"><dt className="text-sm leading-snug text-tenue">{que}</dt><dd className="font-titulo text-3xl font-bold">{n}</dd></div>
          ))}
        </dl>
      </section>

      <section className="space-y-4">
        <h2 className="font-titulo text-2xl font-semibold">Qué busca</h2>
        <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{BUSCA.map(([que, texto]) => <li key={que}><h3 className="font-semibold">{que}</h3><p className="mt-1 text-tenue">{texto}</p></li>)}</ul>
      </section>

      <section className="space-y-4">
        <h2 className="font-titulo text-2xl font-semibold">A quién le sirve</h2>
        <ul className="divide-y divide-linea rounded border border-linea bg-white">
          {PARA_QUIEN.map(([quien, que, ruta, accion]) => (
            <li key={quien} className="grid gap-2 p-4 sm:grid-cols-[13rem_1fr_auto] sm:items-center sm:gap-6"><h3 className="font-semibold">{quien}</h3><p>{que}</p><Link className={`${ENLACE} whitespace-nowrap`} href={ruta}>{accion}</Link></li>
          ))}
        </ul>
      </section>

      <section className="max-w-3xl space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Lo que todavía no puede decir</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>Si una zona vacía no tiene canchas o nadie las ha dibujado. De {mapeo.referencia} canchas y estadios que conoce otra fuente, {Math.round(mapeo.coinciden["150"].pct)} de cada 100 están en el mapa.</li>
          <li>Si un lugar está abierto, en buen estado o si es seguro. Eso solo se sabe yendo o preguntando.</li>
          <li>Cuánta gente practica. La distancia mide la oportunidad, no la práctica.</li>
          <li>Cuántas piscinas y gimnasios sirven para hacer deporte: el mapa abierto trae piscinas de hoteles y de casas sin distinguirlas, y pocos gimnasios.</li>
        </ul>
      </section>

      <section className="space-y-3 rounded bg-cancha p-6 text-white">
        <h2 className="font-titulo text-3xl font-bold leading-tight">El mapa mejora con quien conoce el lugar</h2>
        <p className="max-w-2xl">Puede marcar una cancha, contar sus medidas con pasos y decir cuánta gente la usa. No se pide su nombre.</p>
        <Link href="/aportar" className="inline-flex min-h-12 items-center rounded bg-white px-5 font-semibold text-cancha hover:bg-cancha-claro">Registrar un lugar</Link>
      </section>
    </main>
  );
}
