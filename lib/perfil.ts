import type { Aporte, BARRERAS, DEPORTES_APORTE } from "./aportes";

/** Opciones del perfil deportivo. Deben coincidir con las reglas de supabase/migrations/0008_colaboradores.sql */
export const EDADES = { "18-24": "18 a 24", "25-34": "25 a 34", "35-44": "35 a 44", "45-59": "45 a 59", "60+": "60 o más" };
export const SEXOS = { mujer: "Mujer", hombre: "Hombre", otro: "Otro" };

export type Perfil = {
  deportes: (keyof typeof DEPORTES_APORTE)[] | null; quisiera: (keyof typeof DEPORTES_APORTE)[] | null; barreras: (keyof typeof BARRERAS)[] | null;
  dias_semana: number | null; edad: keyof typeof EDADES | null; sexo: keyof typeof SEXOS | null; municipio: string | null;
};
export type Cuenta = { desde: string; consentimiento: string; perfil: Perfil; aportes: Aporte[] };
/** Un departamento y sus municipios: [código, nombre] */
export type Municipios = { departamento: string; municipios: [string, string][] }[];

/** Fecha del texto que se acepta. Si el texto cambia, cambia la fecha: la base guarda cuál aceptó cada quien. */
export const VERSION_CONSENTIMIENTO = "2026-12-30";
export const CONSENTIMIENTO: [string, string][] = [
  ["Qué se guarda", "Los aportes que envíe con la cuenta abierta y lo que quiera contestar de su perfil: deportes, días, barreras, rango de edad, sexo y municipio. También la fecha en que aceptó esto y un código del día que frena registros masivos. No pedimos nombre, correo ni teléfono."],
  ["Para qué", "Para mostrarle si su aporte se aceptó, y para calcular qué deportes se practican, cuáles faltan y qué lo impide."],
  ["Quién lo ve", "El equipo que revisa ve sus aportes y que vienen de una misma cuenta. A las instituciones con acceso les llega solo el promedio de cada lugar, y si lo contaron al menos tres personas. El perfil solo se usa sumado con el de mucha gente; nunca se publica persona por persona."],
  ["Hasta cuándo", "Hasta que usted borre la cuenta, aquí mismo y sin pedir permiso. El perfil se elimina y los aportes quedan sin relación con usted."],
];

const LETRAS = 20;
/** Para mostrar y copiar: ABCD-EFGH-… */
export const separar = (clave: string) => clave.match(/.{1,4}/g)?.join("-") ?? "";
/** Acepta la clave con guiones, espacios o minúsculas. null = no tiene la forma de una clave */
export const normalizar = (v: unknown) => {
  const c = typeof v === "string" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  return c.length === LETRAS ? c : null;
};

/** Comprobantes de lo que se envió sin cuenta en esta pestaña, para sumarlo si después se crea una */
const SUELTOS = "onid-sueltos";
export const sueltos = {
  leer(): string[] { try { return JSON.parse(sessionStorage.getItem(SUELTOS) ?? "[]"); } catch { return []; } },
  sumar(c: string) { try { sessionStorage.setItem(SUELTOS, JSON.stringify([...sueltos.leer(), c].slice(-20))); } catch { /* sin almacenamiento, solo se pierde la comodidad */ } },
  olvidar() { try { sessionStorage.removeItem(SUELTOS); } catch { /* igual */ } },
};
