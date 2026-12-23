export type Clase = "pitch" | "stadium" | "track" | "playground" | "recreation_ground" | "golf_course";

export type Espacio = {
  id: string;
  nombre: string | null;
  clase: Clase;
  /** Por etiqueta o por nombre, una vez cada uno. La regla está en analisis/comun.py, `marcar` */
  estadio: boolean;
  /** Por qué se dibuja pero no se cuenta. Null: se cuenta */
  fuera: "uso" | "acceso" | "pieza" | "doble" | null;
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
export const LISTA_INDES = "https://transparencia.gob.sv/descarga_archivo.php?id=MzMyNTUy&inst=332552";

/** lat, lng, habitantes, jóvenes 15-24 y distancia media (m) a: espacio, fútbol, baloncesto, estadio, instalación del INDES */
export type Celda = [number, number, number, number, number, number, number, number, number];

/** nombre, departamento, clase, lat, lng y las mismas cinco distancias */
export type Lugar = [string, string | null, string | null, number, number, number, number, number, number, number];

export type Datos = { espacios: Entidad[]; lugares: Lugar[]; departamentos: GeoJSON.FeatureCollection; indes: Ubicada[] };

export type Grupo = "futbol" | "baloncesto" | "otro" | "sin_dato";

export const GRUPOS: Record<Grupo, { nombre: string; color: string }> = {
  futbol: { nombre: "Fútbol y futsal", color: "#257de0" },
  baloncesto: { nombre: "Baloncesto", color: "#f47230" },
  otro: { nombre: "Otro deporte", color: "#00b894" },
  sin_dato: { nombre: "Deporte sin registrar", color: "#7b8680" },
};

export const CLASES: Record<Clase, string> = {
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

export const DESTINOS = [
  { indice: 4, nombre: "Cualquier espacio" },
  { indice: 5, nombre: "Fútbol" },
  { indice: 6, nombre: "Baloncesto" },
  { indice: 7, nombre: "Estadio" },
  { indice: 8, nombre: "Instalación del INDES" },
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

export type Analisis = {
  nombre: string;
  lat: number;
  lng: number;
  radios: { km: number; habitantes: number; jovenes: number; espacios: number; m2PorHabitante: number | null }[];
  cercanos: Cercano[];
  estadio: Cercano | null;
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
  for (const c of orden) for (const r of radios) if (c.metros <= r.km * 1000) { r.espacios++; r.area += c.espacio.area_m2 ?? 0; }
  return {
    nombre, lat, lng,
    radios: radios.map(({ area, ...r }) => ({ ...r, m2PorHabitante: r.habitantes ? area / r.habitantes : null })),
    cercanos: orden.slice(0, 4),
    estadio: orden.find((c) => c.espacio.estadio) ?? null,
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
  carga ??= Promise.all(["espacios.geojson", "lugares.json", "departamentos.geojson", "indes.json"].map((x) => pedir(x)))
    .then(([e, l, d, i]) => ({ espacios: e.features, lugares: l.filas, departamentos: d, indes: ubicadas(i) }))
    .catch((error) => { carga = null; throw error; });
  return carga;
}

/** La población pesa más que todo lo demás junto: se pide aparte, con el mapa ya a la vista */
export function cargarCeldas(): Promise<Celda[]> {
  poblacion ??= pedir("celdas.json", "low").then((c) => c.filas).catch((error) => { poblacion = null; throw error; });
  return poblacion;
}

/** Solo los espacios: para el formulario, que se llena desde el teléfono */
export const cargarEspacios = async (): Promise<Entidad[]> => (await pedir("espacios.geojson")).features;
export const cargarIndes = async (): Promise<Ubicada[]> => ubicadas(await pedir("indes.json"));
export const cargarLugares = async (): Promise<Lugar[]> => (await pedir("lugares.json")).filas;
export const cargarDepartamentos = (): Promise<GeoJSON.FeatureCollection> => pedir("departamentos.geojson");
