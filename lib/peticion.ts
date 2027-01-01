import "server-only";

export const responder = (dato: unknown, status = 200) =>
  Response.json(dato, { status, headers: { "Cache-Control": "private, no-store" } });

/** Desde qué conexión llaman. En IPv6 cada conexión recibe miles de millones de direcciones: se cuenta su bloque (/64), o rotarlas se saltaría los topes. */
export function direccion(r: Request) {
  const ip = (r.headers.get("x-real-ip") ?? r.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local").toLowerCase();
  const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (v4 || !ip.includes(":")) return v4?.[1] ?? ip;
  const [antes, despues] = ip.split("::").map((l) => l.split(":").filter(Boolean));
  const grupos = despues ? [...antes, ...Array<string>(Math.max(0, 8 - antes.length - despues.length)).fill("0"), ...despues] : antes;
  return grupos.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}

/** Rechaza envíos que no salen de la propia página */
export function mismoOrigen(r: Request) {
  try {
    return new URL(r.headers.get("origin") ?? "").host === r.headers.get("host");
  } catch {
    return false;
  }
}

/** Lee un cuerpo JSON pequeño (`maximo` en bytes). null = no es un objeto válido o pesa demasiado */
export async function leerObjeto(r: Request, maximo = 8192): Promise<Record<string, unknown> | null> {
  if (Number(r.headers.get("content-length") ?? 0) > maximo) return null;
  // El tamaño declarado puede faltar: se deja de leer al pasarse, no después
  const lector = r.body?.getReader(), partes: Uint8Array[] = [];
  for (let peso = 0; lector; ) {
    const { done, value } = await lector.read();
    if (done) break;
    if ((peso += value.length) > maximo) { await lector.cancel(); return null; }
    partes.push(value);
  }
  try {
    const o: unknown = JSON.parse(Buffer.concat(partes).toString("utf8"));
    return o && typeof o === "object" && !Array.isArray(o) ? (o as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const VENTANA = 15 * 60_000;
/** Tope de intentos cada 15 minutos. Vive en la memoria de cada instancia del servidor; el de la contraseña también se lleva en la base (`excedidoEnBase`). */
export function tope() {
  const intentos = new Map<string, number[]>();
  return {
    excedido(quien: string, maximo: number) {
      const ahora = Date.now();
      if (intentos.size > 5000) intentos.clear();
      const v = (intentos.get(quien) ?? []).filter((t) => t > ahora - VENTANA);
      if (v.length >= maximo) return true;
      intentos.set(quien, [...v, ahora]);
      return false;
    },
    olvidar: (quien: string) => intentos.delete(quien),
  };
}
