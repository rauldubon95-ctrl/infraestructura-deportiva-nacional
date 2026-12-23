import "server-only";

export const responder = (dato: unknown, status = 200) =>
  Response.json(dato, { status, headers: { "Cache-Control": "private, no-store" } });

export const direccion = (r: Request) => r.headers.get("x-real-ip") ?? r.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";

/** Rechaza envíos que no salen de la propia página */
export function mismoOrigen(r: Request) {
  try {
    return new URL(r.headers.get("origin") ?? "").host === r.headers.get("host");
  } catch {
    return false;
  }
}

/** Lee un cuerpo JSON pequeño. null = no es un objeto válido o pesa demasiado */
export async function leerObjeto(r: Request, maximo = 8192): Promise<Record<string, unknown> | null> {
  if (Number(r.headers.get("content-length") ?? 0) > maximo) return null;
  const texto = await r.text();
  if (texto.length > maximo) return null;
  try {
    const o: unknown = JSON.parse(texto);
    return o && typeof o === "object" && !Array.isArray(o) ? (o as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
