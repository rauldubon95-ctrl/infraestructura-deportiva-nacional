import "server-only";
import patrones from "@/datos/analisis/sv/patrones.json";
import traslado from "@/datos/analisis/sv/traslado_resumen.json";

/** Del análisis solo salen a las páginas públicas estas cifras: qué tan completo está el mapa y cuánto pesa la forma de clasificar las sedes */
export const mapeo = patrones.mapeo;
export const variantes = traslado.variantes;
export const pocoDibujados = Object.entries(mapeo.departamentos).filter(([, d]) => d.poco_dibujado);
