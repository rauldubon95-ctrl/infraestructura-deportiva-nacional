import "server-only";
import { createHmac } from "node:crypto";

const URL_BASE = process.env.SUPABASE_URL ?? "https://iaolmlfrzjaafmklkoju.supabase.co";
const llave = () => process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

export const baseConfigurada = () => llave() !== "";

/** Solo la usa el servidor: la clave no sale de aquí. */
export async function tabla(nombre: "aportes_publicos" | "solicitudes_acceso", metodo: "GET" | "POST" | "PATCH" | "DELETE", filtro: Record<string, string> = {}, cuerpo?: unknown) {
  const url = new URL(`/rest/v1/${nombre}`, URL_BASE);
  for (const [k, v] of Object.entries(filtro)) url.searchParams.set(k, v);
  return fetch(url, {
    method: metodo,
    headers: { apikey: llave(), Authorization: `Bearer ${llave()}`, "Content-Type": "application/json", Prefer: metodo === "POST" ? "return=minimal" : "return=representation" },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
}

/** Cambia cada día y no permite recuperar la dirección: solo sirve para el tope diario */
export const huella = (ip: string) =>
  createHmac("sha256", llave()).update(`${new Date().toISOString().slice(0, 10)}|${ip}`).digest("hex").slice(0, 32);
