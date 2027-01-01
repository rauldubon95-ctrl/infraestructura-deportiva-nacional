#!/usr/bin/env node
// Los nombres de canchas, paradas y sedes vienen de OpenStreetMap, que cualquiera puede editar. Aquí se cambian todos por uno que
// trae código y se recorre el mapa: si ese código llega a ejecutarse, la prueba falla.
//
//   CLAVE_EQUIPO=... node pruebas/codigo_en_nombres.mjs http://localhost:3100     (necesita Playwright instalado en la computadora)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const U = process.argv[2] ?? "http://localhost:3100", CLAVE = process.env.CLAVE_EQUIPO;
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(U) || !CLAVE) { console.error("Solo contra una copia en esta misma computadora, y con CLAVE_EQUIPO."); process.exit(2); }
const MALO = `<img src=x onerror="window.codigo=(window.codigo||0)+1">`;
let cambiados = 0;
const ensuciar = (v, k) => {
  if (typeof v === "string") { if (["nombre", "destino", "entorno", "sede"].includes(k)) { cambiados++; return `${MALO}${v}`; } return v; }
  if (Array.isArray(v)) return v.map((x) => ensuciar(x, k));
  return v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([c, x]) => [c, ensuciar(x, c)])) : v;
};
const primero = (f, i) => f.map((x, j) => (j === i && typeof x === "string" ? (cambiados++, MALO + x) : x));

const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
await c.route(/tile\.openstreetmap|tiles\.maps|geovisor/, (r) => r.abort());
await c.route(/\/datos\/sv\/|\/api\/analisis\/(?!ruta)|\/api\/(aportes|solicitudes|instituciones)/, async (r) => {
  if (r.request().method() !== "GET") return r.continue();
  const res = await r.fetch(), u = r.request().url();
  let o; try { o = await res.json(); } catch { return r.fulfill({ response: res }); }
  if (/departamentos\.geojson/.test(u)) return r.fulfill({ response: res });
  if (/paradas/.test(u) && Array.isArray(o)) o = o.map((f) => primero(f, 3));
  else if (/lugares/.test(u)) o = { ...o, filas: o.filas.map((f) => primero(f, 0)) };
  else if (/viajes/.test(u)) o = { ...o, distritos: Object.fromEntries(Object.entries(o.distritos).map(([k, f]) => [k, primero(f, 0)])) };
  else o = ensuciar(o);
  return r.fulfill({ response: res, json: o });
});
const p = await c.newPage();
const ejecutado = [];
p.on("pageerror", (e) => console.log("  error de la página:", e.message.slice(0, 160)));
/** `parte`: cuánto del mapa se recorre, desde el centro */
const barrer = async (que, parte = 1) => {
  // Desde la página y con pausa: Leaflet solo atiende el puntero cada 32 ms
  const letreros = await p.evaluate(async (parte) => {
    document.querySelector(".leaflet-container").scrollIntoView({ block: "center", behavior: "instant" });
    const m = document.querySelector(".leaflet-container").getBoundingClientRect(), vistos = new Set();
    for (let i = 0; i < 400; i++) {
      const x = m.left + m.width * (0.5 + 0.97 * parte * (((i % 25) + 0.5) / 25 - 0.5)), y = m.top + m.height * (0.5 + 0.97 * parte * ((Math.floor(i / 25) + 0.5) / 16 - 0.5));
      document.elementFromPoint(x, y)?.dispatchEvent(new MouseEvent("mousemove", { clientX: x, clientY: y, bubbles: true }));
      await new Promise((r) => setTimeout(r, 36));
      for (const l of document.querySelectorAll(".leaflet-tooltip")) vistos.add(l.textContent);
    }
    return vistos.size;
  }, parte);
  const veces = await p.evaluate(() => window.codigo ?? 0);
  if (veces) ejecutado.push(`${que}: ${veces} veces`);
  console.log(`  ${veces ? "EJECUTÓ" : "limpio "}  ${que}  (${letreros} letreros distintos)`);
  await p.evaluate(() => { window.codigo = 0; });
};
await p.goto(`${U}/acceso`);
await p.locator("input[type=password]").fill(CLAVE);
await p.getByRole("button", { name: "Entrar" }).click();
await p.waitForURL(/analisis$/).catch(async () => { console.error("No se pudo entrar:", await p.locator("main").innerText()); process.exit(2); });
await p.getByText(/personas no tienen/).waitFor(); await p.waitForTimeout(800);
await barrer("análisis, al abrir");
const capas = p.getByRole("button", { name: /Capas/ }).first();
if (await capas.count()) await capas.click();
const cuantas = await p.getByRole("checkbox").count();
for (let i = 0; i < cuantas; i++) { const q = p.getByRole("checkbox").nth(i); if (!(await q.isChecked())) await q.check({ force: true }).catch(() => {}); }
await p.waitForTimeout(1500); await barrer(`análisis, con ${cuantas} capas encendidas`);
await p.getByRole("button", { name: "Acercar", exact: false }).first().click().catch(() => {}); await p.waitForTimeout(800); await barrer("análisis, más cerca");
for (const [ruta, que] of [["/", "mapa público"], ["/universidades", "universidades"], ["/aportar", "formulario"]]) { await p.goto(U + ruta); await p.locator(".leaflet-container").first().waitFor(); await p.waitForTimeout(1200); await barrer(que); }
// Las universidades muestran el nombre de cada instalación solo de cerca: se abre la que tiene más
const unis = (await (await fetch(`${U}/datos/sv/universidades.geojson`)).json()).features.map((f) => f.properties);
const una = unis.sort((a, b) => (b.instalaciones ?? []).filter((i) => i.forma).length - (a.instalaciones ?? []).filter((i) => i.forma).length)[0];
await p.goto(`${U}/universidades`); await p.locator(".leaflet-container").first().waitFor(); await p.waitForTimeout(800);
await p.locator(`[id="sede-${una.id}"] button`).first().click(); await p.waitForTimeout(1500); await barrer("universidades, de cerca", 0.4);
for (const ruta of ["/revision", "/solicitudes", "/instituciones", "/deportes", "/departamentos", "/resultados"]) { await p.goto(U + ruta); await p.waitForTimeout(700); const v = await p.evaluate(() => window.codigo ?? 0); if (v) ejecutado.push(ruta); console.log(`  ${v ? "EJECUTÓ" : "limpio "}  ${ruta}`); }
await b.close();
console.log(cambiados > 1000 ? `\n${cambiados} nombres cambiados por uno con código.` : `\nSolo se cambiaron ${cambiados} nombres: la prueba no probó lo suficiente.`);
if (ejecutado.length || cambiados <= 1000) { console.log("FALLA: " + ejecutado.join("; ")); process.exit(1); }
console.log("El código nunca se ejecutó.");
