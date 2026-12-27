import "server-only";
import patrones from "@/datos/analisis/sv/patrones.json";
import presion from "@/datos/analisis/sv/resumen.json";
import sedesJson from "@/datos/analisis/sv/presion_sedes.json";
import traslado from "@/datos/analisis/sv/traslado_resumen.json";
import type { PresionSedes } from "./sedes";

/** Lo que la página pública muestra del modelo: el país y los departamentos. El detalle por municipio se queda en /analisis. */
export type Lado = 1 | 0 | -1;
const sedes = sedesJson as unknown as PresionSedes;
const RADIOS = ["1", "2", "3"] as const;

export const total = presion.total, junto = presion.concentracion;
export const sede = { municipal: sedes.municipal, nacional: sedes.nacional };
export const azar = patrones.azar.todos["2"], siFaltaraUnTercio = patrones.mapeo.sin_espacio["2"].si_el_mapa_estuviera_completo;
const zonas = traslado.zonas.todos["2"].pais, gana = zonas.reduce((a, z) => a + z.gana, 0);
export const intervencion = { canchas: zonas.length, gana, pct: (100 * gana) / total.todos["2"].sin_espacio };

export const departamentos = Object.entries(presion.departamentos).map(([nombre, d]) => ({
  nombre,
  /** Porcentaje sin espacio a 1, 2 y 3 km por calle */
  pie: RADIOS.map((r) => d.todos[r].pct_sin_espacio),
  ladoPie: d.firme.todos.lado as Lado,
  municipal: sedes.municipal.departamentos[nombre],
  nacional: sedes.nacional.departamentos[nombre],
}));
