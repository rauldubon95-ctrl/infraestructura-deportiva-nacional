import type { Punto } from "./mapa";
import type { Deporte } from "./presion";

/** Porcentaje sin espacio real, el que daría el azar, y 1 si falta más de lo esperable, -1 si menos, 0 si no se distingue */
export type Comparado = [number, number, -1 | 0 | 1];
type Por<T> = Record<Deporte, Record<string, T>>;
type Contraste = { pct: number; intervalo: [number, number]; por_casualidad: number };
/** Lo escribe analisis/patrones.py */
export type Patrones = {
  repeticiones: number;
  /** `sitios`: cuántos salen al juntar lo que está a 50, 100 y 250 m. `azar_rango` abarca las tres formas de contar */
  azar: Por<{ sitios: number[]; real: number; azar: number; azar_rango: [number, number] }>;
  departamentos: Record<string, Por<Comparado>>;
  municipios: Record<string, Por<Comparado> & { nombre: string; departamento: string }>;
  mapeo: { referencia: number; por_verificar: number; coinciden: Record<"150" | "300", Contraste>; /** Lugares de la otra fuente que están dibujados, por departamento; `poco_dibujado` si son claramente menos que en el resto */
    departamentos: Record<string, { dibujados: number; de: number; poco_dibujado: boolean }>; sitios_que_faltarian: number; sin_espacio: Record<string, { mapa: number; con_candidatos: number; si_el_mapa_estuviera_completo: number }> };
};
/** Instalación que conoce Overture Places y que nadie ha dibujado en OpenStreetMap a menos de 150 m */
export type Candidato = Punto & { nombre: string; departamento: string; sin_espacio_cerca: number };

export const enGoogleMaps = ({ lat, lng }: Punto) => `https://www.google.com/maps/@?${new URLSearchParams({ api: "1", map_action: "map", center: `${lat.toFixed(5)},${lng.toFixed(5)}`, zoom: "18", basemap: "satellite" })}`;
export const enEditorOsm = ({ lat, lng }: Punto) => `https://www.openstreetmap.org/edit?editor=id#map=18/${lat.toFixed(5)}/${lng.toFixed(5)}`;
