import "server-only";
import patrones from "@/datos/analisis/sv/patrones.json";

/** Qué tan completo está el mapa. Del archivo del análisis solo salen a las páginas públicas estos conteos */
export const mapeo = patrones.mapeo;
export const pocoDibujados = Object.entries(mapeo.departamentos).filter(([, d]) => d.poco_dibujado);
