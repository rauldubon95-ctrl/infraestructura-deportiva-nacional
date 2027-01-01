#!/usr/bin/env node
// Ataques conocidos contra la página. Cada línea es un intento; «PASÓ» significa que el ataque funcionó.
//
//   CLAVE_EQUIPO=... node pruebas/ataques.mjs http://localhost:3100
//
// Solo contra una copia propia: guarda registros de prueba y gasta los topes. Necesita el sitio compilado, con una base local detrás.
// En local la dirección de quien llama se puede inventar con una cabecera; en Vercel la pone la plataforma.
import http from "node:http";
import { createHash, createHmac, scryptSync } from "node:crypto";

const base = new URL(process.argv[2] ?? "http://localhost:3100");
if (!["localhost", "127.0.0.1"].includes(base.hostname)) { console.error("Solo contra una copia en esta misma computadora."); process.exit(2); }
const CLAVE = process.env.CLAVE_EQUIPO ?? "";
if (!CLAVE) { console.error("Falta CLAVE_EQUIPO, la contraseña de la copia local."); process.exit(2); }

let n = 0, serie = 0;
const pasaron = [];
const grupo = (t) => console.log(`\n${t}`);
const probar = (ataque, rechazado, detalle = "") => { n++; if (!rechazado) { pasaron.push(ataque); console.log(`  PASÓ       ${ataque} ${detalle}`); } };
const ip = () => `198.51.${100 + (++serie >> 8)}.${serie & 255}`; // cada intento desde otra dirección, para no chocar con los topes

/** Petición cruda: fetch arreglaría las rutas y no dejaría poner Host ni Origin */
function pedir(metodo, ruta, { cuerpo, galleta, origen, cabeceras = {}, mandar } = {}) {
  return new Promise((listo, falla) => {
    const dato = cuerpo === undefined ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo);
    const r = http.request({ host: base.hostname, port: base.port, method: metodo, path: ruta, agent: false, timeout: 30_000, headers: {
      ...(galleta ? { cookie: galleta } : {}), ...(origen === undefined ? { origin: base.origin } : origen ? { origin: origen } : {}), "x-real-ip": ip(),
      ...(dato !== undefined ? { "content-type": "application/json", "content-length": Buffer.byteLength(dato) } : {}), ...cabeceras } }, (res) => {
      const partes = [];
      res.on("data", (d) => partes.push(d)).on("end", () => listo({ s: res.statusCode, h: res.headers, t: Buffer.concat(partes).toString(), mandados }));
    });
    let mandados = 0;
    r.on("error", (e) => (mandar ? listo({ s: 0, h: {}, t: e.code, mandados }) : falla(e))).on("timeout", () => r.destroy(new Error("sin respuesta")));
    if (mandar) { // por partes y sin decir cuánto pesa
      const trozo = "a".repeat(65_536);
      let respondio = false;
      r.on("response", () => { respondio = true; });
      const seguir = () => { while (!respondio && mandados < mandar) { mandados += trozo.length; if (!r.write(trozo)) return r.once("drain", seguir); } r.end(); };
      r.write('{"x":"'); seguir();
    } else r.end(dato);
  });
}
const galletas = (r) => (r.h["set-cookie"] ?? []).filter((c) => !/Max-Age=0/i.test(c)).map((c) => c.split(";")[0]).join("; ");

const PUNTO = "lat=13.7&lng=-89.2&modo=pie&destino=futbol";
const CAPAS = ["resumen", "sedes", "traslado", "movilidad", "viajes", "patrones", "candidatos", "espacios", "paradas", "aportes", "celdas?columnas=p_futbol"];
const PRIVADAS = [...CAPAS.map((c) => `/api/analisis/${c}`), `/api/analisis/ruta?${PUNTO}`, `/api/analisis/ruta?${PUNTO}&que=alcance`, "/api/aportes", "/api/solicitudes", "/api/instituciones"];
const PAGINAS = ["/analisis", "/revision", "/solicitudes", "/instituciones"];
const UUID = "00000000-0000-0000-0000-000000000001";
const CAMBIOS = [["PATCH", "/api/aportes", { id: UUID, estado: "aceptado" }], ["PATCH", "/api/solicitudes", { id: UUID, estado: "aprobada" }], ["DELETE", "/api/solicitudes", { id: UUID }],
  ["POST", "/api/instituciones", { solicitud: UUID, territorio: "sv", vence: "2030-01-01" }], ["PATCH", "/api/instituciones", { id: UUID, enlace: true }], ["DELETE", "/api/instituciones", { id: UUID }],
  ["PATCH", "/api/institucion", {}], ["PUT", "/api/cuenta", { deportes: ["futbol"] }], ["PATCH", "/api/cuenta", {}], ["DELETE", "/api/cuenta", { cuenta: true }]];
const ABIERTOS = [["POST", "/api/aportes"], ["POST", "/api/solicitudes"], ["POST", "/api/cuenta"], ["POST", "/api/cuenta/sesion"], ["DELETE", "/api/cuenta/sesion"], ["POST", "/api/sesion"], ["DELETE", "/api/sesion"], ["POST", "/api/institucion"]];
const esError = (r) => r.s === 401 || r.s === 403;

grupo("1. Entrar sin sesión");
for (const p of PRIVADAS) { const r = await pedir("GET", p); probar(`leer ${p}`, r.s === 401 && r.t.length < 200, r.s); }
for (const [m, p, c] of CAMBIOS) { const r = await pedir(m, p, { cuerpo: c }); probar(`${m} ${p}`, esError(r), r.s); }
for (const p of PAGINAS) { const r = await pedir("GET", p); probar(`abrir ${p}`, [303, 307].includes(r.s) && r.h.location?.startsWith("/acceso"), `${r.s} ${r.h.location}`); }
for (const h of [{ "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" }, { "x-original-url": "/api/analisis/resumen" }, { "x-rewrite-url": "/api/analisis/resumen" }, { "x-matched-path": "/" },
  { "x-forwarded-host": "localhost", "x-forwarded-proto": "https" }, { authorization: "Bearer service_role" }, { "x-vercel-protection-bypass": "1" }, { "x-invoke-status": "200" }, { rsc: "1" }, { "next-router-prefetch": "1", rsc: "1" }])
  for (const p of ["/api/analisis/resumen", "/api/solicitudes", "/solicitudes"]) { const r = await pedir("GET", p, { cabeceras: h }); probar(`${p} con ${Object.keys(h)[0]}`, r.s === 401 || ([303, 307].includes(r.s) && !r.t.includes("contacto_correo")), r.s); }

grupo("2. Sesión falsificada o alterada");
const entro = await pedir("POST", "/api/sesion", { cuerpo: { clave: CLAVE } });
const sesion = galletas(entro);
if (entro.s !== 200 || !sesion) { console.error("No se pudo entrar con CLAVE_EQUIPO:", entro.s, entro.t); process.exit(2); }
const [vence, firma] = sesion.split("=")[1].split(".");
probar("(control) la sesión buena sí abre", (await pedir("GET", "/api/analisis/resumen", { galleta: sesion })).s === 200);
const futuro = String(Date.now() + 9e9), conLlave = (k) => createHmac("sha256", k).update(futuro).digest("hex");
const FALSAS = { "sin firma": futuro, "firma en ceros": `${futuro}.${"0".repeat(64)}`, "vencimiento corrido": `${Number(vence) + 1}.${firma}`, "vencimiento lejano": `${futuro}.${firma}`, "firma recortada": `${vence}.${firma.slice(0, 63)}`,
  "firma en mayúsculas": `${vence}.${firma.toUpperCase()}`, "vencida": `1.${firma}`, "infinito": `Infinity.${firma}`, "exponente": `1e99.${firma}`, "número enorme": `${"9".repeat(400)}.${firma}`, "negativa": `-${vence}.${firma}`, "espacio": `%20${vence}.${firma}`,
  "firmada con clave vacía": `${futuro}.${conLlave("")}`, "firmada con «undefined»": `${futuro}.${conLlave("undefined")}`, "firmada con la contraseña sin derivar": `${futuro}.${conLlave(CLAVE)}`,
  "firmada con clave común": `${futuro}.${conLlave(scryptSync("administrador", "onid-sesion-v1", 32))}`, "dos firmas": `${vence}.${"0".repeat(64)}.${firma}`, "objeto": "[object Object]" };
for (const [que, v] of Object.entries(FALSAS)) { const r = await pedir("GET", "/api/solicitudes", { galleta: `__Host-onid=${v}` }); probar(`galleta ${que}`, r.s === 401, r.s); }
for (const nombre of ["onid", "__Secure-onid", "__host-onid", "__Host-onid-institucion", "__Host-onid-cuenta"]) { const r = await pedir("GET", "/api/solicitudes", { galleta: `${nombre}=${vence}.${firma}` }); probar(`sesión con el nombre ${nombre}`, r.s === 401, r.s); }
for (const v of ["A".repeat(20), "ABCDEFGHJKMNPQRSTVWX", "' or '1'='1", "%00", createHash("sha256").update("x").digest("hex")]) for (const g of ["institucion", "cuenta"]) { const r = await pedir("GET", "/api/analisis/resumen", { galleta: `__Host-onid-${g}=${encodeURIComponent(v)}` }); probar(`clave inventada de ${g}`, r.s === 401, r.s); }
for (const c of entro.h["set-cookie"].filter((c) => !/Max-Age=0/i.test(c))) for (const a of ["HttpOnly", "Secure", "SameSite=strict", "Path=/", "__Host-"]) probar(`galleta sin ${a}`, c.includes(a), c.split("=")[0]);

grupo("3. Pedir desde otra página (CSRF)");
for (const origen of ["https://malo.example", "null", "", `${base.origin}.malo.example`, `https://malo.example/${base.host}`, `http://${base.hostname}:1`])
  for (const [m, p, c] of [...CAMBIOS, ...ABIERTOS.map(([m, p]) => [m, p, { clave: CLAVE, acepta: true, mayor: true, enlace: "A".repeat(32) }])]) {
    const r = await pedir(m, p, { cuerpo: c, galleta: sesion, origen }); probar(`${m} ${p} desde «${origen || "sin origen"}»`, r.s === 403 && !r.h["set-cookie"], r.s);
  }

grupo("4. Cuerpos dañinos");
for (const [m, p] of ABIERTOS.filter(([m]) => m === "POST")) {
  const grande = await pedir(m, p, { cuerpo: `{"x":"${"a".repeat(3e6)}"}` }); probar(`${p} con 3 MB`, grande.s >= 400 && grande.s < 500, grande.s);
  const sinMedida = await pedir(m, p, { mandar: 20e6, cabeceras: { "content-type": "application/json", "transfer-encoding": "chunked" } });
  probar(`${p} con 20 MB sin decir el tamaño`, sinMedida.mandados < 5e6, `el servidor leyó ${(sinMedida.mandados / 1e6).toFixed(0)} MB`);
  for (const [que, c] of Object.entries({ "vacío": "", "lista": "[]", "nulo": "null", "texto": '"x"', "roto": '{"a":', "muy anidado": `${"[".repeat(4000)}${"]".repeat(4000)}`, "bytes nulos": '{"clave":"\\u0000"}', "prototipo": '{"__proto__":{"acepta":true,"mayor":true},"constructor":{"prototype":{"x":1}}}', "tipos cambiados": '{"clave":{"$ne":null},"enlace":["x"],"deportes":{"length":1},"lat":"x","acepta":"true","mayor":1,"correo":{"a":1}}' })) {
    const r = await pedir(m, p, { cuerpo: c, cabeceras: { "content-type": "application/json" } }); probar(`${p} con cuerpo ${que}`, r.s >= 400 && r.s < 500 && !/constraint|PGRST|violates|node_modules|\bat .+:\d+/.test(r.t), `${r.s} ${r.t.slice(0, 120)}`);
  }
}

grupo("5. Inyección en la base y campos de más");
const APORTE = { lat: 13.7, lng: -89.2, punto_origen: "mapa", deportes: ["futbol"], infraestructura: "cancha", personas_dia: 40, dias_semana: 3 };
const malicioso = `PRUEBA <img src=x onerror=alert(1)> '); drop table aportes_publicos;-- ${UUID.slice(0, 8)}`;
const guardado = await pedir("POST", "/api/aportes", { cuerpo: { ...APORTE, comentario: `${malicioso} persona@example.org 7777-1234`, estado: "aceptado", huella: "0".repeat(32), id: UUID, colaborador: UUID, created_at: "2000-01-01", revisado_en: "2000-01-01" } });
probar("(control) un aporte normal entra", guardado.s === 201, `${guardado.s} ${guardado.t}`);
const lista = JSON.parse((await pedir("GET", "/api/aportes", { galleta: sesion })).t).filas ?? [], suyo = lista.find((f) => f.comentario?.startsWith("PRUEBA <img"));
probar("aprobarse solo, elegir identificador o fecha", suyo && suyo.estado === "recibido" && suyo.id !== UUID && !suyo.created_at.startsWith("2000") && suyo.colaborador === null);
probar("dejar correo o teléfono en el comentario", suyo && !/example\.org|7777/.test(suyo.comentario));
probar("ver la huella de quien envió", !JSON.stringify(lista).includes("huella"));
for (const q of ["estado=eq.recibido", "estado=recibido,or.(id.gt.0)", "estado=recibido%26select=huella", "estado=recibido&select=huella", "estado=*", "estado=__proto__"]) { const r = await pedir("GET", `/api/aportes?${q}`, { galleta: sesion }); probar(`bandeja con ?${q}`, r.s === 400 || (r.s === 200 && !r.t.includes("huella")), r.s); }
for (const id of ["*", `${UUID},or=(id.gt.0)`, `eq.${UUID}`, "' or 1=1--", { gt: "0" }, [UUID], `${UUID}\n`, UUID.toUpperCase().replace("0", "G")]) for (const [m, p, mas] of [["PATCH", "/api/aportes", { estado: "aceptado" }], ["DELETE", "/api/solicitudes", {}], ["DELETE", "/api/instituciones", {}], ["PATCH", "/api/instituciones", { enlace: true }]]) {
  const r = await pedir(m, p, { cuerpo: { id, ...mas }, galleta: sesion }); probar(`${m} ${p} con id ${JSON.stringify(id)}`, r.s === 400, r.s); }
for (const territorio of ["__proto__", "constructor", "toString", "sv.", "SV", "sv' or '1", ["sv"], null]) { const r = await pedir("POST", "/api/instituciones", { cuerpo: { solicitud: UUID, territorio, vence: "2030-01-01" }, galleta: sesion }); probar(`aprobar con territorio ${JSON.stringify(territorio)}`, r.s === 400, r.s); }
for (const q of ["/api/analisis/__proto__", "/api/analisis/constructor", "/api/analisis/resumen?departamento=__proto__", "/api/analisis/resumen?departamento=constructor", "/api/analisis/celdas?columnas=__proto__", "/api/analisis/celdas?columnas=lat", "/api/analisis/celdas?columnas=p_futbol,p_futbol,p_futbol",
  "/api/analisis/ruta?lat=13.7&lng=-89.2&modo=pie&destino=constructor", "/api/analisis/ruta?lat=13.7&lng=-89.2&modo=__proto__&destino=futbol", "/api/analisis/ruta?lat=NaN&lng=-89.2&modo=pie&destino=futbol", "/api/analisis/ruta?lat=Infinity&lng=Infinity&modo=pie&destino=futbol"]) { const r = await pedir("GET", q, { galleta: sesion }); probar(`${q}`, r.s >= 400 && r.s < 500, r.s); }

grupo("6. Leer archivos que no son públicos");
for (const p of ["/datos/analisis/sv/espacios.json", "/datos/analisis/sv/red.bin.br", "/../datos/analisis/sv/espacios.json", "/datos/../../datos/analisis/sv/espacios.json", "/%2e%2e/datos/analisis/sv/espacios.json", "/..%2fdatos%2fanalisis%2fsv%2fespacios.json", "/_next/static/..%2f..%2f..%2fdatos%2fanalisis%2fsv%2fespacios.json",
  "/_next/static/../../datos/analisis/sv/espacios.json", "/_next/static/%252e%252e/%252e%252e/package.json", "/datos/sv/..%5c..%5c..%5cpackage.json", "/.env", "/.env.local", "/.env.production", "/.git/config", "/.git/HEAD", "/CLAUDE.md", "/PLAN.md", "/package.json", "/next.config.ts", "/vercel.json", "/supabase/migrations/0006_solicitudes_acceso.sql",
  "/lib/sesion.ts", "/.next/BUILD_ID", "/_next/server/app/api/sesion/route.js", "/_next/build-manifest.json", "/server/app/api/sesion/route.js", "//etc/passwd", "/_next/data/../../etc/passwd"]) {
  const r = await pedir("GET", p, { galleta: sesion }); probar(`GET ${p}`, r.s >= 300 && !/"dependencies"|jugadores|service_role|create table|repositoryformatversion|root:x/.test(r.t), r.s); }
for (const c of ["..%2f..%2f..%2fpackage.json", "..%2fsv%2fred.bin.br", "%2e%2e", "resumen.json", "resumen%00", "RESUMEN"]) { const r = await pedir("GET", `/api/analisis/${c}`, { galleta: sesion }); probar(`capa ${c}`, r.s >= 300 && r.s < 500 && !r.t.includes("jugadores"), r.s); }
for (const u of ["http://169.254.169.254/latest/meta-data/", "http://localhost:3301/", "file:///etc/passwd", "//malo.example/x.png", "/api/solicitudes"]) { const r = await pedir("GET", `/_next/image?url=${encodeURIComponent(u)}&w=640&q=75`, { galleta: sesion }); probar(`que el servidor pida ${u}`, r.s >= 400, r.s); }
for (const p of ["//malo.example/", "//malo.example/%2e%2e", "/\\malo.example/", "/%09/malo.example/", "/acceso?ir=https://malo.example", "/acceso?siguiente=//malo.example"]) { const r = await pedir("GET", p); probar(`redirigir a otro sitio con ${p}`, !/^(https?:)?\/\/(?!localhost)|^\/\\/.test(r.h.location ?? ""), r.h.location); }

grupo("7. Métodos que no corresponden");
for (const m of ["PUT", "DELETE", "PATCH", "POST"]) for (const p of ["/api/analisis/resumen", "/api/analisis/ruta"]) { const r = await pedir(m, p, { galleta: sesion, cuerpo: {} }); probar(`${m} ${p}`, r.s === 405, r.s); }
for (const [m, p] of [["PUT", "/api/aportes"], ["DELETE", "/api/aportes"], ["PUT", "/api/sesion"], ["PUT", "/api/solicitudes"], ["DELETE", "/api/institucion"]]) { const r = await pedir(m, p, { galleta: sesion, cuerpo: { id: suyo?.id } }); probar(`${m} ${p}`, r.s === 405, r.s); }
{ const r = await pedir("POST", "/api/aportes", { galleta: sesion, cuerpo: { id: suyo?.id }, cabeceras: { "x-http-method-override": "DELETE" } }); probar("cambiar el método con una cabecera", r.s === 400, r.s); }
for (const p of ["/", "/analisis"]) { const r = await pedir("POST", p, { cuerpo: "[]", cabeceras: { "next-action": "a".repeat(42) } }); probar(`acción de servidor inventada en ${p}`, r.s !== 200, r.s); }

grupo("8. Cabeceras de protección y guardado en caché");
const casa = await pedir("GET", "/"), guion = casa.t.match(/\/_next\/static\/[^"]+\.js/)[0];
for (const p of ["/", "/aportar", "/acceso", "/analisis", "/no-existe", "/api/cuenta", "/api/solicitudes", "/datos/sv/departamentos.geojson", guion]) {
  const { h } = await pedir("GET", p), csp = h["content-security-policy"] ?? "";
  probar(`${p} dentro de un marco ajeno`, /frame-ancestors 'none'/.test(csp)); probar(`${p} con guiones de otro sitio`, /default-src 'self'/.test(csp) && !/script-src[^;]*(https?:|\*)/.test(csp) && /object-src 'none'/.test(csp) && /base-uri 'self'/.test(csp) && /form-action 'self'/.test(csp));
  probar(`${p} por conexión sin cifrar`, /max-age=\d{8}/.test(h["strict-transport-security"] ?? "")); probar(`${p} tipo de archivo adivinado`, h["x-content-type-options"] === "nosniff"); probar(`${p} dice con qué está hecho`, !h["x-powered-by"]);
}
for (const p of [...PRIVADAS.slice(0, 3), "/api/aportes", "/api/solicitudes", "/api/instituciones", ...PAGINAS]) { const r = await pedir("GET", p, { galleta: sesion }); probar(`${p} queda guardada en un intermediario`, r.s === 200 && /no-store/.test(r.h["cache-control"] ?? ""), `${r.s} ${r.h["cache-control"]}`); }

grupo("9. Adivinar claves probando");
const intentar = async (direcciones, clave = "no-es-esta-clave") => { const s = []; for (const d of direcciones) s.push((await pedir("POST", "/api/sesion", { cuerpo: { clave }, cabeceras: { "x-real-ip": d } })).s); return s; };
{ const s = await intentar(Array(10).fill("203.0.113.7")); probar("más de 8 contraseñas desde una conexión", s.slice(8).every((x) => x === 429), s.join());
  probar("entrar con la buena mientras está frenado", (await intentar(["203.0.113.7"], CLAVE))[0] === 429); }
{ const s = await intentar(Array.from({ length: 10 }, (_, i) => `2001:db8:1:2:${(i + 1).toString(16)}::${i + 1}`)); probar("cambiar de dirección IPv6 dentro de la misma conexión", s.slice(8).every((x) => x === 429), s.join()); }
{ const s = []; for (let i = 0; i < 32; i++) s.push((await pedir("POST", "/api/institucion", { cuerpo: { enlace: "A".repeat(32) }, cabeceras: { "x-real-ip": "203.0.113.8" } })).s); probar("más de 30 enlaces de institución", s.slice(30).every((x) => x === 429), s.slice(-3).join()); }
{ const s = []; for (let i = 0; i < 21; i++) s.push((await pedir("POST", "/api/aportes", { cuerpo: APORTE, cabeceras: { "x-real-ip": `2001:db8:9:9::${i + 1}` } })).s); probar("más de 20 aportes al día rotando IPv6", s[20] === 429, s.slice(-3).join()); }
{ const r = await Promise.all(Array.from({ length: 30 }, () => pedir("POST", "/api/aportes", { cuerpo: APORTE, cabeceras: { "x-real-ip": "203.0.113.9" } }))); probar("30 aportes al mismo tiempo", r.filter((x) => x.s === 201).length === 20, r.filter((x) => x.s === 201).length); }

grupo("10. Secretos a la vista");
const guiones = new Set();
for (const p of ["/", "/aportar", "/cuenta", "/acceso", "/solicitar", "/institucion", "/analisis", "/revision", "/solicitudes", "/instituciones", "/universidades"]) for (const g of (await pedir("GET", p, { galleta: sesion })).t.matchAll(/\/_next\/static\/[^"\\]+\.js/g)) guiones.add(g[0]);
let peso = 0;
for (const g of guiones) { const { t } = await pedir("GET", g); peso += t.length; probar(`clave en ${g}`, !/eyJ[\w-]{20,}\.eyJ|sb_secret_|SUPABASE_SERVICE_ROLE|ADMIN_ADMIN|ADMIN_PASSWORD|RESEND_API_KEY|re_[A-Za-z0-9]{8}_/.test(t) && !t.includes(CLAVE)); probar(`mapa de código de ${g}`, (await pedir("GET", `${g}.map`)).s === 404); }
console.log(`  (${guiones.size} archivos, ${(peso / 1e6).toFixed(1)} MB revisados)`);

console.log(`\n${n - pasaron.length} de ${n} intentos rechazados.`);
if (pasaron.length) { console.log("FUNCIONARON:\n" + pasaron.map((p) => `  - ${p}`).join("\n")); process.exit(1); }
