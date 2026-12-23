import "server-only";
import { createHash, createHmac, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const GALLETA = "__Host-onid";
const HORAS = 8;
export const LARGO_MINIMO = 12;

const clave = () => {
  const c = process.env.ADMIN_PASSWORD ?? "";
  return c.length >= LARGO_MINIMO ? c : null;
};

export const accesoConfigurado = () => clave() !== null;

// Derivar cuesta a propósito: una galleta robada no sirve para adivinar la contraseña a gran velocidad
let derivada: { de: string; llave: Buffer } | null = null;
const firmar = (texto: string, c: string) => {
  if (derivada?.de !== c) derivada = { de: c, llave: scryptSync(c, "onid-sesion-v1", 32) };
  return createHmac("sha256", derivada.llave).update(texto).digest("hex");
};
const iguales = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export const claveCorrecta = (intento: string) => {
  const c = clave();
  return c !== null && iguales(intento, c);
};

export async function haySesion() {
  const c = clave();
  const [vence, firma] = ((await cookies()).get(GALLETA)?.value ?? "").split(".");
  if (!c || !vence || !firma || !/^\d+$/.test(vence) || Number(vence) < Date.now()) return false;
  return iguales(firma, firmar(vence, c));
}

const opciones = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;

export async function abrirSesion() {
  const vence = String(Date.now() + HORAS * 3600_000);
  (await cookies()).set(GALLETA, `${vence}.${firmar(vence, clave()!)}`, { ...opciones, maxAge: HORAS * 3600 });
}

export async function cerrarSesion() {
  (await cookies()).set(GALLETA, "", { ...opciones, maxAge: 0 });
}
