import "server-only";
import pais from "@/analisis/paises/sv.json";
import type { Municipios } from "./perfil";
import { tramo } from "./solicitudes";

export const MUNICIPIOS: Municipios = Object.entries(pais.territorio).map(([d, ms]) => ({
  departamento: d, municipios: Object.keys(ms).map((m) => [`${pais.codigo}.${tramo(d)}.${tramo(m)}`, m]),
}));
export const esMunicipio = (c: unknown) => MUNICIPIOS.some((d) => d.municipios.some(([codigo]) => codigo === c));
