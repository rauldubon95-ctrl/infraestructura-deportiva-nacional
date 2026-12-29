import "server-only";

const llave = () => process.env.RESEND_API_KEY ?? "", remitente = () => process.env.CORREO_REMITENTE ?? "";
/** Apagado mientras falte la clave o el remitente: entonces el enlace se entrega a mano */
export const correoConfigurado = () => llave() !== "" && remitente() !== "";

/** Envía un correo de texto con Resend. Nunca lanza: si no sale, devuelve false y quien llama lo dice. */
export async function enviarCorreo(para: string, asunto: string, texto: string) {
  if (!correoConfigurado()) return false;
  try {
    const r = await fetch(new URL("/emails", process.env.RESEND_URL ?? "https://api.resend.com"), {
      method: "POST",
      headers: { Authorization: `Bearer ${llave()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: remitente(), to: [para], subject: asunto, text: texto }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) console.error("correo: el servicio respondió", r.status);
    return r.ok;
  } catch (e) {
    console.error("correo: sin conexión con el servicio", (e as Error).name);
    return false;
  }
}
