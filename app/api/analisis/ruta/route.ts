import { type Deporte, DEPORTES_MODELO } from "@/lib/presion";
import { enTerritorio, permitir } from "@/lib/mirada";
import { responder, tope } from "@/lib/peticion";
import { buscarAlcance, buscarRutas, cargarGente, cargarRed } from "@/lib/red";
import { leerCapa } from "@/lib/capasServidor";
import type { EspacioPresion } from "@/lib/presion";
import { BIT, type Lejos } from "@/lib/traslado";

// Buscar caminos cuesta: alcanza para 20 consultas por minuto por cuenta
const { excedido } = tope();
const esLejos = (d: string): d is Lejos => Object.hasOwn(BIT, d);

/** Recorridos desde un punto a los espacios más cercanos por calle, o con `que=alcance`, hasta dónde se llega caminando. El punto no se guarda ni sale de este servidor. */
export async function GET(r: Request) {
  const quien = await permitir(r);
  if (quien instanceof Response) return quien;
  const q = new URL(r.url).searchParams;
  const numero = (k: string) => (q.get(k)?.trim() ? Number(q.get(k)) : NaN);
  const lat = numero("lat"), lng = numero("lng"), modo = q.get("modo"), destino = q.get("destino") ?? "";
  if (!(lat > 13 && lat < 14.5 && lng > -90.2 && lng < -87.6)) return responder({ error: "El punto está fuera de El Salvador." }, 400);
  if (modo !== "pie" && modo !== "carro") return responder({ error: "Modo no válido." }, 400);
  if (!esLejos(destino) && !Object.hasOwn(DEPORTES_MODELO, destino)) return responder({ error: "Destino no válido." }, 400);
  if (quien.departamento && !(await enTerritorio(quien.departamento, lat, lng))) return responder({ error: `Ese punto está fuera de su territorio. Su acceso cubre ${quien.departamento}.` }, 403);
  if (quien.cuenta && excedido(quien.cuenta.nombre, 300)) return responder({ error: "Demasiadas consultas seguidas. Espere unos minutos." }, 429);

  const [[red, accesos], espacios] = await Promise.all([cargarRed(), leerCapa<Record<string, EspacioPresion>>("espacios")]);
  const ids = esLejos(destino) ? Object.keys(accesos).filter((k) => accesos[k][2] & BIT[destino]) : Object.keys(espacios).filter((k) => espacios[k].jugadores[destino as Deporte]);
  if (q.get("que") === "alcance") {
    const alcance = buscarAlcance(red, accesos, await cargarGente(), { lat, lng }, new Set(ids));
    return alcance ? responder(alcance) : responder({ error: "No hay ninguna calle mapeada cerca de ese punto." }, 404);
  }
  const rutas = buscarRutas(red, accesos, { lat, lng }, new Set(ids), modo, 4);
  return rutas ? responder(rutas) : responder({ error: "No hay ninguna calle mapeada cerca de ese punto." }, 404);
}
