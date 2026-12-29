import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { baseConfigurada, llamar } from "./base";
import { normalizar } from "./perfil";
import type { Acceso } from "./solicitudes";

const GALLETA = "__Host-onid-institucion";
const DIAS = 7;

/** Lo único que conoce la base. Un enlace no sirve de clave ni al revés. */
const resumir = (que: "clave" | "enlace") => (v: string) => createHash("sha256").update(`onid-institucion-v1|${que}|${v}`).digest("hex");
export const resumenClave = resumir("clave"), resumenEnlace = resumir("enlace");
export const enlaceNuevo = () => randomBytes(24).toString("base64url");
export const esEnlace = (v: unknown): v is string => typeof v === "string" && /^[\w-]{32}$/.test(v);

const opciones = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;
export const abrirInstitucion = async (clave: string) => { (await cookies()).set(GALLETA, clave, { ...opciones, maxAge: DIAS * 86400 }); };
export const cerrarInstitucion = async () => { (await cookies()).set(GALLETA, "", { ...opciones, maxAge: 0 }); };

/** La cuenta que abre una clave, o null. Se pregunta a la base cada vez: al suspenderla o al vencer, deja de servir en el momento. */
export async function institucionDe(p_clave: string): Promise<Acceso | null> {
  const r = await llamar("institucion_ver", { p_clave });
  if (!r.ok) throw new Error(`la base respondió ${r.status}`);
  return r.json();
}
/** Resumen de la clave guardada en este aparato. Que exista no prueba que la cuenta siga: eso lo dice la base. */
export async function claveGuardada() {
  const c = normalizar((await cookies()).get(GALLETA)?.value);
  return c && resumenClave(c);
}
export async function institucionAbierta() {
  const p_clave = await claveGuardada();
  return p_clave && baseConfigurada() ? institucionDe(p_clave) : null;
}

let lista = false;
/** ¿La base ya tiene las cuentas (migración 0009)? Un «sí» se recuerda; un «no» se vuelve a preguntar. */
export async function institucionesDisponibles() {
  if (!baseConfigurada()) return false;
  if (!lista) lista = (await llamar("institucion_ver", { p_clave: "" })).ok;
  return lista;
}
