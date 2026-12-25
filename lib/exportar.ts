import { CLASES, DEPORTES, type Entidad, FUERA, NIVELES, motivo, nivelDe, tipo, titulo } from "./datos";

const LICENCIA = "© colaboradores de OpenStreetMap, Overture Maps Foundation. Licencia ODbL 1.0.";

const xml = (s: string) =>
  s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

// Una celda que empieza con = + - @ se ejecuta como fórmula en Excel
const celda = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** Para la última columna de las tablas calculadas: la licencia ODbL pide que la atribución viaje con el dato */
export const FUENTE = "Censo 2024 (BCR); © colaboradores de OpenStreetMap, licencia ODbL";

/** Tabla a CSV, con marca BOM para que Excel respete las tildes */
export const csv = (filas: unknown[][]) => "\ufeff" + filas.map((f) => f.map(celda).join(",")).join("\r\n");

const nivel = (e: Entidad) => { const n = nivelDe(e.properties); return n && NIVELES[n]; };
const deportes = (e: Entidad) => e.properties.deportes.map((d) => DEPORTES[d] ?? d).join("; ");

export function aGeoJSON(es: Entidad[]) {
  return JSON.stringify({ type: "FeatureCollection", licencia: LICENCIA, features: es });
}

export function aCSV(es: Entidad[]) {
  return csv([
    ["id", "nombre", "clase", "estadio", "no_se_cuenta_porque", "nivel", "nivel_motivo", "nivel_fuente", "forma_parte_de", "dentro_de", "deportes", "departamento", "area_m2", "superficie_osm", "iluminacion_osm", "acceso_osm", "lat", "lng", "fuente"],
    ...es.map((e) => {
      const p = e.properties;
      return [p.id, p.nombre, CLASES[p.clase], p.estadio ? "sí" : "no", p.fuera && FUERA[p.fuera], nivel(e), nivel(e) && motivo(p), p.fuente, p.sede, p.entorno, deportes(e), p.departamento, p.area_m2, p.superficie, p.iluminacion, p.acceso, p.lat, p.lng, LICENCIA];
    }),
  ]);
}

export function aKML(es: Entidad[]) {
  const linea = (c: number[][]) => c.map(([x, y]) => `${x},${y}`).join(" ");
  const marcas = es.map((e) => {
    const p = e.properties;
    const g = e.geometry;
    const forma =
      g.type === "Polygon"
        ? `<Polygon>${g.coordinates.map((a, i) => { const b = i ? "innerBoundaryIs" : "outerBoundaryIs"; return `<${b}><LinearRing><coordinates>${linea(a)}</coordinates></LinearRing></${b}>`; }).join("")}</Polygon>`
        : `<LineString><coordinates>${linea(g.coordinates)}</coordinates></LineString>`;
    const datos = Object.entries({ clase: tipo(p), nivel: nivel(e), forma_parte_de: p.sede, deportes: deportes(e), departamento: p.departamento, area_m2: p.area_m2 })
      .filter(([, v]) => v != null && v !== "")
      .map(([k, v]) => `<Data name="${k}"><value>${xml(String(v))}</value></Data>`).join("");
    return `<Placemark><name>${xml(titulo(p))}</name><ExtendedData>${datos}</ExtendedData>${forma}</Placemark>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Espacios deportivos</name><description>${LICENCIA}</description>${marcas.join("")}</Document></kml>`;
}

export function descargar(nombre: string, contenido: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
