import type { Punto } from "./mapa";
import { type Entidad, metros } from "./datos";

/** Supuesto: un paso largo de una persona adulta */
export const PASO_M = 0.75;
/** A esta distancia de un espacio que ya está en el mapa se pregunta si es el mismo */
export const VECINO_M = 60;
const PAIS = { lat: [13, 14.5], lng: [-90.2, -87.6] };
export const enElPais = (p: Punto) => p.lat >= PAIS.lat[0] && p.lat <= PAIS.lat[1] && p.lng >= PAIS.lng[0] && p.lng <= PAIS.lng[1];

/** Largo y ancho que piden los reglamentos (FIFA, FIBA, FIVB, ITF), en metros. Las de medida única llevan 10 % de margen. */
const REGLAMENTO: { deportes: string[]; nombre: string; largo: [number, number]; ancho: [number, number] }[] = [
  { deportes: ["futbol"], nombre: "fútbol 11", largo: [90, 120], ancho: [45, 90] },
  { deportes: ["futsal"], nombre: "futsal", largo: [25, 42], ancho: [16, 25] },
  { deportes: ["baloncesto"], nombre: "baloncesto", largo: [25.2, 30.8], ancho: [13.5, 16.5] },
  { deportes: ["tenis"], nombre: "tenis", largo: [21.4, 26.1], ancho: [9.9, 12.1] },
  { deportes: ["voleibol"], nombre: "voleibol", largo: [16.2, 19.8], ancho: [8.1, 9.9] },
];

/** Con qué deporte de los elegidos coincide la medida. Vacío no es un error: hay canchas de cualquier tamaño. */
export const reglamentarias = (largo: number, ancho: number, deportes: string[]) =>
  REGLAMENTO.filter((r) => r.deportes.some((d) => deportes.includes(d)) && largo >= r.largo[0] && largo <= r.largo[1] && ancho >= r.ancho[0] && ancho <= r.ancho[1]).map((r) => r.nombre);

/** El espacio dibujado más cercano al punto. No mira parques ni juegos infantiles. */
export function masCercano(p: Punto, espacios: Entidad[]) {
  let mejor: { espacio: Entidad; metros: number } | null = null;
  for (const e of espacios) {
    if (e.properties.fuera === "uso" || e.properties.fuera === "pieza") continue;
    const d = metros(p.lat, p.lng, e.properties.lat, e.properties.lng);
    if (!mejor || d < mejor.metros) mejor = { espacio: e, metros: d };
  }
  return mejor;
}

export type Lectura = Punto & { precision: number };
const BUENA_M = 8, ESPERA_MS = 20000;

/** Escucha el GPS hasta que la señal sea buena o pasen 20 segundos y se queda con la lectura más precisa.
 *  No promedia: las lecturas seguidas arrastran el mismo error y el promedio parecería más exacto de lo que es. */
export function afinarGps(alMejorar: (l: Lectura) => void, alTerminar: (l: Lectura | null) => void) {
  let mejor: Lectura | null = null, abierto = true;
  const cerrar = () => {
    if (!abierto) return;
    abierto = false;
    navigator.geolocation.clearWatch(escucha);
    clearTimeout(reloj);
    alTerminar(mejor);
  };
  const escucha = navigator.geolocation.watchPosition(({ coords: c }) => {
    if (!abierto || (mejor && c.accuracy >= mejor.precision)) return;
    mejor = { lat: c.latitude, lng: c.longitude, precision: c.accuracy };
    alMejorar(mejor);
    if (c.accuracy <= BUENA_M) cerrar();
  }, (e) => { if (e.code === 1 || !mejor) cerrar(); }, { enableHighAccuracy: true, timeout: ESPERA_MS, maximumAge: 0 });
  const reloj = setTimeout(cerrar, ESPERA_MS);
  return cerrar;
}
