import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export type NombreCapa = "celdas" | "espacios" | "resumen" | "presion_sedes" | "celdas_sedes" | "traslado" | "traslado_resumen" | "paradas" | "movilidad" | "pico" | "patron" | "patrones" | "candidatos" | "viajes";

export type Celdas = { columnas: string[]; departamentos: string[]; lado_m: number; filas: (number | null)[][] };

const memoria = new Map<NombreCapa, Promise<unknown>>();

/** Lee una capa de datos/analisis y la deja en memoria. Un fallo de lectura no se recuerda. */
export function leerCapa<T>(nombre: NombreCapa): Promise<T> {
  let capa = memoria.get(nombre);
  if (!capa) {
    capa = readFile(join(process.cwd(), "datos/analisis/sv", `${nombre}.json`), "utf8").then(JSON.parse);
    capa.catch(() => memoria.delete(nombre));
    memoria.set(nombre, capa);
  }
  return capa as Promise<T>;
}
