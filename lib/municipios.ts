import "server-only";
import pais from "@/analisis/paises/sv.json";
import type { Municipios } from "./perfil";

/** Igual que en analisis/territorio.py: el código es la ruta sin tildes ni espacios */
const tramo = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

export const MUNICIPIOS: Municipios = Object.entries(pais.territorio).map(([d, ms]) => ({
  departamento: d, municipios: Object.keys(ms).map((m) => [`${pais.codigo}.${tramo(d)}.${tramo(m)}`, m]),
}));
export const esMunicipio = (c: unknown) => MUNICIPIOS.some((d) => d.municipios.some(([codigo]) => codigo === c));
