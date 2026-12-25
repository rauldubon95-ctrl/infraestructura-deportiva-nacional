import type { Deporte } from "./presion";

export type ModoRuta = "pie" | "carro";
export type Ruta = { id: string; metros: number; minutos: number; linea: [number, number][] };
/** Lo que se alcanza a pie desde un punto. `tramos`: lat, lng, lat, lng… en 1e-5 grados desde `origen`; personas y espacios son acumulados */
export type Alcance = { origen: [number, number]; pasos: { minutos: number; personas: number; espacios: number; tramos: number[] }[] };
export const MINUTOS_ALCANCE = [15, 30, 45] as const;
export const COLORES_ALCANCE = ["#8a1c50", "#d6336c", "#f2a3bd"];
export type RespuestaRuta = { acceso_m: number; rutas: Ruta[] };

/** Destinos a los que se va en carro o en bus. «municipal» incluye las sedes de nivel mayor */
export type Lejos = "municipal" | "nacional" | "indes";
/** El número que lleva cada destino en accesos.json. Un lugar que sirve para varios los suma. Debe coincidir con analisis/traslado.py */
export const BIT: Record<Lejos, number> = { municipal: 1, nacional: 2, indes: 4 };
export type Tramo = { media: number; mediana: number; p90: number; sin_ruta: number };
export type TramoPie = Tramo & { recta_media: number; pct_mas_1km: number; pct_mas_2km: number; pct_mas_5km: number };
export type MedidaTraslado = Record<`pie-${Deporte}`, TramoPie> & Record<`${Lejos}-min`, Tramo> & Record<`${Lejos}-m`, Tramo & { recta_media: number; pct_mas_5km: number; pct_mas_10km: number; pct_mas_20km: number }> & {
  habitantes: number; pct_hogares_sin_vehiculo: number; pct_rural: number; camina_con_mucha_dificultad: number; edad_5_24: number; ocupados: number; pct_trabaja_en_otro_distrito: number;
};
export type Zona = { lat: number; lng: number; gana: number; pct: number; municipio: string; departamento: string; privados_cerca: number;
  /** Lugares que otra fuente conoce y nadie ha dibujado, dentro del radio */
  por_verificar_cerca: number;
  /** La estimación pone ahí más del triple de personas por edificio que el promedio del país */
  gente_dudosa: boolean;
  /** De las 9 formas de calcular (3 radios × 3 grupos de gente), en cuántas sale una zona a 2 km o menos de esta */
  coinciden: number };
export type ResumenTraslado = {
  municipales: number; nacionales: number; indes: number; vias_km: number; total: MedidaTraslado; departamentos: Record<string, MedidaTraslado>;
  municipios: Record<string, MedidaTraslado & { nombre: string; departamento: string }>;
  /** Todo el país, con la otra forma de clasificar: los dudosos como municipales, o sin contar como nacional lo que solo está en la lista del INDES. `regla_m`: el promedio con la regla que se usa */
  variantes: Record<"municipal" | "nacional", { lugares: number; regla_m: number } & Record<"m" | "min", { media: number; mediana: number }>>;
  /** deporte → km → «pais» o departamento */
  zonas: Record<Deporte, Record<string, Record<string, Zona[]>>>;
};
type Medida = { media: number; p90: number };
type Ejes = Record<"cualquiera" | "20 rutas o más", number>;
/** `sede`: viaje a la municipal o mayor más cercana. Null donde el mapa oficial de hora pico cubre a menos de la cuarta parte de la gente */
export type MedidaMovilidad = {
  habitantes: number; pct_con_dato: number; sede: { libre: Medida; pico: Medida; demora: Medida; pct_mas_5: number } | null;
  espacios: number; pct_cerca_eje: Ejes; espacios_cerca_eje: Ejes;
};
export type FlujoPico = { origen: string; destino: string; dep_origen: string; dep_destino: string; personas: number; libre: number; pico: number };
export type Padron = { antes: number; ahora: number; buses: [number, number]; microbuses: [number, number]; permisos: number; por_10000: number };
/** Código, por dónde pasa, unidades en 2019 y cada cuántos minutos pasa en 2026. Null: no está en ese listado */
export type RutaBus = [string, string | null, number | null, number | null];
export type Movilidad = {
  /** Null fuera de San Salvador y La Libertad: los mapas oficiales son del área metropolitana */
  amss: {
    distritos: string[]; km_mapa_pico: number; km_ejes: number; total: MedidaMovilidad; departamentos: Record<string, MedidaMovilidad>;
    municipios: Record<string, MedidaMovilidad & { nombre: string; departamento: string }>; trabajo: FlujoPico[]; trabajo_sin_dato: string[];
    rutas: { unidades: [number, number]; cada_min: number; fuera_de_lista: number; lista: RutaBus[] };
  } | null;
  /** Autobuses y microbuses inscritos en octubre de 2015 y en abril de 2026, y permisos de línea vigentes en enero de 2026 */
  padron: Record<string, Padron>;
};
/** lat, lng, 1 si es terminal, nombre */
export type Parada = [number, number, 0 | 1, string | null];

/** Velocidad a pie con que se calculó todo. Debe coincidir con A_PIE_KMH de analisis/red.py */
export const A_PIE_KMH = 4.5;
/** Escenario de bus: supuestos que la persona mueve, no datos del VMT */
export const BUS = { kmh: { min: 8, medio: 15, max: 40 }, espera: { min: 0, medio: 15, max: 60 } };

export const minutosAPie = (m: number) => (m / 1000 / A_PIE_KMH) * 60;
export const minutosEnBus = (m: number, kmh: number, espera: number) => espera + (m / 1000 / kmh) * 60;
export const duracion = (min: number) => (min < 60 ? `${Math.max(1, Math.round(min))} min` : `${Math.floor(Math.round(min) / 60)} h ${Math.round(min) % 60} min`);
