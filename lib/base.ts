import "server-only";
import { createHmac } from "node:crypto";

const URL_BASE = process.env.SUPABASE_URL ?? "https://iaolmlfrzjaafmklkoju.supabase.co";
const llave = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const baseConfigurada = () => llave() !== "";

/** Solo la usa el servidor: la clave no sale de aquí. */
export const tabla = (nombre: "aportes_publicos" | "solicitudes_acceso", metodo: "GET" | "POST" | "PATCH" | "DELETE", filtro: Record<string, string> = {}, cuerpo?: unknown) =>
  pedir(nombre, metodo, filtro, cuerpo);

type Funcion = "id" | "crear" | "ver" | "perfil" | "clave" | "vincular" | "retirar" | "borrar";
/** Las cuentas no se leen como tabla: cada función de la base exige la clave de quien pregunta (migración 0008) */
export const llamar = (funcion: `cuenta_${Funcion}`, datos: { p_clave: string } & Record<string, unknown>) => pedir(`rpc/${funcion}`, "POST", {}, datos);

function pedir(ruta: string, metodo: string, filtro: Record<string, string>, cuerpo?: unknown) {
  const url = new URL(`/rest/v1/${ruta}`, URL_BASE);
  for (const [k, v] of Object.entries(filtro)) url.searchParams.set(k, v);
  return fetch(url, {
    method: metodo,
    headers: { apikey: llave(), Authorization: `Bearer ${llave()}`, "Content-Type": "application/json", Prefer: metodo === "POST" && !filtro.select && !ruta.startsWith("rpc/") ? "return=minimal" : "return=representation" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

export const firmar = (texto: string) => createHmac("sha256", llave()).update(texto).digest("hex");
/** Cambia cada día y no permite recuperar de quién es: solo sirve para el tope diario */
export const huella = (quien: string) => firmar(`${new Date().toISOString().slice(0, 10)}|${quien}`).slice(0, 32);
