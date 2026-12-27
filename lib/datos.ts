export type Clase = "pitch" | "stadium" | "track" | "playground" | "recreation_ground" | "golf_course";

export type Espacio = {
  id: string;
  nombre: string | null;
  clase: Clase;
  /** Por etiqueta o por nombre, una vez cada uno. La regla está en analisis/comun.py, `marcar` */
  estadio: boolean;
  /** Por qué se dibuja pero no se cuenta. Null: se cuenta */
  fuera: "uso" | "acceso" | "pieza" | "doble" | null;
  /** 1 comunitario, 2 municipal, 3 nacional o departamental. Null: las señales no alcanzan. Las reglas están en analisis/nivel.py */
  nivel: 1 | 2 | 3 | null;
  /** Qué regla le puso el nivel */
  nivel_por: string | null;
  /** El lugar del que forma parte, si se llama distinto */
  sede: string | null;
  fuente: string | null;
  entorno: "escuela" | "universidad" | null;
  deportes: string[];
  area_m2: number | null;
  superficie: string | null;
  iluminacion: string | null;
  acceso: string | null;
  departamento: string | null;
  lat: number;
  lng: number;
};

export type Entidad = {
  type: "Feature";
  geometry: { type: "Polygon"; coordinates: number[][][] } | { type: "LineString"; coordinates: number[][] };
  properties: Espacio;
};

/** Una fila de la lista oficial del INDES (datos/indes/). Sin coordenadas cuando no se pudo ubicar */
export type Instalacion = {
  numero: string; nombre: string; departamento: string | null; distrito: string | null; direccion: string; tiene: string[];
  lat: number | null; lng: number | null; ubicacion: "exacta" | "probable" | null; como: string;
};
export type Ubicada = Instalacion & { lat: number; lng: number };
/** Una fila de analisis/paises/sv_sedes.csv. No todas están dibujadas en OpenStreetMap */
export type Sede = {
  id: string; nombre: string; nivel: 2 | 3; indes: string | null; por: "competencia" | "programa" | "indes"; motivo: string; fuente: string; dibujada: boolean;
  departamento: string | null; lat: number; lng: number;
};
/** Piscinas y edificios vienen de otras capas del mapa abierto: traen su forma porque no están entre los espacios, y no entran en las distancias */
export type InstalacionUniversitaria = {
  id: string; nombre: string | null; clase: Clase | "piscina" | "edificio"; estadio: boolean; deportes: string[]; area_m2: number | null; cerrada: boolean; forma?: [number, number][] | null;
};
/** Una sede de universidad o instituto superior (datos/universidades/) */
export type Universidad = {
  id: string; institucion: string; siglas: string; tipo: "universidad" | "especializado" | "tecnologico"; departamento: string; publica: boolean; matricula_2018: number | null;
  ubicacion: "campus" | "punto" | "probable" | null; como: string; lat: number | null; lng: number | null; campus_m2: number | null;
  /** Dentro del contorno del campus. Null: no hay contorno y no se puede saber */
  instalaciones: InstalacionUniversitaria[] | null;
  junto: number; por_verificar: { que: string; fuente: string; enlace: string | null }[];
  /** Metros por calle a un espacio abierto fuera de cualquier campus */
  pie: Record<"todos" | "futbol" | "baloncesto", number | null> | null;
};
export type SedeUniversitaria = { type: "Feature"; geometry: GeoJSON.Geometry | null; properties: Universidad };
export const TIPOS_SUPERIOR: Record<Universidad["tipo"], string> = { universidad: "Universidad", especializado: "Instituto especializado", tecnologico: "Instituto tecnológico" };
export type Situacion = "con" | "ninguna" | "sin_contorno" | "sin_ubicar";
export const SITUACIONES: Record<Situacion, string> = { con: "Con instalaciones dibujadas", ninguna: "Ninguna dibujada", sin_contorno: "Campus sin contorno", sin_ubicar: "Sin ubicar" };
export const situacion = (u: Universidad): Situacion => (u.lat == null ? "sin_ubicar" : !u.instalaciones ? "sin_contorno" : u.instalaciones.length ? "con" : "ninguna");
export const LISTA_INDES = "https://transparencia.gob.sv/descarga_archivo.php?id=MzMyNTUy&inst=332552";

/** lat, lng, habitantes, jóvenes 15-24 y distancia media (m) a: espacio, fútbol, baloncesto, sede municipal o mayor, sede nacional o departamental, instalación del INDES */
export type Celda = [number, number, number, number, number, number, number, number, number, number];

/** nombre, departamento, clase, lat, lng y las mismas seis distancias */
export type Lugar = [string, string | null, string | null, number, number, number, number, number, number, number, number];

export type Datos = { espacios: Entidad[]; lugares: Lugar[]; departamentos: GeoJSON.FeatureCollection; indes: Ubicada[]; sedes: Sede[] };

/** «0»: sin clasificar */
export type Nivel = "0" | "1" | "2" | "3";
export const NIVELES: Record<Nivel, string> = { "3": "Nacional o departamental", "2": "Municipal", "1": "Comunitario", "0": "Sin clasificar" };
/** Null: no se cuenta */
export const nivelDe = (e: Espacio): Nivel | null => (e.fuera ? null : (String(e.nivel ?? 0) as Nivel));
const MOTIVOS: Record<string, string> = {
  competencia: "Es o fue sede de competencia nacional o internacional.",
  programa: "Está en un programa nacional de modernización de escenarios.",
  indes: "Está en la lista de instalaciones del INDES de 2019.",
  nombre: "Su nombre dice estadio, polideportivo, complejo deportivo o municipal.",
  sitio: "Está en el mismo sitio que una sede de ese nivel.",
  cancha: "Nada en los datos indica que sea de un nivel mayor.",
  estadio_pequeno: "OpenStreetMap la marca como estadio, pero mide menos que una cancha de fútbol 11.",
  estadio_dudoso: "OpenStreetMap lo marca como estadio y nada más lo confirma.",
  nombre_y_tamano: "Su nombre sugiere una sede municipal, pero mide menos que una cancha de fútbol 11.",
  pista: "Es una pista y no hay datos que digan de qué nivel.",
};
export const motivo = (e: Espacio) => MOTIVOS[e.nivel_por ?? ""] ?? null;

export type Grupo = "futbol" | "baloncesto" | "otro" | "sin_dato";

export const GRUPOS: Record<Grupo, { nombre: string; color: string }> = {
  futbol: { nombre: "Fútbol y futsal", color: "#257de0" },
  baloncesto: { nombre: "Baloncesto", color: "#f47230" },
  otro: { nombre: "Otro deporte", color: "#00b894" },
  sin_dato: { nombre: "Deporte sin registrar", color: "#7b8680" },
};

export const CLASES: Record<InstalacionUniversitaria["clase"], string> = {
  piscina: "Piscina", edificio: "Edificio deportivo",
  pitch: "Cancha",
  stadium: "Estadio",
  track: "Pista",
  playground: "Área de juegos",
  recreation_ground: "Campo recreativo",
  golf_course: "Campo de golf",
};

export const DEPORTES: Record<string, string> = {
  futbol: "Fútbol",
  futsal: "Futsal",
  futbol_playa: "Fútbol playa",
  baloncesto: "Baloncesto",
  tenis: "Tenis y pádel",
  voleibol: "Voleibol",
  atletismo: "Atletismo",
  beisbol: "Béisbol y softbol",
  patinaje: "Patinaje",
  natacion: "Natación",
  otros: "Otros",
  sin_dato: "Sin registrar",
};

const SUPERFICIES: Record<string, string> = {
  grass: "Grama", artificial_turf: "Grama sintética", concrete: "Concreto", asphalt: "Asfalto", paved: "Pavimento",
  dirt: "Tierra", ground: "Tierra", earth: "Tierra", unpaved: "Sin pavimentar", sand: "Arena", clay: "Arcilla", tartan: "Tartán",
};

/** Distancia: una sola tonalidad, más oscuro = más lejos */
export const TRAMOS = [
  { hasta: 500, texto: "Menos de 500 m", color: "#ece6fa" },
  { hasta: 1000, texto: "500 m a 1 km", color: "#cdbff0" },
  { hasta: 2000, texto: "1 a 2 km", color: "#a48ee0" },
  { hasta: 5000, texto: "2 a 5 km", color: "#6f51bf" },
  { hasta: Infinity, texto: "Más de 5 km", color: "#3a1f78" },
];

/** Para las sedes, que quedan más lejos: con los tramos de una cancha, casi todo el país saldría del mismo color */
const TRAMOS_SEDE = [
  { hasta: 2000, texto: "Menos de 2 km", color: "#ece6fa" },
  { hasta: 5000, texto: "2 a 5 km", color: "#cdbff0" },
  { hasta: 10000, texto: "5 a 10 km", color: "#a48ee0" },
  { hasta: 20000, texto: "10 a 20 km", color: "#6f51bf" },
  { hasta: Infinity, texto: "Más de 20 km", color: "#3a1f78" },
];
export const tramosDe = (indice: number) => (indice >= 7 ? TRAMOS_SEDE : TRAMOS);

export const DESTINOS = [
  { indice: 4, nombre: "Cualquier espacio" },
  { indice: 5, nombre: "Fútbol" },
  { indice: 6, nombre: "Baloncesto" },
  { indice: 7, nombre: "Sede municipal o mayor" },
  { indice: 8, nombre: "Sede nacional o departamental" },
  { indice: 9, nombre: "Instalación del INDES" },
] as const;

export const RADIOS = [2, 5, 10] as const;

export const grupoDe = (e: Espacio): Grupo => {
  if (e.deportes.includes("futbol") || e.deportes.includes("futsal") || e.deportes.includes("futbol_playa")) return "futbol";
  if (e.deportes.includes("baloncesto")) return "baloncesto";
  return e.deportes.length ? "otro" : "sin_dato";
};

/** Por qué un espacio dibujado no entra en ninguna cifra */
export const FUERA: Record<NonNullable<Espacio["fuera"]>, string> = {
  uso: "es un parque, un área de juegos o un campo de golf",
  acceso: "está marcado como privado o solo para clientes",
  pieza: "es parte de una pista, como un círculo de lanzamiento",
  doble: "adentro ya tiene canchas que se cuentan una por una",
};

export const tipo = (e: Espacio) => (e.estadio ? "Estadio" : CLASES[e.clase]);

export const titulo = (e: Espacio) => e.nombre ?? `${tipo(e)} sin nombre`;

export const superficie = (e: Espacio) => (e.superficie ? (SUPERFICIES[e.superficie] ?? e.superficie) : null);

export const sinTildes = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const numero = new Intl.NumberFormat("es-SV", { maximumFractionDigits: 0 });
export const entero = (n: number) => numero.format(Math.round(n));
export const distancia = (m: number) => (m < 1000 ? `${entero(m)} m` : `${(m / 1000).toFixed(1)} km`);

export function metros(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * r) / 2) ** 2 +
    Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLng - aLng) * r) / 2) ** 2;
  return 12742017.6 * Math.asin(Math.sqrt(h));
}

export type Cercano = { espacio: Espacio; metros: number };
export type SedeCercana = { nombre: string; metros: number };

export type Analisis = {
  nombre: string;
  lat: number;
  lng: number;
  radios: { km: number; habitantes: number; jovenes: number; espacios: number; m2PorHabitante: number | null }[];
  cercanos: Cercano[];
  /** De nivel municipal o mayor */
  municipal: SedeCercana;
  nacional: SedeCercana;
  indes: { instalacion: Ubicada; metros: number };
};

export function analizar(datos: Datos, celdas: Celda[], nombre: string, lat: number, lng: number): Analisis {
  const radios = RADIOS.map((km) => ({ km, habitantes: 0, jovenes: 0, espacios: 0, area: 0 }));
  for (const c of celdas) {
    const d = metros(lat, lng, c[0], c[1]) / 1000;
    for (const r of radios) if (d <= r.km) { r.habitantes += c[2]; r.jovenes += c[3]; }
  }
  const orden = datos.espacios
    .filter((e) => !e.properties.fuera)
    .map(({ properties: e }) => ({ espacio: e, metros: metros(lat, lng, e.lat, e.lng) }))
    .sort((a, b) => a.metros - b.metros);
  const primera = (l: SedeCercana[]) => l.reduce((a, b) => (b.metros < a.metros ? b : a));
  const sedes = datos.sedes.map((s) => ({ nombre: s.nombre, nivel: s.nivel, metros: metros(lat, lng, s.lat, s.lng) }));
  const municipales = orden.filter((c) => c.espacio.nivel === 2).map((c) => ({ nombre: c.espacio.sede ?? titulo(c.espacio), metros: c.metros }));
  for (const c of orden) for (const r of radios) if (c.metros <= r.km * 1000) { r.espacios++; r.area += c.espacio.area_m2 ?? 0; }
  return {
    nombre, lat, lng,
    radios: radios.map(({ area, ...r }) => ({ ...r, m2PorHabitante: r.habitantes ? area / r.habitantes : null })),
    cercanos: orden.slice(0, 4),
    municipal: primera([...sedes, ...municipales]),
    nacional: primera(sedes.filter((s) => s.nivel === 3)),
    indes: datos.indes.map((i) => ({ instalacion: i, metros: metros(lat, lng, i.lat, i.lng) })).reduce((a, b) => (b.metros < a.metros ? b : a)),
  };
}

const pedir = async (archivo: string, priority: RequestPriority = "auto") => {
  const r = await fetch(`/datos/sv/${archivo}`, { priority });
  if (!r.ok) throw new Error(`No se pudo cargar ${archivo} (${r.status})`);
  return r.json();
};

const ubicadas = (l: Instalacion[]) => l.filter((i): i is Ubicada => i.lat != null);

let carga: Promise<Datos> | null = null, poblacion: Promise<Celda[]> | null = null;

/** Lo que hace falta para ver el mapa */
export function cargarDatos(): Promise<Datos> {
  carga ??= Promise.all(["espacios.geojson", "lugares.json", "departamentos.geojson", "indes.json", "sedes.json"].map((x) => pedir(x)))
    .then(([e, l, d, i, s]) => ({ espacios: e.features, lugares: l.filas, departamentos: d, indes: ubicadas(i), sedes: s }))
    .catch((error) => { carga = null; throw error; });
  return carga;
}

let superior: Promise<SedeUniversitaria[]> | null = null;
export function cargarUniversidades(): Promise<SedeUniversitaria[]> {
  superior ??= pedir("universidades.geojson", "low").then((u) => u.features).catch((error) => { superior = null; throw error; });
  return superior;
}

/** La población pesa más que todo lo demás junto: se pide aparte, con el mapa ya a la vista */
export function cargarCeldas(): Promise<Celda[]> {
  poblacion ??= pedir("celdas.json", "low").then((c) => c.filas).catch((error) => { poblacion = null; throw error; });
  return poblacion;
}

/** Solo los espacios: para el formulario, que se llena desde el teléfono */
export const cargarEspacios = async (): Promise<Entidad[]> => (await pedir("espacios.geojson")).features;
export const cargarIndes = async (): Promise<Ubicada[]> => ubicadas(await pedir("indes.json"));
export const cargarSedes = (): Promise<Sede[]> => pedir("sedes.json");
export const cargarLugares = async (): Promise<Lugar[]> => (await pedir("lugares.json")).filas;
export const cargarDepartamentos = (): Promise<GeoJSON.FeatureCollection> => pedir("departamentos.geojson");
