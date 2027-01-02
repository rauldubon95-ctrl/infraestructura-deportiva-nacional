#!/usr/bin/env node
// Comprueba un sitio ya publicado. Solo lee: no envía formularios ni guarda nada.
//
//   node pruebas/en_vivo.mjs https://infraestructura-deportiva-nacional.vercel.app
//
// Compara contra los archivos de esta carpeta: hay que tener la misma versión que se publicó.
// Detrás de un proxy, Node 24 o más nuevo lo usa con NODE_USE_ENV_PROXY=1.
import { readFileSync, readdirSync } from "node:fs";

const sitio = new URL(process.argv[2] ?? "https://infraestructura-deportiva-nacional.vercel.app").origin;
const raiz = new URL("../", import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, raiz));
const pedir = (ruta) => fetch(sitio + ruta, { redirect: "manual", signal: AbortSignal.timeout(30_000) });

let mal = 0;
const decir = (bien, que, detalle = "") => { if (!bien) mal++; console.log(`${bien ? "bien " : "FALLA"}  ${que}${detalle && ` · ${detalle}`}`); };
/** Recorre una lista y da una sola línea, con las que fallaron */
async function todas(que, lista, revisar) {
  const fallas = (await Promise.all(lista.map(async (x) => { const f = await revisar(x).catch((e) => e.cause?.code ?? e.message); return f ? `${x}: ${f}` : null; }))).filter(Boolean);
  decir(!fallas.length, `${que} (${lista.length})`, fallas.join(" | "));
}

console.log(sitio);
const paginas = [...leer("lib/paginas.ts").toString().matchAll(/ruta: "([^"]+)"/g)].map((m) => m[1]).filter((r) => r !== "/analisis");
await todas("páginas públicas abren", [...paginas, "/acceso", "/institucion", "/sitemap.xml", "/robots.txt"], async (r) => { const { status } = await pedir(r); return status === 200 ? null : status; });
await todas("páginas privadas mandan a entrar", ["/analisis", "/revision", "/solicitudes", "/instituciones"], async (r) => {
  const res = await pedir(r), a = res.headers.get("location") ?? "";
  return res.status >= 300 && res.status < 400 && a.endsWith("/acceso") ? null : `${res.status} ${a}`;
});
const capas = readdirSync(new URL("datos/analisis/sv/", raiz)).filter((f) => f.endsWith(".json")).map((f) => `/api/analisis/${f.slice(0, -5)}`);
await todas("datos privados cerrados sin sesión", [...capas, "/api/analisis/ruta?de=13.7,-89.2&a=13.71,-89.21", "/api/aportes", "/api/solicitudes", "/api/instituciones"], async (r) => { const { status } = await pedir(r); return status === 401 ? null : status; });
await todas("datos públicos iguales a los del repositorio", readdirSync(new URL("public/datos/sv/", raiz)), async (f) => {
  const r = await pedir(`/datos/sv/${f}`);
  return r.ok && Buffer.from(await r.arrayBuffer()).equals(leer(`public/datos/sv/${f}`)) ? null : `distinto (${r.status})`;
});
await todas("cabeceras de protección", ["/", "/aportar", "/acceso", "/api/solicitudes"], async (r) => {
  const { headers: h } = await pedir(r), falta = [];
  if (!/frame-ancestors 'none'/.test(h.get("content-security-policy") ?? "")) falta.push("content-security-policy");
  if (!/max-age=\d{8}/.test(h.get("strict-transport-security") ?? "")) falta.push("strict-transport-security");
  if (h.get("x-content-type-options") !== "nosniff") falta.push("x-content-type-options");
  return falta.join(", ") || null;
});

const estado = async (ruta) => { const r = await pedir(ruta).catch(() => null); return r?.ok ? (await r.json().catch(() => ({}))).disponible : null; };
const cuentas = await estado("/api/cuenta"), instituciones = await estado("/api/institucion");
decir(cuentas === true, "base conectada y cuentas de colaborador habilitadas", cuentas === true ? "" : "revise SUPABASE_SERVICE_ROLE_KEY en Vercel y que el proyecto de Supabase no esté en pausa");
console.log(`aviso  cuentas de instituciones: ${instituciones === true ? "habilitadas" : instituciones === false ? "todavía no; falta la migración 0009" : "esta versión no las trae, o la base no respondió"}`);

console.log(mal ? `\n${mal} COMPROBACIONES FALLARON` : "\nTODO BIEN. Falta lo que esta prueba no puede ver: entrar por /acceso con la contraseña y abrir /analisis.");
process.exit(mal ? 1 : 0);
