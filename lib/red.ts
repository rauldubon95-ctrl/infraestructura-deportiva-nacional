import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { type Alcance, MINUTOS_ALCANCE, type ModoRuta, type Ruta } from "./traslado";

/** Red vial que escribe analisis/red.py. Las velocidades y permisos deben coincidir con los de ese programa. */
const KMH = [75, 60, 50, 45, 35, 25, 20, 12, 15, 12, 20, 0, 0, 0, 0, 0, 0];
const IDA = 1, VUELTA = 2, PIE = 4;
const A_PIE = 4500 / 60; // metros por minuto
const M_GRADO = 111_195;

type Grafo = {
  lat: Float64Array; lng: Float64Array;
  /** Arcos que salen de cada nodo: `inicio[n]` a `inicio[n + 1]` */
  inicio: Int32Array; hacia: Int32Array; metros: Float32Array; minutos: Float32Array; permiso: Uint8Array;
  cuadros: Map<number, number[]>;
};
/** Entradas a pie, entradas en carro (nodo, metros, nodo, metros…) y 1 si es estadio, 2 si es una instalación del INDES */
export type Accesos = Record<string, [number[], number[], 0 | 1 | 2]>;

const cuadro = (lat: number, lng: number) => Math.floor(lat * 100) * 100_000 + Math.floor((lng + 180) * 100);

function armar(b: Buffer): Grafo {
  const datos = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  const [n, m] = new Int32Array(datos, 0, 2);
  let p = 8;
  const enteros = (k: number) => { const x = new Int32Array(datos, p, k); p += 4 * k; return x; };
  const suma = (x: Int32Array) => { for (let i = 1; i < x.length; i++) x[i] += x[i - 1]; return x; };
  const lat = Float64Array.from(suma(enteros(n)), (x) => x / 1e5), lng = Float64Array.from(suma(enteros(n)), (x) => x / 1e5);
  const a = suma(enteros(m)), dif = enteros(m);
  const largo = new Uint16Array(datos, p, m); p += 2 * m;
  const clase = new Uint8Array(datos, p, m); p += m;
  const permisos = new Uint8Array(datos, p, m);

  const inicio = new Int32Array(n + 1);
  for (let k = 0; k < m; k++) { inicio[a[k] + 1]++; inicio[a[k] + dif[k] + 1]++; }
  for (let i = 0; i < n; i++) inicio[i + 1] += inicio[i];
  const libre = inicio.slice(), hacia = new Int32Array(2 * m), metros = new Float32Array(2 * m), minutos = new Float32Array(2 * m), permiso = new Uint8Array(2 * m);
  const poner = (de: number, x: number, k: number, carro: boolean) => {
    const q = libre[de]++, v = KMH[clase[k]];
    hacia[q] = x; metros[q] = largo[k] / 10; minutos[q] = v ? (largo[k] / 10 / v) * 0.06 : Infinity;
    permiso[q] = (permisos[k] & PIE) | (carro && v ? IDA : 0);
  };
  for (let k = 0; k < m; k++) {
    poner(a[k], a[k] + dif[k], k, (permisos[k] & IDA) > 0);
    poner(a[k] + dif[k], a[k], k, (permisos[k] & VUELTA) > 0);
  }
  const cuadros = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const c = cuadro(lat[i], lng[i]), l = cuadros.get(c);
    if (l) l.push(i); else cuadros.set(c, [i]);
  }
  return { lat, lng, inicio, hacia, metros, minutos, permiso, cuadros };
}

const carpeta = join(process.cwd(), "datos/analisis/sv");
let red: Promise<[Grafo, Accesos]> | null = null;
export function cargarRed() {
  red ??= Promise.all([readFile(join(carpeta, "red.bin.br")).then((b) => armar(brotliDecompressSync(b))), readFile(join(carpeta, "accesos.json"), "utf8").then((t) => JSON.parse(t) as Accesos)])
    .catch((e) => { red = null; throw e; });
  return red;
}

/** Nodo más cercano al punto por donde se puede pasar en ese modo, y metros en línea recta hasta él */
function enganchar(g: Grafo, lat: number, lng: number, permiso: number) {
  const kx = Math.cos((lat * Math.PI) / 180);
  let mejor = -1, d2 = Infinity;
  for (let anillo = 0; anillo <= 8; anillo++) {
    for (let i = -anillo; i <= anillo; i++) for (let j = -anillo; j <= anillo; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== anillo) continue;
      for (const n of g.cuadros.get(cuadro(lat + i / 100, lng + j / 100)) ?? []) {
        const d = (g.lat[n] - lat) ** 2 + ((g.lng[n] - lng) * kx) ** 2;
        if (d >= d2) continue;
        let pasa = false;
        for (let q = g.inicio[n]; q < g.inicio[n + 1] && !pasa; q++) pasa = (g.permiso[q] & permiso) > 0;
        if (pasa) { mejor = n; d2 = d; }
      }
    }
    // Un anillo más allá del primer hallazgo ya no puede tener uno más cercano
    if (mejor >= 0 && Math.sqrt(d2) < anillo * 0.01 * kx) break;
  }
  return mejor < 0 ? null : { nodo: mejor, metros: Math.sqrt(d2) * M_GRADO };
}

/** Montículo binario de pares (costo, nodo), el menor primero */
function monticulo() {
  const mc: number[] = [], mn: number[] = [];
  return {
    hay: () => mc.length > 0,
    meter(c: number, x: number) {
      let i = mc.length; mc.push(c); mn.push(x);
      while (i > 0) { const p = (i - 1) >> 1; if (mc[p] <= c) break; mc[i] = mc[p]; mn[i] = mn[p]; i = p; }
      mc[i] = c; mn[i] = x;
    },
    sacar(): [number, number] {
      const r: [number, number] = [mc[0], mn[0]], c = mc.pop()!, x = mn.pop()!, l = mc.length;
      if (l) {
        let i = 0;
        for (;;) { let h = 2 * i + 1; if (h >= l) break; if (h + 1 < l && mc[h + 1] < mc[h]) h++; if (mc[h] >= c) break; mc[i] = mc[h]; mn[i] = mn[h]; i = h; }
        mc[i] = c; mn[i] = x;
      }
      return r;
    },
  };
}

/** Personas que entran a la red por cada nodo y a cuántos metros viven de él. Lo escribe analisis/traslado.py */
type Gente = { nodos: number[]; decimas: number[]; metros: number[] };
let gente: Promise<Map<number, [number, number]>> | null = null;
export function cargarGente() {
  gente ??= readFile(join(carpeta, "gente.json"), "utf8").then((t) => {
    const x = JSON.parse(t) as Gente, m = new Map<number, [number, number]>();
    let n = 0;
    x.nodos.forEach((d, i) => { n += d; m.set(n, [x.decimas[i] / 10, x.metros[i]]); });
    return m;
  }).catch((e) => { gente = null; throw e; });
  return gente;
}

/** Hasta dónde se llega caminando por calle: tramos recorridos, gente que vive ahí y espacios, por cada límite de minutos. */
export function buscarAlcance(g: Grafo, accesos: Accesos, personas: Map<number, [number, number]>, desde: { lat: number; lng: number }, destinos: Set<string>): Alcance | null {
  const e = enganchar(g, desde.lat, desde.lng, PIE), topes = MINUTOS_ALCANCE.map((m) => m * A_PIE), tope = topes[topes.length - 1];
  if (!e) return null;
  const costo = new Map([[e.nodo, e.metros]]), cola = monticulo(), firmes = new Set<number>();
  cola.meter(e.metros, e.nodo);
  while (cola.hay()) {
    const [c, x] = cola.sacar();
    if (c > tope) break;
    if (firmes.has(x)) continue;
    firmes.add(x);
    for (let q = g.inicio[x]; q < g.inicio[x + 1]; q++) {
      if (!(g.permiso[q] & PIE)) continue;
      const y = g.hacia[q], nuevo = c + g.metros[q];
      if (nuevo < (costo.get(y) ?? Infinity)) { costo.set(y, nuevo); cola.meter(nuevo, y); }
    }
  }
  const banda = (m: number) => topes.findIndex((t) => m <= t);
  const pasos = MINUTOS_ALCANCE.map((minutos) => ({ minutos, personas: 0, espacios: 0, tramos: [] as number[] }));
  // Cada tramo entre dos nodos alcanzados, una sola vez y en la banda de su extremo más lejano. Enteros de 1e-5 grados desde el punto: ocupan la mitad
  const la = Math.round(desde.lat * 1e5), lo = Math.round(desde.lng * 1e5), corto = (n: number): [number, number] => [Math.round(g.lat[n] * 1e5) - la, Math.round(g.lng[n] * 1e5) - lo];
  for (const x of firmes) {
    const cx = costo.get(x)!, p = personas.get(x);
    if (p) { const b = banda(cx + p[1]); if (b >= 0) pasos[b].personas += p[0]; }
    for (let q = g.inicio[x]; q < g.inicio[x + 1]; q++) {
      const y = g.hacia[q];
      if (y <= x || !(g.permiso[q] & PIE) || !firmes.has(y)) continue;
      pasos[banda(Math.max(cx, costo.get(y)!))].tramos.push(...corto(x), ...corto(y));
    }
  }
  for (const id of destinos) {
    const puertas = accesos[id]?.[0] ?? [];
    let m = Infinity;
    for (let k = 0; k < puertas.length; k += 2) m = Math.min(m, (firmes.has(puertas[k]) ? costo.get(puertas[k])! : Infinity) + puertas[k + 1]);
    const b = banda(m);
    if (b >= 0) pasos[b].espacios++;
  }
  // Lo de 30 minutos incluye lo de 15
  let n = 0, s = 0;
  return { origen: [la, lo], pasos: pasos.map((p) => ({ ...p, personas: Math.round(n += p.personas), espacios: (s += p.espacios) })) };
}

/** Los `cuantos` destinos más cercanos por la red, con su recorrido. A pie manda la distancia; en carro, el tiempo sin tráfico. */
export function buscarRutas(g: Grafo, accesos: Accesos, desde: { lat: number; lng: number }, destinos: Set<string>, modo: ModoRuta, cuantos: number): { acceso_m: number; rutas: Ruta[] } | null {
  const carro = modo === "carro", permiso = carro ? IDA : PIE, peso = carro ? g.minutos : g.metros;
  const e = enganchar(g, desde.lat, desde.lng, permiso);
  if (!e) return null;
  const en = new Map<number, [string, number][]>();
  for (const id of destinos) {
    const x = accesos[id];
    if (!x) continue;
    const puertas = x[carro ? 1 : 0];
    for (let k = 0; k < puertas.length; k += 2) {
      const l = en.get(puertas[k]);
      if (l) l.push([id, puertas[k + 1]]); else en.set(puertas[k], [[id, puertas[k + 1]]]);
    }
  }
  const costoAPie = (m: number) => (carro ? m / A_PIE : m);

  const n = g.lat.length, costo = new Float64Array(n).fill(Infinity), previo = new Int32Array(n).fill(-1), arco = new Int32Array(n).fill(-1);
  const { hay, meter, sacar } = monticulo(); // los repetidos viejos se saltan al salir
  costo[e.nodo] = costoAPie(e.metros);
  meter(costo[e.nodo], e.nodo);
  let hallados: { id: string; costo: number; nodo: number; entrada: number }[] = [];
  while (hay()) {
    const [c, x] = sacar();
    if (c > costo[x]) continue;
    // Ningún nodo pendiente puede mejorar a los ya hallados
    if (hallados.length >= cuantos && c >= hallados[cuantos - 1].costo) break;
    const aqui = en.get(x);
    // De cada espacio queda la entrada que da el camino más corto
    if (aqui) hallados = [...hallados, ...aqui.map(([id, m]) => ({ id, costo: c + costoAPie(m), nodo: x, entrada: m }))].sort((a, b) => a.costo - b.costo).filter((h, i, l) => l.findIndex((y) => y.id === h.id) === i);
    for (let q = g.inicio[x]; q < g.inicio[x + 1]; q++) {
      if (!(g.permiso[q] & permiso)) continue;
      const y = g.hacia[q], nuevo = c + peso[q];
      if (nuevo < costo[y]) { costo[y] = nuevo; previo[y] = x; arco[y] = q; meter(nuevo, y); }
    }
  }
  const redondo = (x: number) => Math.round(x * 1e5) / 1e5;
  return {
    acceso_m: Math.round(e.metros),
    rutas: hallados.slice(0, cuantos).map((h) => {
      let metros = e.metros + h.entrada;
      const linea: [number, number][] = [];
      for (let x = h.nodo; x >= 0; x = previo[x]) { linea.push([redondo(g.lat[x]), redondo(g.lng[x])]); if (arco[x] >= 0) metros += g.metros[arco[x]]; }
      return { id: h.id, metros: Math.round(metros), minutos: Math.round((carro ? h.costo : h.costo / A_PIE) * 10) / 10, linea: [[redondo(desde.lat), redondo(desde.lng)], ...linea.reverse()] as [number, number][] };
    }),
  };
}
