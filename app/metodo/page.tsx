import type { Metadata } from "next";
import { mapeo } from "@/lib/mapeo";

export const metadata: Metadata = { title: "Método" };

const ENLACE = "font-medium text-cancha underline underline-offset-2";

const FUENTES = [
  ["Espacios deportivos, lugares poblados y límites", "OpenStreetMap, a través de Overture Maps", "ODbL 1.0", "https://docs.overturemaps.org/attribution/"],
  ["Red de calles y paradas de bus", "OpenStreetMap, a través de Overture Maps", "ODbL 1.0", "https://docs.overturemaps.org/attribution/"],
  ["Población, hogares con vehículo y lugar de trabajo", "Censo de Población y Vivienda 2024, Banco Central de Reserva", null, "https://censo2024.bcr.gob.sv/"],
  ["Calles lentas en hora pico y ejes con rutas de bus", "Geoportal de la OPAMSS, con datos del Ministerio de Obras Públicas", null, "https://geovisor.opamss.org.sv/server/rest/services/Transporte_y_Movilidad/MapServer"],
  ["Rutas de bus: unidades de 2019", "Viceministerio de Transporte, respuesta 207-2019", null, "https://transparencia.gob.sv/descarga_archivo.php?id=MzU2NDA5&inst=356409"],
  ["Rutas de bus: frecuencia de 2026", "Viceministerio de Transporte, respuesta 10-2026", null, "https://transparencia.gob.sv/descarga_archivo.php?id=NjU3MzM2&inst=657336"],
  ["Autobuses y microbuses inscritos", "Viceministerio de Transporte, padrón del 16 de abril de 2026", null, "https://transparencia.gob.sv/descarga_archivo.php?id=NjU1MDg3&inst=655087"],
  ["Población en cuadrícula", "HRSL, de Meta y CIESIN", "CC BY", "https://data.humdata.org/dataset/el-salvador-high-resolution-population-density-maps-demographic-estimates"],
  ["Edificios, para ubicar mejor a la población", "OpenStreetMap, Google y Microsoft, a través de Overture Maps", "ODbL 1.0", "https://docs.overturemaps.org/attribution/"],
  ["Lugares deportivos por verificar", "Overture Maps, tema Places", "según su proveedor", "https://docs.overturemaps.org/attribution/"],
  ["Imagen satelital de 2016", "EOxCloudless, de EOX, con datos Copernicus Sentinel modificados", "CC BY 4.0", "https://cloudless.eox.at/documentation/license"],
] as const;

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
        <h2>Población</h2>
        <p>
          Es la del Censo 2024 en cada uno de los 44 municipios. Como el censo no dice en qué punto vive la gente, dentro de cada municipio se reparte con una cuadrícula
          y con los edificios que se ven en imágenes de satélite. Comparado con el censo en 63 distritos, el error típico de ese reparto es de 9 %. El total es 5,922,921 y no 6,029,976 porque el censo publica 107,055 personas en el grupo «No especificado», sin departamento.
        </p>
      </section>
      <section>
        <h2>Distancia</h2>
        <p>
          En el mapa público y en las cifras por departamento se mide en línea recta, desde cada celda habitada hasta el espacio más cercano, y se agrupa en celdas de 500 metros.
          El camino real siempre es igual o más largo: por calle, el promedio nacional pasa de 1.6 a 2.5 kilómetros.
        </p>
        <p>
          El análisis para instituciones ya mide por la red de calles y traza el camino. A pie supone 4.5 kilómetros por hora y que se puede entrar al espacio desde cualquier calle
          pegada a él. En carro usa velocidades supuestas por tipo de vía, sin tráfico. No dice si el camino es seguro.
        </p>
        <p>
          Los minutos en bus que muestra la vista institucional son un escenario que la persona ajusta, no una medición: los recorridos no están publicados en mapa y la frecuencia solo se conoce para rutas
          urbanas del área metropolitana.
        </p>
        <p>
          La demora por tráfico se calcula solo en el área metropolitana de San Salvador y solo donde llega el mapa oficial de calles lentas en hora pico. Ese mapa no indica su
          fecha. En las demás calles se deja la velocidad sin tráfico, así que la demora real es probablemente mayor.
        </p>
        <p>
          Las rutas, sus unidades y su frecuencia vienen de respuestas del Viceministerio de Transporte a solicitudes de información, de 2019 y 2026. Los buses por departamento salen
          de sus padrones, que dicen dónde está inscrito el vehículo y no dónde trabaja. Con estos datos no se puede saber qué rutas se redujeron.
        </p>
        <p>Cuentan canchas, estadios y pistas. Los parques, campos recreativos y campos de golf se ven en el mapa, pero no entran en el cálculo.</p>
      </section>
      <section>
        <h2>Presión sobre los espacios</h2>
        <p>
          La carta de la UNESCO sobre educación física, actividad física y deporte (2015) reconoce la práctica como un derecho fundamental para todos. Para ejercerlo
          hacen falta, como mínimo, un lugar cerca y que ese lugar alcance. El análisis mide esas dos condiciones con radios de 1, 2 y 3 kilómetros por calle.
        </p>
        <p>
          La población de cada celda se reparte entre los espacios que tiene cerca: más para los cercanos y para los que admiten más jugadores. Así se estima cuántas personas
          dependen de cada cancha. Luego se compara con los turnos que caben en una semana: jugadores a la vez, por horas de uso, entre una hora y media por sesión.
        </p>
        <p>
          Las horas de uso, la duración y los jugadores por tipo de cancha son supuestos. Se dejaron fuera los espacios marcados como privados y los dibujados dos veces.
        </p>
      </section>
      <section>
        <h2>Zonas donde rendiría más una cancha</h2>
        <p>
          El programa busca el punto que daría un espacio cerca a más personas que hoy no lo tienen, lo aparta y repite con las que quedan. Es dónde ir a mirar primero.
          No sabe si hay terreno, de quién es ni cuánto cuesta.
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
          <li>OpenStreetMap lo dibujan personas voluntarias y no cubre todo por igual. De {mapeo.referencia} canchas y estadios que conoce otra fuente, el {Math.round(mapeo.coinciden["150"].pct)} % está dibujado. Un vacío en el mapa no prueba que falte una cancha.</li>
          <li>La categoría «estadio» no es confiable todavía. OpenStreetMap marca 70, pero otros 43 espacios llamados «Estadio» están registrados como cancha o pista, así que la distancia al estadio más cercano puede salir mayor que la real.</li>
          <li>Una cancha dibujada dentro de un estadio cuenta como dos espacios. Pasa en el 4.3 % de los casos e infla los metros cuadrados un 5.1 %.</li>
          <li>El polígono no dice si el espacio está abierto, en buen estado o si es gratuito.</li>
          <li>Dentro de cada municipio, dónde vive la gente es una estimación. El total del municipio sí es el del censo.</li>
          <li>Las calles y veredas sin mapear alargan el camino calculado, sobre todo en lo rural.</li>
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
              <p className="text-sm text-tenue">{quien}. {licencia ? `Licencia ${licencia}.` : "Los archivos no indican licencia."} <a className={ENLACE} href={url} rel="noopener noreferrer" target="_blank">Ver la fuente</a></p>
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
