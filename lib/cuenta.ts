import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { baseConfigurada, firmar, llamar } from "./base";
import { normalizar } from "./perfil";

const GALLETA = "__Host-onid-cuenta";
const DIAS = 180;
// Sin letras ni números que se confundan al copiarlos a mano (0/O, 1/I/L, U/V). 20 de 30 posibles: no se puede adivinar probando.
const ALFABETO = "ABCDEFGHJKMNPQRSTVWXYZ23456789";

export const claveNueva = () => Array.from({ length: 20 }, () => ALFABETO[randomInt(ALFABETO.length)]).join("");
/** Lo único que conoce la base. La clave no viaja hasta allá. */
export const resumen = (clave: string) => createHash("sha256").update(`onid-cuenta-v1|${clave}`).digest("hex");

const opciones = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;
export const abrirCuenta = async (clave: string) => { (await cookies()).set(GALLETA, clave, { ...opciones, maxAge: DIAS * 86400 }); };
export const cerrarCuenta = async () => { (await cookies()).set(GALLETA, "", { ...opciones, maxAge: 0 }); };
/** Resumen de la clave guardada en este aparato, o null. Que exista no prueba que la cuenta siga: eso lo dice la base. */
export async function cuentaAbierta() {
  const c = normalizar((await cookies()).get(GALLETA)?.value);
  return c && resumen(c);
}

/** El identificador de la cuenta abierta, o null si no hay o si ya no existe */
export async function idCuenta(): Promise<string | null> {
  const p_clave = await cuentaAbierta();
  if (!p_clave) return null;
  const r = await llamar("cuenta_id", { p_clave });
  return r.ok ? ((await r.json()) as string | null) : null;
}

let lista = false;
/** ¿La base ya tiene las cuentas (migración 0008)? Un «sí» se recuerda; un «no» se vuelve a preguntar. */
export async function cuentasDisponibles() {
  if (!baseConfigurada()) return false;
  if (!lista) lista = (await llamar("cuenta_id", { p_clave: "" })).ok;
  return lista;
}

/** Comprobante de que un aporte lo envió quien lo presenta. Se entrega al guardarlo; sin él, nadie se suma aportes ajenos. */
const sello = (id: string) => firmar(`aporte-suelto|${id}`).slice(0, 32);
export const comprobante = (id: string) => `${id}.${sello(id)}`;
export const comprobados = (v: unknown) => (Array.isArray(v) ? v.slice(0, 20) : []).flatMap((c) => {
  const [id, s] = typeof c === "string" ? c.split(".") : [];
  return id && s?.length === 32 && timingSafeEqual(Buffer.from(sello(id)), Buffer.from(s.replace(/[^0-9a-f]/g, "x"))) ? [id] : [];
});
