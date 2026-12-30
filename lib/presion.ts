import type { Aporte } from "./aportes";
import type { Espacio } from "./datos";

/** lat, lng, habitantes y jugadores simultáneos disponibles por cada 10,000 habitantes */
export type CeldaPresion = [number, number, number, number];
/** lat, lng, habitantes y uno o dos valores; nulo es «sin dato» */
export type CeldaValor = [number, number, number, ...(number | null)[]];
export type EspacioPresion = { departamento: string | null; jugadores: Record<string, number>; dependen: Record<string, number[]> };
/** Por calle; `_recta` es la misma cuenta en línea recta, que sirve de piso */
export type MedidaBase = { habitantes: number; sin_espacio: number; pct_sin_espacio: number; pct_sin_espacio_recta: number };
export type Medida = MedidaBase & { espacios: number; jugadores: number; dependen_por_espacio: number | null };
type Por<M> = Record<Deporte, Record<string, M>>;
type PorDeporte = Por<Medida>;
export type ResumenPresion = {
  total: PorDeporte; departamentos: Record<string, PorDeporte>; municipios: Record<string, Por<MedidaBase> & { nombre: string; departamento: string }>; poblacion: number; espacios_mapeados: number; espacios_usados: number;
  descartados_por_doble_dibujo: number; descartados_por_ser_pieza: number; descartados_por_acceso_cerrado: number; sin_dato_de_acceso: number;
};
export type Deporte = "todos" | "futbol" | "baloncesto";
export type Ficha = { espacio: Espacio; jugadores: number; dependen: number };

export const DEPORTES_MODELO: Record<Deporte, { nombre: string; un: string; ninguno: string; uno: string }> = {
  todos: { nombre: "Cualquier deporte", un: "un espacio", ninguno: "ningún espacio deportivo mapeado", uno: "uno" },
  futbol: { nombre: "Fútbol y futsal", un: "una cancha de fútbol", ninguno: "ninguna cancha de fútbol mapeada", uno: "una" },
  baloncesto: { nombre: "Baloncesto", un: "una cancha de baloncesto", ninguno: "ninguna cancha de baloncesto mapeada", uno: "una" },
};

/** Duración supuesta de una sesión, en horas */
export const SESION = 1.5;
/** Horas supuestas de uso a la semana: bajo, medio y alto */
export const HORAS = { min: 14, medio: 42, max: 84 };

export const turnos = (jugadores: number, horas: number) => (jugadores * horas) / SESION;

/** De cada 100 personas, cuántas podrían practicar una vez por semana */
export const alcanza = (jugadores: number, personas: number, horas: number) => (personas > 0 ? Math.min(100, (100 * turnos(jugadores, horas)) / personas) : 100);

export const TRAMOS_PRESION = [
  { hasta: 0, texto: "Nadie: no hay ninguno cerca", color: "#3a1f78" },
  { hasta: 10, texto: "Menos de 10", color: "#6f51bf" },
  { hasta: 25, texto: "10 a 25", color: "#a48ee0" },
  { hasta: 50, texto: "25 a 50", color: "#cdbff0" },
  { hasta: 100, texto: "Más de 50", color: "#ece6fa" },
];
export const colorPresion = (v: number, horas: number) => {
  const p = alcanza(v, 10000, horas);
  return (v === 0 ? TRAMOS_PRESION[0] : p < 10 ? TRAMOS_PRESION[1] : p < 25 ? TRAMOS_PRESION[2] : p < 50 ? TRAMOS_PRESION[3] : TRAMOS_PRESION[4]).color;
};

/** La población es estimada: mostrarla persona por persona sería fingir precisión */
export const aprox = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(2)} millones de` : (n >= 1000 ? Math.round(n / 100) * 100 : Math.round(n / 10) * 10).toLocaleString("en-US");

export const asistencias = (a: Pick<Aporte, "personas_dia" | "dias_semana">) => a.personas_dia * a.dias_semana;
