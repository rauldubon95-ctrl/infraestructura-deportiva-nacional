import { type Deporte, TRAMOS_PRESION, alcanza, aprox, colorPresion } from "./presion";
import { TRAMOS, distancia, entero } from "./datos";
import type { NivelSede } from "./sedes";
import { duracion, minutosAPie } from "./traslado";

/** Lo que se puede pintar sobre el territorio. Uno a la vez: dos colores encimados no se leen. */
export type Tema = "presion" | "sedes-municipal" | "sedes-nacional" | "patron" | "pie" | "municipal" | "nacional" | "indes" | "demora" | "vehiculo" | "cruce" | "nada";
/** Lo que se puede encimar sobre el tema */
export type Encima = "satelite" | "espacios" | "sedes" | "indes" | "candidatos" | "zonas" | "trabajo" | "paradas" | "ejes" | "pico";
/** Lo que solo existe para el área metropolitana de San Salvador, y dónde mirarlo */
export const SOLO_AMSS: ReadonlySet<Tema | Encima> = new Set(["demora", "ejes", "pico"]);
export const AMSS = { lat: 13.7, lng: -89.24, zoom: 11.5 };

type Escalon = { hasta: number; texto: string; color: string };
type Definicion = {
  nombre: string; pregunta: string; nota: string; fuente: string;
  /** `km`: lo que se camina hasta un espacio. `kmSede`: lo que se viaja en carro hasta una sede de cada nivel. */
  columnas: (d: Deporte, km: number, kmSede: Record<NivelSede, number>) => string[];
  tramos: Escalon[];
  color: (v: (number | null)[], horas: number) => string;
  leer: (v: (number | null)[], horas: number) => string;
};

export const SIN_DATO = "#c9cfcb";
const enTramo = (t: Escalon[], v: number | null) => (v == null ? SIN_DATO : t.find((x) => v < x.hasta)!.color);

/** Personas por cada sede. Los cortes van alrededor del promedio del país: cerca de 57,500 en la municipal y 131,600 en la nacional */
const tramosSede = (a: string, b: string, c: string, cortes: [number, number, number]): Escalon[] => [
  { hasta: cortes[0], texto: `Menos de ${a}`, color: "#ece6fa" }, { hasta: cortes[1], texto: `${a} a ${b}`, color: "#cdbff0" }, { hasta: cortes[2], texto: `${b} a ${c}`, color: "#a48ee0" },
  { hasta: 1e12, texto: `Más de ${c}`, color: "#6f51bf" }, { hasta: Infinity, texto: "Ninguna a su alcance", color: "#3a1f78" },
];
const TRAMOS_SEDE: Record<NivelSede, Escalon[]> = { municipal: tramosSede("30,000", "60,000", "120,000", [3e4, 6e4, 12e4]), nacional: tramosSede("65,000", "130,000", "260,000", [65e3, 13e4, 26e4]) };
/** La celda guarda sedes por cada 100,000 habitantes; cero es «ninguna» */
const porSede = (v: number) => (v === 0 ? 1e13 : 1e5 / v);
const temaSede = (n: NivelSede, nombre: string, una: string, fuente: string): Definicion => ({
  nombre, pregunta: `Personas por cada ${una} a su alcance, por calle`,
  nota: "Una sede que queda lejos cuenta menos. No se sabe el aforo ni si se presta. La distancia se elige en «Presión».", fuente,
  columnas: (_, __, kmSede) => [`${n}-${kmSede[n]}`], tramos: TRAMOS_SEDE[n], color: ([v]) => (v == null ? SIN_DATO : enTramo(TRAMOS_SEDE[n], porSede(v))),
  leer: ([v]) => (v == null ? "Sin dato" : v === 0 ? `Ninguna ${una} a su alcance` : porSede(v) >= 1e6 ? `Una ${una} por cada ${aprox(porSede(v))} personas` : `Una ${una} por cada ${entero(Math.round(porSede(v) / 1000) * 1000)} personas`),
});

const TRAMOS_CARRO: Escalon[] = [
  { hasta: 10, texto: "Menos de 10 min", color: "#ece6fa" }, { hasta: 20, texto: "10 a 20 min", color: "#cdbff0" }, { hasta: 30, texto: "20 a 30 min", color: "#a48ee0" },
  { hasta: 45, texto: "30 a 45 min", color: "#6f51bf" }, { hasta: Infinity, texto: "Más de 45 min", color: "#3a1f78" },
];
const TRAMOS_VEHICULO: Escalon[] = [
  { hasta: 45, texto: "Menos de 45 %", color: "#e0f2ef" }, { hasta: 55, texto: "45 a 55 %", color: "#a6d8d0" }, { hasta: 65, texto: "55 a 65 %", color: "#5fb3a9" },
  { hasta: 75, texto: "65 a 75 %", color: "#24807a" }, { hasta: Infinity, texto: "75 % o más", color: "#0b4a4a" },
];

const TRAMOS_DEMORA: Escalon[] = [
  { hasta: 1, texto: "Menos de 1 min", color: "#fbeecb" }, { hasta: 3, texto: "1 a 3 min", color: "#f0c777" }, { hasta: 5, texto: "3 a 5 min", color: "#d6943a" },
  { hasta: 10, texto: "5 a 10 min", color: "#a05a17" }, { hasta: Infinity, texto: "10 min o más", color: "#562a09" },
];
/** Colores y clases del Mapa 11 de la OPAMSS, tal como los dibuja su servicio */
export const CLASES_EJES = [["#8959fc", "0 a 10 rutas"], ["#a7a7a7", "10 a 20 rutas"], ["#73c14c", "20 a 30 rutas"], ["#fce05d", "30 a 40 rutas"], ["#fe6a5d", "40 a 50 rutas"]] as const;

/** Tres clases, con el centro neutro: lo que no se distingue del azar no lleva color */
const TRAMOS_PATRON: Escalon[] = [
  { hasta: -1 / 3, texto: "Falta menos de lo esperable", color: "#2a8c82" }, { hasta: 1 / 3, texto: "Sin diferencia clara", color: "#d9d6cc" }, { hasta: Infinity, texto: "Falta más de lo esperable", color: "#a8431a" },
];

/** Cruce: columnas = distancia a pie; filas = hogares sin carro ni moto en el municipio */
export const CRUCE = {
  cortesDistancia: [1000, 3000], cortesVehiculo: [55, 65],
  distancia: ["Menos de 1 km", "1 a 3 km", "Más de 3 km"], vehiculo: ["Menos de 55 %", "55 a 65 %", "65 % o más"],
  colores: [["#e8e8e8", "#dfb0d6", "#be64ac"], ["#ace4e4", "#a5add3", "#8c62aa"], ["#5ac8c8", "#5698b9", "#3b4994"]],
};
const clase = (v: number, cortes: number[]) => (v < cortes[0] ? 0 : v < cortes[1] ? 1 : 2);

const queda = (v: number | null, que: string) => (v == null ? "Sin ruta mapeada" : `${distancia(v)} a pie hasta ${que} (${duracion(minutosAPie(v))})`);
const vehiculos = (v: number | null) => (v == null ? "Sin dato de vehículos" : `${v.toFixed(0)} % de hogares sin carro ni moto en el municipio`);

export const TEMAS: Record<Tema, Definicion> = {
  presion: {
    nombre: "Presión sobre los espacios", pregunta: "De cada 100 personas, cuántas podrían practicar una vez por semana",
    nota: "Depende de las horas de uso que elija.", fuente: "Censo 2024, OpenStreetMap; capacidad supuesta",
    columnas: (d, km) => [`${d}-${km}`], tramos: TRAMOS_PRESION,
    color: ([v], horas) => (v == null ? SIN_DATO : colorPresion(v, horas)),
    leer: ([v], horas) => (!v ? "Ningún espacio a su alcance" : `${alcanza(v, 10000, horas) < 1 ? "Menos de 1" : alcanza(v, 10000, horas).toFixed(0)} de cada 100 podrían practicar una vez por semana`),
  },
  "sedes-municipal": temaSede("municipal", "Gente por sede municipal", "sede municipal o mayor", "Censo 2024, red vial de OpenStreetMap; clasificación propia"),
  "sedes-nacional": temaSede("nacional", "Gente por sede nacional", "sede nacional o departamental", "Censo 2024, red vial de OpenStreetMap; lista propia con la fuente de cada sede"),
  patron: {
    nombre: "Dónde falta más de lo esperable", pregunta: "Gente sin espacio cerca, comparada con repartir las mismas canchas al azar según dónde vive la población",
    nota: "Se compara por municipio, con límites provisionales. Donde el mapa está poco dibujado, la falta puede ser de dibujo y no de canchas.", fuente: "Censo 2024, OpenStreetMap; simulación propia",
    columnas: (d, km) => [`patron-${d}-${km}`], tramos: TRAMOS_PATRON, color: ([v]) => enTramo(TRAMOS_PATRON, v),
    leer: ([v]) => (v == null ? "Sin dato" : TRAMOS_PATRON.find((x) => v < x.hasta)!.texto),
  },
  pie: {
    nombre: "Distancia a pie", pregunta: "Recorrido por calle hasta el espacio más cercano",
    nota: "Donde hay veredas sin mapear, el camino real puede ser más corto.", fuente: "Red vial de OpenStreetMap, Censo 2024",
    columnas: (d) => [`pie-${d}`], tramos: TRAMOS, color: ([v]) => enTramo(TRAMOS, v), leer: ([v]) => queda(v, "el más cercano"),
  },
  municipal: {
    nombre: "Minutos en carro a sede municipal", pregunta: "Viaje en carro, sin tráfico, hasta la sede municipal o mayor más cercana",
    nota: "Municipal: su nombre dice estadio, polideportivo, complejo o municipal. Velocidades supuestas por tipo de vía.", fuente: "Red vial de OpenStreetMap; clasificación propia",
    columnas: () => ["municipal-min"], tramos: TRAMOS_CARRO, color: ([v]) => enTramo(TRAMOS_CARRO, v), leer: ([v]) => (v == null ? "Sin ruta mapeada" : `${duracion(v)} en carro a una sede municipal o mayor, sin tráfico`),
  },
  nacional: {
    nombre: "Minutos en carro a sede nacional", pregunta: "Viaje en carro, sin tráfico, hasta la sede nacional o departamental más cercana",
    nota: "Sedes de competencia nacional, de un programa nacional de obras o del INDES. Velocidades supuestas por tipo de vía.", fuente: "Lista propia con la fuente de cada sede; red vial de OpenStreetMap",
    columnas: () => ["nacional-min"], tramos: TRAMOS_CARRO, color: ([v]) => enTramo(TRAMOS_CARRO, v), leer: ([v]) => (v == null ? "Sin ruta mapeada" : `${duracion(v)} en carro a una sede nacional o departamental, sin tráfico`),
  },
  indes: {
    nombre: "Minutos en carro al INDES", pregunta: "Viaje en carro, sin tráfico, hasta la instalación del INDES más cercana",
    nota: "Las de la lista de 2019 que se pudieron ubicar; no sabemos cuáles siguen abiertas. Velocidades supuestas por tipo de vía.", fuente: "INDES, memorando DI-M-189-2019; red vial de OpenStreetMap",
    columnas: () => ["indes-min"], tramos: TRAMOS_CARRO, color: ([v]) => enTramo(TRAMOS_CARRO, v), leer: ([v]) => (v == null ? "Sin ruta mapeada" : `${duracion(v)} en carro a una instalación del INDES, sin tráfico`),
  },
  demora: {
    nombre: "Demora en hora pico", pregunta: "Minutos de más, en carro y en hora pico, hasta la sede municipal o mayor más cercana",
    nota: "Solo área metropolitana. Cuenta las calles que el mapa oficial marca a 20 km/h; en las demás no hay dato, así que la demora real es probablemente mayor.", fuente: "OPAMSS con datos del Ministerio de Obras Públicas, sin fecha; red vial de OpenStreetMap",
    columnas: () => ["demora"], tramos: TRAMOS_DEMORA, color: ([v]) => enTramo(TRAMOS_DEMORA, v), leer: ([v]) => (v == null ? "El mapa oficial de tráfico no llega aquí: sin dato" : v < 1 ? "Menos de 1 min más en hora pico" : `${duracion(v)} más en hora pico para llegar en carro a una sede municipal o mayor`),
  },
  vehiculo: {
    nombre: "Hogares sin carro ni moto", pregunta: "Hogares que no tienen automóvil ni motocicleta",
    nota: "Es el dato de todo el municipio, no de cada punto.", fuente: "Censo 2024 (BCR)",
    columnas: () => ["sin-vehiculo"], tramos: TRAMOS_VEHICULO, color: ([v]) => enTramo(TRAMOS_VEHICULO, v), leer: ([v]) => vehiculos(v),
  },
  cruce: {
    nombre: "Lejos y sin vehículo", pregunta: "Distancia a pie cruzada con hogares sin carro ni moto",
    nota: "Azul oscuro: queda lejos y pocos hogares tienen en qué ir. La distancia es de cada lugar; los vehículos, del municipio.", fuente: "Red vial de OpenStreetMap, Censo 2024 (BCR)",
    columnas: (d) => [`pie-${d}`, "sin-vehiculo"], tramos: [],
    color: ([m, v]) => (m == null || v == null ? SIN_DATO : CRUCE.colores[clase(v, CRUCE.cortesVehiculo)][clase(m, CRUCE.cortesDistancia)]),
    leer: ([m, v]) => `${queda(m, "el más cercano")}. ${vehiculos(v)}`,
  },
  nada: { nombre: "No pintar", pregunta: "", nota: "", fuente: "", columnas: () => [], tramos: [], color: () => SIN_DATO, leer: () => "" },
};

export const ENCIMA: Record<Encima, { nombre: string; nota: string }> = {
  satelite: { nombre: "Imagen satelital", nota: "De 2016, con 10 metros por punto: muestra ciudad, cultivo y bosque, no canchas." },
  espacios: { nombre: "Espacios deportivos", nota: "Aparecen al acercar el mapa. Más grande, más gente depende." },
  sedes: { nombre: "Sedes municipales o nacionales", nota: "Las del nivel que se elige en «Presión». Más grande, más gente depende." },
  indes: { nombre: "Instalaciones del INDES", nota: "Las de su lista de 2019 que se pudieron ubicar." },
  candidatos: { nombre: "Lugares por verificar", nota: "Los conoce otra fuente y nadie los ha dibujado. No cuentan en las cifras." },
  zonas: { nombre: "Zonas donde rendiría más una cancha", nota: "En orden de cuánta gente ganaría un espacio cerca." },
  trabajo: { nombre: "Viajes al trabajo entre distritos", nota: "Censo 2024. Más gruesa, más gente. El círculo es adonde llegan. En «Traslado» se elige cuáles ver." },
  ejes: { nombre: "Ejes con rutas de bus", nota: "Solo área metropolitana y calles principales. Lo dibuja el geoportal de la OPAMSS." },
  pico: { nombre: "Calles a 20 km/h en hora pico", nota: "Solo área metropolitana. Lo dibuja el geoportal de la OPAMSS." },
  paradas: { nombre: "Paradas de bus mapeadas", nota: "Incompleto: solo lo que alguien registró en OpenStreetMap. No dice qué rutas pasan." },
};

export const leerHexagono = (tema: Tema, hab: number, valores: (number | null)[], horas: number) => `${hab < 10 ? "Menos de 10" : aprox(hab)} personas. ${TEMAS[tema].leer(valores, horas)}.`;
