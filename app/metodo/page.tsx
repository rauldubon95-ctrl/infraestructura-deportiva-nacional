import type { Metadata } from "next";
import Link from "next/link";
import { LISTA_INDES, entero } from "@/lib/datos";
import { mapeo, variantes } from "@/lib/mapeo";
import { sede } from "@/lib/resultados";
import { resumen as universidades } from "@/lib/universidades";
import resumen from "@/public/datos/sv/resumen.json";

export const metadata: Metadata = { title: "Método" };

const { no_se_cuentan: fuera, total, indes, sedes } = resumen;
const ENLACE = "font-medium text-cancha underline underline-offset-2";

const FUENTES = [
  ["Espacios deportivos, lugares poblados y límites", "OpenStreetMap, a través de Overture Maps", "ODbL 1.0", "https://docs.overturemaps.org/attribution/"],
  ["Instalaciones nacionales, con dirección", "INDES, memorando DI-M-189-2019, del 12 de noviembre de 2019", null, LISTA_INDES],
  ["Universidades e institutos superiores, con su matrícula", "Ministerio de Educación, matrícula por institución y sede de 2018", null, "https://transparencia.gob.sv/descarga_archivo.php?id=Mzk2OTM1&inst=396935"],
  ["Deportes con federación o asociación", "INDES, memorias de labores 2014-2019, 2020-2021 y 2021-2022", null, "https://transparencia.gob.sv/descarga_archivo.php?id=NTEyNTEz&inst=512513"],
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

const LEY = "https://transparencia.gob.sv/descarga_archivo.php?id=NTMwNjY4", formas = sede.municipal.formas;
const Doi = ({ id, children }: { id: string; children: React.ReactNode }) => <a className={ENLACE} href={`https://doi.org/${id}`} rel="noopener noreferrer" target="_blank">{children}</a>;

export default function Metodo() {
  return (
    <main className="mx-auto max-w-3xl space-y-10 px-4 py-8 sm:py-12 [&_h2]:mb-3 [&_h2]:font-titulo [&_h2]:text-2xl [&_h2]:font-semibold [&_p]:leading-relaxed [&_section]:space-y-3">
      <section>
        <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Cómo se calcula y qué no se puede concluir</h1>
        <p>
          No encontramos un inventario público con la ubicación de la infraestructura deportiva del país. Por eso partimos de datos abiertos: describen lo que está dibujado en los mapas, no todo lo que existe.
          Los <Link className={ENLACE} href="/resultados">resultados</Link> orientan dónde mirar; no reemplazan un levantamiento en campo.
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
      </section>
      <section>
        <h2>Qué se cuenta</h2>
        <p>
          Canchas, estadios y pistas, cada lugar una sola vez: {entero(total.espacios)} de los {entero(resumen.dibujados)} espacios dibujados. La misma regla vale para el mapa, las cifras y el análisis. No se cuentan:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>{fuera.uso} parques, áreas de juegos infantiles y campos de golf.</li>
          <li>{fuera.acceso} espacios marcados como privados o solo para clientes.</li>
          <li>{fuera.doble} espacios dibujados dos veces: predios que ya tienen sus canchas adentro, y pistas trazadas como anillo y otra vez como relleno. Cuenta la cancha, y en las pistas el anillo.</li>
          <li>{fuera.pieza} partes sueltas de una pista, como los círculos de lanzamiento.</li>
        </ul>
        <p>
          La ficha llama estadio a {total.estadios} espacios: los que OpenStreetMap marca así y los que se llaman «Estadio» aunque estén registrados como cancha. Si solo tienen la marca y miden menos de 1,000 metros cuadrados, no
          se toman como estadio, porque suelen ser canchas mal etiquetadas. Ese límite es nuestro.
        </p>
      </section>
      <section>
        <h2>Nivel de cada espacio</h2>
        <p>
          La etiqueta «estadio» no dice si un lugar sirve a un barrio o a todo el país. Por eso cada espacio lleva un nivel, puesto con reglas escritas, y su ficha dice cuál se le aplicó.
          Poner nivel no agrega ni quita nada del conteo.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Nacional o departamental:</strong> {sedes.nacionales} sedes de una lista hecha a mano, cada una con su fuente. {sedes.por.competencia} son o fueron sede de competencia nacional o internacional, {sedes.por.programa} están en un programa nacional de modernización y {sedes.por.indes} entran solo por estar en la lista del INDES de 2019.</li>
          <li><strong>Municipal:</strong> su nombre dice estadio, polideportivo, complejo deportivo o municipal, y no dice que sea de una colonia, un cantón o una comunidad. Se agregan dos canchas sueltas del INDES.</li>
          <li><strong>Comunitario:</strong> las demás canchas.</li>
          <li><strong>Sin clasificar:</strong> {total.niveles.sin_clasificar} espacios. Son pistas, estadios sin nombre y lugares donde el nombre y el tamaño se contradicen. Con menos de 4,000 metros cuadrados no cabe una cancha de fútbol 11.</li>
        </ul>
        <p>
          La distancia «municipal o mayor» incluye las sedes nacionales. Que el INDES administre un lugar no prueba que sirva a todo un departamento: es un supuesto, y pesa. Sin esas {sedes.por.indes} sedes,
          el viaje promedio a una nacional pasa de {(variantes.nacional.regla_m / 1000).toFixed(1)} a {(variantes.nacional.m.media / 1000).toFixed(1)} kilómetros por calle.
          El municipal cambia menos: si todos los estadios dudosos lo fueran, bajaría de {(variantes.municipal.regla_m / 1000).toFixed(1)} a {(variantes.municipal.m.media / 1000).toFixed(1)}.
        </p>
      </section>
      <section>
        <h2>Instalaciones del INDES</h2>
        <p>
          Vienen de una lista oficial de 2019 con {indes.lista} instalaciones y su dirección. Para ubicarlas buscamos el nombre y las calles en mapas abiertos: {indes.ubicadas} aparecieron, tres de ellas solo con ubicación probable.
          No es un inventario completo de lo público, no dice el estado de cada una y pudo haber cambios desde entonces. Tampoco se suman a los {entero(total.espacios)} espacios: muchas ya están entre ellos.
        </p>
      </section>
      <section>
        <h2>Universidades y deportes</h2>
        <p>
          Las <Link className={ENLACE} href="/universidades">{universidades.sedes} sedes universitarias</Link> salen de la matrícula de 2018 del Ministerio de Educación, que no trae direcciones: las buscamos por nombre en mapas abiertos.
          Una instalación se le atribuye a una sede si está dentro del contorno de su campus. Donde no hay contorno se dice que no se sabe.
        </p>
        <p>
          Los <Link className={ENLACE} href="/deportes">deportes</Link> son los que el INDES nombra en las tablas de presupuesto de tres memorias de labores. Los espacios se cuentan por la etiqueta de OpenStreetMap, así que esas cifras pueden
          diferir un poco de los grupos del mapa, donde «tenis» incluye pádel y «fútbol» incluye futsal.
        </p>
      </section>
      <section>
        <h2>Presión sobre los espacios</h2>
        <p>
          La <a className={ENLACE} href={LEY} rel="noopener noreferrer" target="_blank">Ley General de los Deportes</a> dice que todos los habitantes tienen derecho a practicar deporte sin discriminación (artículo 2) y obliga al
          Órgano Ejecutivo a garantizar el acceso (artículo 3). La carta de la UNESCO de 2015 también lo reconoce como un derecho fundamental. Para ejercerlo hacen falta, como mínimo, un lugar cerca y que ese lugar alcance. El análisis mide esas dos condiciones con radios de 1, 2 y 3 kilómetros por calle.
        </p>
        <p>
          La población de cada celda se reparte entre los espacios que tiene cerca: más para los cercanos y para los que admiten más jugadores. Así se estima cuántas personas
          dependen de cada cancha. Luego se compara con los turnos que caben en una semana: jugadores a la vez, por horas de uso, entre una hora y media por sesión.
        </p>
        <p>
          Las horas de uso, la duración y los jugadores por tipo de cancha son supuestos. Aquí los estadios y las canchas de barrio se miden con la misma regla.
        </p>
        <p>
          Las sedes municipales y nacionales se miden aparte, en carro y a más distancia: 5, 10 y 15 kilómetros por calle las municipales; 25, 50 y 75 las nacionales o departamentales. Como no se sabe
          su aforo, sus horas ni si se prestan, cada sede cuenta como una y el resultado son personas por sede. Se calcula de {formas} formas, cambiando la distancia, cuánto pesa la cercanía, el modo de contar y el criterio
          de qué es una sede. Un territorio solo se señala si sale del mismo lado del promedio del país en las {formas}.
        </p>
      </section>
      <section>
        <h2>Qué dicen los estudios y qué hacemos distinto</h2>
        <p>
          La forma de repartir a la gente se llama 2SFCA. Nació para medir el acceso a la salud y ya se ha usado con instalaciones deportivas en{" "}
          <Doi id="10.1080/11745398.2016.1272059">Gales</Doi> y en <Doi id="10.1007/s12061-022-09436-4">Dongguan, China</Doi>. No es una medición: es un reparto posible.
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Está probada con hospitales, no con canchas.</strong> En Florida, lo que estima se parece a los pacientes que tuvo cada hospital, <Doi id="10.1080/13658816.2020.1811868">con un R² de 0.62</Doi>. No vimos una prueba igual con instalaciones deportivas.</li>
          <li><strong>Los niveles no se suman.</strong> El <Doi id="10.1186/s12939-020-01280-7">método por niveles</Doi> los junta en un solo puntaje. Aquí no, porque una cancha de barrio no reemplaza a un estadio.</li>
          <li><strong>Un solo radio para todos castiga a las afueras de las ciudades</strong>, <Doi id="10.1186/1476-072X-11-50">según un estudio en Australia</Doi>. Por eso también probamos un radio que crece para quien no tiene nada cerca. Esa regla es nuestra.</li>
          <li><strong>Tener un lugar cerca no asegura que se practique.</strong> <Doi id="10.1371/journal.pone.0093059">En Alemania</Doi> la cercanía de un gimnasio se asoció con más deporte solo en chicas de zonas rurales. <Doi id="10.1186/1479-5868-9-90">En Róterdam</Doi> no se asoció, y la cohesión del vecindario sí. No encontramos un estudio de El Salvador.</li>
        </ul>
        <p>De Gales y Dongguan leímos solo el resumen; los demás, completos.</p>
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
        <p>
          Para que el lugar quede exacto, el teléfono busca la mejor señal durante 20 segundos, la marca se puede arrastrar y se pregunta si ya hay un espacio dibujado a 60 metros o menos. Si alguien mide la cancha contando pasos, cada paso se
          toma como 0.75 metros. Es un supuesto, y queda anotado que se midió así.
        </p>
      </section>
      <section>
        <h2>Por qué no basta con metros por habitante</h2>
        <p>
          Garita Palmera, un caserío en la costa de Ahuachapán, sale mejor que el entorno del Estadio Mágico González en metros por habitante. Tiene pocas canchas,
          pero también muy poca gente. El indicador no distingue una cancha de tierra de un estadio ni ve que el resto de la oferta queda lejos.
        </p>
        <p>
          Por eso separamos tres niveles: comunitario, municipal y nacional. A un caserío se le pregunta si tiene cancha propia y a qué distancia
          quedan las demás, no por qué no tiene un estadio nacional.
        </p>
      </section>
      <section>
        <h2>Límites</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>OpenStreetMap lo dibujan personas voluntarias y no cubre todo por igual. De {mapeo.referencia} canchas y estadios que conoce otra fuente, el {Math.round(mapeo.coinciden["150"].pct)} % está dibujado. Un vacío en el mapa no prueba que falte una cancha.</li>
          <li>El nivel sale sobre todo del nombre. No dice cuánta gente cabe, si tiene graderías ni en qué estado está.</li>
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
