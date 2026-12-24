import type { Metadata } from "next";
import { entero } from "@/lib/datos";
import resumen from "@/public/datos/sv/resumen.json";

export const metadata: Metadata = { title: "Método" };

const ENLACE = "font-medium text-cancha underline underline-offset-2";

const FUENTES = [
  ["Espacios deportivos, lugares poblados y límites", "OpenStreetMap, a través de Overture Maps", "ODbL 1.0", "https://docs.overturemaps.org/attribution/"],
  ["Canchas por verificar y señal de cobertura", "Meta, a través de Overture Maps", "CDLA-Permissive-2.0", "https://docs.overturemaps.org/attribution/"],
  ["Población en cuadrícula", "HRSL, de Meta y CIESIN", "CC BY", "https://data.humdata.org/dataset/el-salvador-high-resolution-population-density-maps-demographic-estimates"],
];

const { cobertura, no_cuentan, total } = resumen;

export default function Metodo() {
  return (
    <main className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:py-12 [&_h2]:mb-3 [&_h2]:font-titulo [&_h2]:text-2xl [&_h2]:font-semibold [&_p]:leading-relaxed [&_section]:space-y-3">
      <section>
        <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Cómo se calcula y qué no se puede concluir</h1>
        <p>
          No encontramos un inventario público con la ubicación de la infraestructura deportiva del país. Esta primera versión parte de datos abiertos
          para mostrar qué se podría estudiar. Sus resultados orientan dónde mirar; no reemplazan un levantamiento en campo.
        </p>
      </section>
      <section>
        <h2>Distancia</h2>
        <p>
          Se mide en línea recta desde cada celda habitada de unos 30 metros hasta el espacio más cercano, y se agrupa en celdas de 500 metros. El camino real
          siempre es igual o más largo. El siguiente paso es medir por la red de calles.
        </p>
        <p>Cuentan canchas, estadios y pistas. Los parques, campos recreativos y campos de golf se ven en el mapa, pero no entran en el cálculo.</p>
        <p>
          Un estadio con su cancha dibujada adentro cuenta una vez: se usa la cancha y su contorno queda como referencia. Con esa regla salieron {no_cuentan.predio} predios, {no_cuentan.repetido} dibujos
          repetidos y {no_cuentan.pieza} piezas sueltas, como un foso de salto. Quedan {entero(total.espacios)} espacios.
        </p>
      </section>
      <section>
        <h2>Nivel de cada espacio</h2>
        <p>OpenStreetMap no dice de qué nivel es una cancha. Lo deducimos con reglas escritas, y la ficha de cada espacio muestra cuál se usó:</p>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Nacional o departamental:</strong> está en una lista de sedes nacionales, de estadios que reciben o recibieron primera división, de los Juegos Centroamericanos y del Caribe de 2023 o de los programas de remodelación del INDES, con enlace a la fuente. Es una lista parcial: no encontramos el inventario oficial.</li>
          <li><strong>Municipal:</strong> su nombre dice estadio, polideportivo, complejo deportivo, parque de pelota o municipal, y su tamaño concuerda.</li>
          <li><strong>Comunitario:</strong> las demás canchas. Es por descarte: nada en los datos indica un nivel mayor.</li>
          <li><strong>Sin clasificar:</strong> las señales no alcanzan o se contradicen. Son {total.niveles.sin_clasificar}, la mayoría pistas sueltas y espacios marcados como estadio sin un nombre que lo confirme.</li>
        </ul>
        <p>Que el nombre refleje la función es un supuesto. Una visita en campo pesa más que cualquiera de estas reglas.</p>
      </section>
      <section>
        <h2>Presión sobre los espacios</h2>
        <p>
          La carta de la UNESCO sobre educación física, actividad física y deporte (2015) reconoce la práctica como un derecho fundamental para todos. Para ejercerlo
          hacen falta, como mínimo, un lugar cerca y que ese lugar alcance. El análisis mide esas dos condiciones con radios de 1, 2 y 3 kilómetros.
        </p>
        <p>
          La población de cada celda se reparte entre los espacios que tiene cerca: más para los cercanos y para los que admiten más jugadores. Así se estima cuántas personas
          dependen de cada cancha. Luego se compara con los turnos que caben en una semana: jugadores a la vez, por horas de uso, entre una hora y media por sesión.
        </p>
        <p>
          Las horas de uso, la duración y los jugadores por tipo de cancha son supuestos. Se dejaron fuera los espacios marcados como privados y los dibujados dos veces.
          Horas y jugadores se reemplazarán por lo que se mida en campo.
        </p>
      </section>
      <section>
        <h2>Lo que aporta la gente</h2>
        <p>
          El formulario pregunta dónde se practica, qué deporte y cuántas personas llegan. El equipo revisa cada aporte antes de usarlo. Las asistencias por semana son
          las personas de un día normal por los días de uso: quien va tres veces cuenta tres. Son cálculos de quienes practican ahí, no conteos, y se muestran aparte de las cifras del modelo.
        </p>
      </section>
      <section>
        <h2>Por qué no basta con metros por habitante</h2>
        <p>
          Garita Palmera, un caserío en la costa de Ahuachapán, sale mejor que el entorno del Estadio Mágico González en metros por habitante. Tiene pocas canchas,
          pero también muy poca gente. El indicador no distingue una cancha de tierra de un estadio ni ve que el resto de la oferta queda lejos.
        </p>
        <p>
          Por eso el modelo que sigue separa tres niveles: comunitario, municipal y nacional. A un caserío se le pregunta si tiene cancha propia y a qué distancia
          quedan las demás, no por qué no tiene un estadio nacional.
        </p>
      </section>
      <section>
        <h2>Límites</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>OpenStreetMap lo dibujan personas voluntarias. De {cobertura.lugares} canchas y estadios que menciona otra fuente, el {cobertura.pct} % está dibujado (entre {cobertura.desde} % y {cobertura.hasta} % por el tamaño de la muestra). Un vacío en el mapa no prueba que falte una cancha.</li>
          <li>Pueden faltar gimnasios techados: aquí se leen los terrenos deportivos dibujados, no los edificios. Entre las sedes nacionales falta, por ejemplo, el Palacio de los Deportes.</li>
          <li>De {entero(total.en_centro_educativo.escuela + total.en_centro_educativo.universidad)} espacios dentro de escuelas y universidades no se sabe si abren al público. Se cuentan como abiertos.</li>
          <li>El polígono no dice si el espacio está abierto, en buen estado o si es gratuito.</li>
          <li>Cuántas personas hay en cada departamento sale del censo de 2024. Dónde viven dentro de él es una estimación de la cuadrícula HRSL. Los departamentos suman 5,922,921 y el total nacional publicado es 6,029,976. La diferencia podría ser población que el censo no ubicó en ningún departamento; falta confirmarlo.</li>
          <li>Los límites departamentales son provisionales. No se publican cifras por distrito porque las fuentes abiertas no coinciden entre sí.</li>
          <li>La distancia mide oportunidad de practicar. No mide cuánta gente practica.</li>
        </ul>
      </section>
      <section>
        <h2>Fuentes y licencias</h2>
        <ul className="divide-y divide-linea rounded border border-linea bg-white">
          {FUENTES.map(([que, quien, licencia, url]) => (
            <li key={que} className="p-4">
              <p className="font-semibold">{que}</p>
              <p className="text-sm text-tenue">{quien}. Licencia {licencia}. <a className={ENLACE} href={url} rel="noopener noreferrer" target="_blank">Ver la fuente</a></p>
            </li>
          ))}
        </ul>
        <p>
          Las capas que se descargan de este mapa derivan de OpenStreetMap y se comparten con la misma licencia,{" "}
          <a className={ENLACE} href="https://opendatacommons.org/licenses/odbl/1-0/" rel="noopener noreferrer" target="_blank">ODbL 1.0</a>: puede usarlas si cita la fuente y comparte igual lo que derive de ellas.
        </p>
      </section>
    </main>
  );
}
