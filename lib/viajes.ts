import { entero } from "./datos";

/** Nombre, departamento, lat, lng, personas ocupadas, cuántas trabajan en otro distrito, 1 si es metropolitano. Null: es de otro territorio */
export type Distrito = [string, string, number, number, number | null, number | null, 0 | 1];
/** Origen, destino, personas, km y minutos en carro sin tráfico. Null: no se llega por calle */
export type Viaje = [number, number, number, number | null, number | null];
/** Los flujos vienen de mayor a menor. Los de menos de 10 personas no se publican, para no señalar a nadie */
export type Viajes = { distritos: Record<string, Distrito>; flujos: Viaje[] };
/** Qué se dibuja: el destino más común de cada distrito, los trayectos con más gente, o todo lo de un distrito */
export type ModoViajes = "principal" | "mayores";
export type Trazo = { de: [number, number]; a: [number, number]; destino: string; personas: number; llega: boolean; texto: string };
export type Centro = { codigo: number; nombre: string; departamento: string; metro: boolean; lat: number; lng: number; distritos: number; llegan: number };

export const COLORES_VIAJE = { sale: "#b5460f", llega: "#2f5d8a" };
/** Cuántos trayectos se dibujan. Con todos, cientos de viajes de 10 personas pesan a la vista más que uno de mil */
export const DIBUJADOS = { pais: 80, departamento: 40, distrito: 15 };
const suma = (f: Viaje[]) => f.reduce((s, x) => s + x[2], 0);

/** Los que salen de los distritos del territorio. Sin departamento, todos */
export const queSalen = (v: Viajes, depto: string) => (depto ? v.flujos.filter(([o]) => v.distritos[o][1] === depto) : v.flujos);

/** El destino con más gente de cada distrito: como vienen ordenados, es el primero que aparece */
export function principales(v: Viajes, depto: string) {
  const vistos = new Set<number>();
  return queSalen(v, depto).filter(([o]) => !vistos.has(o) && vistos.add(o));
}

/** Los lugares adonde más distritos mandan a su gente. `llegan` cuenta solo a quienes salen del territorio que se mira */
export function centros(v: Viajes, depto: string): Centro[] {
  const llegan = new Map<number, number>(), distritos = new Map<number, number>();
  for (const [, d, n] of queSalen(v, depto)) llegan.set(d, (llegan.get(d) ?? 0) + n);
  for (const [, d] of principales(v, depto)) distritos.set(d, (distritos.get(d) ?? 0) + 1);
  return [...distritos].map(([k, n]): Centro => { const x = v.distritos[k]; return { codigo: k, nombre: x[0], departamento: x[1], metro: x[6] === 1, lat: x[2], lng: x[3], distritos: n, llegan: llegan.get(k)! }; })
    .sort((a, b) => b.distritos - a.distritos || b.llegan - a.llegan);
}

/** Reparto y promedios de los viajes que salen del territorio */
export function balance(v: Viajes, depto: string) {
  const f = queSalen(v, depto), total = suma(f), metro = (k: number) => v.distritos[k][6] === 1, medibles = f.filter((x) => x[3] != null);
  const pct = (cual: (x: Viaje) => boolean) => (total ? (100 * suma(f.filter(cual))) / total : 0), media = (i: 3 | 4) => medibles.reduce((s, x) => s + x[i]! * x[2], 0) / suma(medibles);
  return { total, km: media(3), min: media(4), alMetro: pct(([, d]) => metro(d)), sinMetro: pct(([o, d]) => !metro(o) && !metro(d)), adentro: pct(([, d]) => v.distritos[d][1] === depto) };
}

export const deDistrito = (v: Viajes, k: number) => ({ salen: v.flujos.filter(([o]) => o === k), llegan: v.flujos.filter(([, d]) => d === k) });

/** Lo que se dibuja en el mapa según lo que la persona eligió */
export function trazos(v: Viajes, depto: string, modo: ModoViajes, distrito: number | null): Trazo[] {
  const flujos = distrito != null ? Object.values(deDistrito(v, distrito)).flatMap((f) => f.slice(0, DIBUJADOS.distrito)).sort((a, b) => b[2] - a[2]) : modo === "principal" ? principales(v, depto) : v.flujos.slice(0, depto ? DIBUJADOS.departamento : DIBUJADOS.pais);
  return flujos.map(([o, d, n, km]) => {
    const a = v.distritos[o], b = v.distritos[d], salen = a[5];
    const parte = distrito == null && modo === "principal" && salen ? `, ${((100 * n) / salen).toFixed(0)} % de quienes salen de ${a[0]}` : "";
    return { de: [a[2], a[3]], a: [b[2], b[3]], destino: b[0], personas: n, llega: d === distrito, texto: `${a[0]} → ${b[0]}: ${entero(n)} personas${parte}${km == null ? "" : `, ${km.toFixed(1)} km por calle`}` };
  });
}
