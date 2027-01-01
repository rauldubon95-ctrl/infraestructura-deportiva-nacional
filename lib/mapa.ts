import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CLASES, GRUPOS, type Lugar, type SedeUniversitaria, type Ubicada, type Universidad } from "./datos";

export type Punto = { lat: number; lng: number };
export const PAIS: L.LatLngBoundsLiteral = [[13.15, -90.13], [14.45, -87.69]];

// Leaflet 1.9 puede dejar un redibujo pendiente después de cerrar un lienzo, y ahí falla: sin lienzo no hay nada que dibujar
const { _redraw } = L.Canvas.prototype as unknown as { _redraw: () => void };
L.Canvas.include({ _redraw(this: { _ctx?: unknown }) { if (this._ctx) _redraw.call(this); } });

// Los nombres vienen de OpenStreetMap, que cualquiera edita, y Leaflet los leería como HTML: aquí un letrero siempre es texto
const { setContent } = L.DivOverlay.prototype;
L.DivOverlay.include({ setContent(this: L.DivOverlay, c: unknown) { return setContent.call(this, typeof c === "string" ? document.createTextNode(c) as unknown as HTMLElement : c as HTMLElement); } });

/** Mapa base común. Devuelve también cómo desmontarlo. */
export function crearMapa(caja: HTMLElement, atribucion: string) {
  const m = L.map(caja, { zoomControl: false, preferCanvas: true, minZoom: 7, zoomSnap: 0.25, maxBounds: [[11.5, -92], [16, -86]] });
  // De abajo hacia arriba: base, imagen satelital, dato pintado, vecinos apagados y límites, símbolos, nombres
  for (const [nombre, z] of [["satelite", 210], ["celdas", 250], ["limites", 300], ["oficial", 350], ["rotulos", 590]] as const) {
    const p = m.createPane(nombre);
    p.style.zIndex = String(z);
    p.style.pointerEvents = "none";
  }
  m.fitBounds(PAIS);
  L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
  L.control.scale({ imperial: false, position: "bottomright" }).addTo(m);
  // De lejos el mapa base estorba al dato; de cerca hace falta para ubicarse
  const atenuar = () => {
    const z = m.getZoom();
    m.getPane("tilePane")!.style.opacity = z < 10 ? "0.35" : z < 12 ? "0.65" : "1";
    m.getPane("celdas")!.style.opacity = z < 13 ? "1" : "0.55";
  };
  atenuar();
  m.on("zoomend", atenuar);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, className: "mapa-base",
    attribution: `© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a> · Overture Maps${atribucion}`,
  }).addTo(m);
  const ajuste = new ResizeObserver(() => m.invalidateSize());
  ajuste.observe(caja);
  return { mapa: m, desmontar: () => { ajuste.disconnect(); m.remove(); } };
}

/** Sentinel-2 de 2016 sin nubes, de EOX, con licencia CC BY 4.0. La de 2017 es abierta pero no cubre Centroamérica; las siguientes no permiten uso comercial. */
export const capaSatelital = () => L.tileLayer("https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg", {
  maxNativeZoom: 14, maxZoom: 19, pane: "satelite", bounds: [[12.9, -90.3], [14.6, -87.5]],
  attribution: '<a href="https://cloudless.eox.at">EOxCloudless</a> de EOX IT Services GmbH (contiene datos Copernicus Sentinel 2016 modificados), <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>',
});

/** Dibujo del geoportal de la OPAMSS, servido por ellos: no indican una licencia que permita copiar sus trazos aquí. */
export function capaOpamss(numero: number, alFallar: () => void) {
  const lado = 512, medio = 20037508.342789244;
  const Capa = L.TileLayer.extend({
    getTileUrl({ x, y, z }: L.Coords) {
      const paso = (2 * medio * lado) / (256 * 2 ** z), x0 = x * paso - medio, y1 = medio - y * paso;
      const q = new URLSearchParams({ bbox: [x0, y1 - paso, x0 + paso, y1].join(","), bboxSR: "3857", imageSR: "3857", size: `${lado},${lado}`, layers: `show:${numero}`, format: "png32", transparent: "true", f: "image" });
      return `https://geovisor.opamss.org.sv/server/rest/services/Transporte_y_Movilidad/MapServer/export?${q}`;
    },
  }) as unknown as new (url: string, o: L.TileLayerOptions) => L.TileLayer;
  return new Capa("", { tileSize: lado, minZoom: 8, pane: "oficial", bounds: [[13.55, -89.42], [13.87, -88.98]], attribution: "Tráfico y ejes de bus: OPAMSS" }).once("tileerror", alFallar);
}

const anillos = (g: GeoJSON.Geometry): L.LatLngTuple[][] =>
  (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []).flatMap((p) => p[0] ? [p[0].map(([x, y]): L.LatLngTuple => [y, x])] : []);

/** Apaga lo que queda fuera del territorio y dibuja los límites. Devuelve los límites elegidos, para encuadrar. */
export function dibujarLimites(m: L.Map, departamentos: GeoJSON.FeatureCollection, territorio = "") {
  const lienzo = L.canvas({ pane: "limites", padding: 0.5 }), g = L.layerGroup().addTo(m);
  const suyos = departamentos.features.filter((f) => !territorio || f.properties?.nombre === territorio);
  const fuera: L.LatLngTuple[] = [[5, -100], [5, -78], [22, -78], [22, -100]];
  L.polygon([fuera, ...suyos.flatMap((f) => anillos(f.geometry))], { renderer: lienzo, pane: "limites", interactive: false, stroke: false, fillColor: "#e4e9e5", fillOpacity: 0.88, fillRule: "evenodd", smoothFactor: 0.5 }).addTo(g);
  const capa = L.geoJSON({ type: "FeatureCollection", features: suyos } as GeoJSON.FeatureCollection, {
    interactive: false, style: { renderer: lienzo, pane: "limites", color: "#33443c", weight: territorio ? 2 : 1, opacity: 0.8, fill: false } as L.PathOptions,
  }).addTo(g);
  return { limites: capa.getBounds(), quitar: () => { g.remove(); lienzo.remove(); } };
}

/** Nombres propios encima del dato: los del mapa base quedan tapados al pintar. Los del mapa base mandan al acercarse. */
export function dibujarNombres(m: L.Map, departamentos: GeoJSON.FeatureCollection, lugares: Lugar[], territorio = "") {
  const g = L.layerGroup().addTo(m);
  const rotulo = (p: L.LatLngExpression, texto: string, clase: string) => {
    const s = document.createElement("span");
    s.textContent = texto;
    L.marker(p, { pane: "rotulos", interactive: false, keyboard: false, icon: L.divIcon({ className: `rotulo ${clase}`, html: s, iconSize: [0, 0] }) }).addTo(g);
  };
  const poblados = lugares.filter((l) => (l[2] === "city" || l[2] === "town") && (!territorio || l[1] === territorio));
  const dibujar = () => {
    g.clearLayers();
    const z = m.getZoom(), vista = m.getBounds().pad(0.1), puestos: { p: L.Point; ancho: number }[] = [];
    // Un nombre que chocaría con otro ya puesto se omite; aparece al acercarse
    const poner = (en: L.LatLngExpression, texto: string, clase: string, letra: number) => {
      const p = m.latLngToContainerPoint(en), ancho = texto.length * letra;
      if (!vista.contains(en) || puestos.some((q) => Math.abs(q.p.x - p.x) < (q.ancho + ancho) / 2 + 4 && Math.abs(q.p.y - p.y) < 16)) return;
      puestos.push({ p, ancho });
      rotulo(en, texto, clase);
    };
    if (z < 9.5 && !territorio) {
      for (const f of departamentos.features) {
        const mayor = anillos(f.geometry).sort((a, b) => b.length - a.length)[0];
        if (mayor) poner(L.latLngBounds(mayor).getCenter(), String(f.properties?.nombre), z < 8 ? "rotulo-departamento rotulo-chico" : "rotulo-departamento", z < 8 ? 5 : 6.5);
      }
    } else if (z < 14) {
      for (const l of [...poblados].sort((a, b) => Number(b[2] === "city") - Number(a[2] === "city"))) poner([l[3], l[4]], l[0], "rotulo-lugar", 7);
    }
  };
  dibujar();
  m.on("moveend", dibujar);
  return () => { m.off("moveend", dibujar); g.remove(); };
}

const JUNTO_PX = 24, SEPARADAS = 17;

/** Las marcas que se enciman se juntan en una con su número. Al tocarla, el mapa se acerca hasta separarlas. */
export function agruparMarcas<T extends Punto>(m: L.Map, puntos: readonly T[], marca: (p: T) => { icono: L.DivIcon; nombre: string }, claseGrupo: string, alElegir: (p: T) => void) {
  const g = L.layerGroup().addTo(m);
  const dibujar = () => {
    g.clearLayers();
    const grupos: { en: L.Point; de: T[] }[] = [], sueltas = m.getZoom() >= SEPARADAS;
    for (const p of puntos) {
      const en = m.project([p.lat, p.lng]), otro = sueltas ? undefined : grupos.find((x) => x.en.distanceTo(en) < JUNTO_PX);
      if (otro) otro.de.push(p); else grupos.push({ en, de: [p] });
    }
    for (const { de } of grupos) {
      const uno = de.length === 1 ? marca(de[0]) : null, limites = L.latLngBounds(de.map((p) => [p.lat, p.lng]));
      const nombre = uno?.nombre ?? `${de.length} juntas: ${de.slice(0, 3).map((p) => marca(p).nombre).join("; ")}${de.length > 3 ? "…" : ""}`;
      L.marker(uno ? [de[0].lat, de[0].lng] : limites.getCenter(), { icon: uno?.icono ?? L.divIcon({ className: `junta ${claseGrupo}`, html: `<span>${de.length}</span>`, iconSize: [30, 30] }), title: nombre, alt: nombre })
        .on("click", (e) => { L.DomEvent.stop(e); if (uno) alElegir(de[0]); else m.fitBounds(limites.pad(0.4), { maxZoom: SEPARADAS }); }).addTo(g);
    }
  };
  dibujar();
  m.on("zoomend", dibujar);
  return () => { m.off("zoomend", dibujar); g.remove(); };
}

/** Cuadros oscuros para las instalaciones del INDES. Los de ubicación probable llevan el borde punteado. */
export const dibujarInstalaciones = (m: L.Map, instalaciones: Ubicada[], alElegir: (i: Ubicada) => void) => agruparMarcas(m, instalaciones, (i) => ({
  icono: L.divIcon({ className: `instalacion ${i.ubicacion === "probable" ? "instalacion-probable" : ""}`, html: "<span></span>", iconSize: [26, 26] }), nombre: `${i.nombre}, instalación del INDES`,
}), "junta-indes", alElegir);

const BIRRETE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 9.5 12 5l10 4.5L12 14Z"/><path d="M6 11.5V16c3 2.6 9 2.6 12 0v-4.5"/></svg>';
type EnMapa = Universidad & Punto;

/** Lleva el mapa a un punto o, si hay contorno, a verlo completo: las canchas de un campus suelen estar en la orilla. */
export function encuadrar(m: L.Map, punto: Punto, zoom: number, forma: GeoJSON.Geometry | null | undefined, animate: boolean) {
  if (forma && forma.type !== "Point") m.fitBounds(L.geoJSON(forma).getBounds(), { padding: [24, 24], maxZoom: 18, animate });
  else m.setView([punto.lat, punto.lng], zoom, { animate });
}

/** Universidades: birrete lleno si tiene instalaciones dibujadas, vacío si no. El contorno del campus aparece al acercarse. */
export function dibujarUniversidades(m: L.Map, sedes: SedeUniversitaria[], alElegir: (u: Universidad) => void) {
  const g = L.layerGroup().addTo(m);
  const contornos = () => {
    g.clearLayers();
    if (m.getZoom() < 13) return;
    for (const { geometry: f, properties: u } of sedes) {
      for (const i of u.instalaciones ?? []) if (i.forma) {
        const color = i.deportes.length ? GRUPOS.otro.color : GRUPOS.sin_dato.color;
        L.polygon(i.forma.map(([x, y]) => [y, x] as [number, number]), { color, weight: 2, fillColor: color, fillOpacity: 0.35 }).bindTooltip(i.nombre ?? CLASES[i.clase]).addTo(g);
      }
      if (f && f.type !== "Point") L.geoJSON(f, { interactive: false, style: { color: "#0b5d43", weight: 2, dashArray: "6 5", fillColor: "#0b5d43", fillOpacity: 0.06 } }).addTo(g);
    }
  };
  contornos();
  m.on("zoomend", contornos);
  const quitar = agruparMarcas(m, sedes.map((s) => s.properties).filter((u): u is EnMapa => u.lat != null), (u) => ({
    icono: L.divIcon({ className: `universidad ${u.instalaciones?.length ? "" : "universidad-vacia"} ${u.ubicacion === "probable" ? "universidad-probable" : ""}`, html: `<span>${BIRRETE}</span>`, iconSize: [30, 30] }),
    nombre: `${u.institucion}, ${u.departamento}`,
  }), "junta-universidad", alElegir);
  return () => { m.off("zoomend", contornos); g.remove(); quitar(); };
}

/** Ancho del hexágono en km según el acercamiento. La celda original mide 0.5 km: por debajo de eso no hay más detalle. */
const ANCHOS: Record<number, number> = { 7: 9, 8: 5, 9: 3.6, 10: 2, 11: 1.2 };
const ANCHO_MINIMO = 0.75;
/** Habitantes por km² con que un hexágono se dibuja completo */
const DENSIDAD_PLENA = 300;
const KM_MUNDO = 40075.017 * Math.cos((13.75 * Math.PI) / 180);
const mercator = (lat: number, lng: number): [number, number] => [(lng + 180) / 360, 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI)];
const nivelDe = (z: number) => Math.min(19, Math.max(7, Math.round(z)));

export type Hexagono = { x: number; y: number; hab: number; valores: (number | null)[]; ancho: number };
type Celda = readonly (number | null)[];

/**
 * Junta las celdas de 500 m en hexágonos y los dibuja en teselas. Cada hexágono es el promedio de su gente, no de su terreno.
 * Las celdas son [lat, lng, habitantes, valor, valor…]; un valor nulo es «sin dato» y no entra al promedio.
 */
export function capaHexagonos(celdas: readonly Celda[], color: (v: (number | null)[]) => string, columnas: number[], opacidad: number) {
  type Nivel = { r: number; ancho: number; todos: Map<string, Hexagono>; porTesela: Map<string, Hexagono[]> };
  const niveles = new Map<number, Nivel>();
  const clave = (x: number, y: number, r: number): [string, number, number] => {
    // Coordenadas axiales de una malla con la punta hacia arriba, redondeadas al hexágono más cercano
    const q = ((Math.sqrt(3) / 3) * x - y / 3) / r, s = ((2 / 3) * y) / r, t = -q - s;
    let a = Math.round(q), b = Math.round(s);
    const c = Math.round(t), da = Math.abs(a - q), db = Math.abs(b - s), dc = Math.abs(c - t);
    if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c;
    return [`${a}:${b}`, r * Math.sqrt(3) * (a + b / 2), r * 1.5 * b];
  };
  const nivel = (z: number) => {
    const hecho = niveles.get(z);
    if (hecho) return hecho;
    const ancho = ANCHOS[z] ?? ANCHO_MINIMO, r = ancho / KM_MUNDO / Math.sqrt(3);
    const suma = new Map<string, { x: number; y: number; hab: number; v: number[]; h: number[] }>();
    for (const c of celdas) {
      const [k, x, y] = clave(...mercator(c[0]!, c[1]!), r), hab = c[2]!;
      let s = suma.get(k);
      if (!s) suma.set(k, (s = { x, y, hab: 0, v: columnas.map(() => 0), h: columnas.map(() => 0) }));
      s.hab += hab;
      columnas.forEach((i, n) => { const w = c[i]; if (w != null) { s.v[n] += w * hab; s.h[n] += hab; } });
    }
    const n: Nivel = { r, ancho, todos: new Map(), porTesela: new Map() }, lado = 2 ** z;
    for (const [k, s] of suma) {
      const h: Hexagono = { x: s.x, y: s.y, hab: s.hab, ancho, valores: s.v.map((v, i) => (s.h[i] ? v / s.h[i] : null)) };
      n.todos.set(k, h);
      for (let i = Math.floor((s.x - r) * lado); i <= Math.floor((s.x + r) * lado); i++)
        for (let j = Math.floor((s.y - r) * lado); j <= Math.floor((s.y + r) * lado); j++) {
          const l = n.porTesela.get(`${i}:${j}`);
          if (l) l.push(h); else n.porTesela.set(`${i}:${j}`, [h]);
        }
    }
    niveles.set(z, n);
    return n;
  };
  const Capa = L.GridLayer.extend({
    createTile(this: L.GridLayer, t: L.Coords) {
      const lienzo = document.createElement("canvas"), lado = this.getTileSize().x, fino = Math.min(2, window.devicePixelRatio || 1);
      lienzo.width = lienzo.height = lado * fino;
      const ctx = lienzo.getContext("2d");
      if (!ctx) return lienzo;
      ctx.scale(fino, fino);
      const n = nivel(nivelDe(t.z)), mundo = lado * 2 ** t.z, lleno = n.r * mundo - 0.35;
      for (const h of n.porTesela.get(`${t.x}:${t.y}`) ?? []) {
        // El tamaño dice cuánta gente vive ahí: un cerro casi vacío no debe pesar igual que una ciudad
        const x = h.x * mundo - t.x * lado, y = h.y * mundo - t.y * lado, radio = lleno * Math.min(1, Math.max(0.3, Math.sqrt(h.hab / (0.866 * h.ancho ** 2) / DENSIDAD_PLENA)));
        ctx.fillStyle = color(h.valores);
        ctx.beginPath();
        for (let k = 0; k < 6; k++) { const a = (Math.PI / 3) * k + Math.PI / 6; ctx.lineTo(x + radio * Math.cos(a), y + radio * Math.sin(a)); }
        ctx.fill();
      }
      return lienzo;
    },
  }) as unknown as new (o: L.GridLayerOptions) => L.GridLayer;
  const capa = new Capa({ opacity: opacidad, pane: "celdas", bounds: [[13, -90.25], [14.55, -87.55]] });
  return {
    capa,
    /** Hexágono bajo un punto en el acercamiento actual */
    en: (p: Punto, z: number) => { const n = nivel(nivelDe(z)); return n.todos.get(clave(...mercator(p.lat, p.lng), n.r)[0]) ?? null; },
  };
}
