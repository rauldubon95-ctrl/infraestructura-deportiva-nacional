export type Clase = "pitch" | "stadium" | "track" | "playground" | "recreation_ground" | "golf_course";

export type Espacio = {
  id: string;
  nombre: string | null;
  clase: Clase;
  deportes: string[];
  area_m2: number | null;
  superficie: string | null;
  iluminacion: string | null;
  acceso: string | null;
  departamento: string | null;
  lat: number;
  lng: number;
  /** false: parque, pieza suelta, dibujo repetido o predio cuyas canchas ya están dibujadas adentro */
  cuenta: boolean;
  no_cuenta_por?: "no_es_cancha" | "pieza" | "repetido" | "predio";
  nivel: 1 | 2 | 3 | null;
  nivel_por: string | null;
  sede?: string;
  fuente?: string;
  entorno?: "escuela" | "universidad";
};

export type Entidad = {
  type: "Feature";
  geometry: { type: "Polygon"; coordinates: number[][][] } | { type: "LineString"; coordinates: number[][] };
  properties: Espacio;
};

/** lat, lng, habitantes, jóvenes 15-24 y distancia media (m) a: espacio, fútbol, baloncesto, sede municipal o mayor */
export type Celda = [number, number, number, number, number, number, number, number];

/** nombre, departamento, clase, lat, lng y las mismas cuatro distancias */
export type Lugar = [string, string | null, string | null, number, number, number, number, number, number];

/** Cancha que menciona otra fuente y que no está dibujada cerca */
export type PorVerificar = { nombre: string; lat: number; lng: number; espacio_mas_cercano_m: number };

export type Datos = { espacios: Entidad[]; celdas: Celda[]; lugares: Lugar[]; departamentos: GeoJSON.FeatureCollection; porVerificar: PorVerificar[] };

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

export type Nivel = "3" | "2" | "1" | "0";

export const NIVELES: Record<Nivel, string> = { "3": "Nacional o departamental", "2": "Municipal", "1": "Comunitario", "0": "Sin clasificar" };

export const nivelDe = (e: Espacio): Nivel | null => (e.cuenta ? (String(e.nivel ?? 0) as Nivel) : null);

/** Por qué quedó en ese nivel. Las reglas están en analisis/oferta.py */
const MOTIVOS: Record<string, string> = {
  nombre: "Su nombre dice estadio, polideportivo, complejo deportivo o municipal.",
  sitio: "Está en el mismo sitio que una sede de ese nivel.",
  cancha: "Nada en los datos indica que sea de un nivel mayor.",
  estadio_pequeno: "OpenStreetMap la marca como estadio, pero mide menos que una cancha de fútbol 11.",
  estadio_dudoso: "OpenStreetMap lo marca como estadio y nada más lo confirma.",
  nombre_y_tamano: "Su nombre sugiere una sede municipal, pero mide menos que una cancha de fútbol 11.",
  pista: "Es una pista y no hay datos que digan de qué nivel.",
};
export const motivo = (e: Espacio) =>
  e.nivel_por === "lista" ? (e.nivel ? "Está en la lista de sedes documentadas." : "Su nombre sugiere una sede mayor, pero falta una fuente que lo confirme.") : (MOTIVOS[e.nivel_por ?? ""] ?? null);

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
  { indice: 7, nombre: "Sede municipal o mayor" },
] as const;

export const RADIOS = [2, 5, 10] as const;

export const grupoDe = (e: Espacio): Grupo => {
  if (e.deportes.includes("futbol") || e.deportes.includes("futsal") || e.deportes.includes("futbol_playa")) return "futbol";
  if (e.deportes.includes("baloncesto")) return "baloncesto";
  return e.deportes.length ? "otro" : "sin_dato";
};

/** Lo que se muestra como un lugar: todo menos los dibujos que repiten a otro */
export const seMuestra = (e: Espacio) => e.cuenta || e.no_cuenta_por === "no_es_cancha";

export const titulo = (e: Espacio) => e.nombre ?? (e.sede ? `${e.sede} (${CLASES[e.clase].toLowerCase()})` : `${CLASES[e.clase]} sin nombre`);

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
  sede: Cercano | null;
};

export function analizar(datos: Datos, nombre: string, lat: number, lng: number): Analisis {
  const radios = RADIOS.map((km) => ({ km, habitantes: 0, jovenes: 0, espacios: 0, area: 0 }));
  for (const c of datos.celdas) {
    const d = metros(lat, lng, c[0], c[1]) / 1000;
    for (const r of radios) if (d <= r.km) { r.habitantes += c[2]; r.jovenes += c[3]; }
  }
  const orden = datos.espacios
    .filter((e) => e.properties.cuenta)
    .map(({ properties: e }) => ({ espacio: e, metros: metros(lat, lng, e.lat, e.lng) }))
    .sort((a, b) => a.metros - b.metros);
  for (const c of orden) for (const r of radios) if (c.metros <= r.km * 1000) { r.espacios++; r.area += c.espacio.area_m2 ?? 0; }
  return {
    nombre, lat, lng,
    radios: radios.map(({ area, ...r }) => ({ ...r, m2PorHabitante: r.habitantes ? area / r.habitantes : null })),
    cercanos: orden.slice(0, 4),
    sede: orden.find((c) => (c.espacio.nivel ?? 0) >= 2) ?? null,
  };
}

const pedir = async (archivo: string) => {
  const r = await fetch(`/datos/sv/${archivo}`);
  if (!r.ok) throw new Error(`No se pudo cargar ${archivo} (${r.status})`);
  return r.json();
};

let carga: Promise<Datos> | null = null;

export function cargarDatos(): Promise<Datos> {
  carga ??= Promise.all(["espacios.geojson", "celdas.json", "lugares.json", "departamentos.geojson", "por_verificar.json"].map(pedir))
    .then(([e, c, l, d, v]) => ({ espacios: e.features, celdas: c.filas, lugares: l.filas, departamentos: d, porVerificar: v.lugares }))
    .catch((error) => { carga = null; throw error; });
  return carga;
}

/** Solo los espacios: para el formulario, que se llena desde el teléfono */
export const cargarEspacios = async (): Promise<Entidad[]> => (await pedir("espacios.geojson")).features.filter((e: Entidad) => seMuestra(e.properties));
export const cargarDepartamentos = (): Promise<GeoJSON.FeatureCollection> => pedir("departamentos.geojson");
