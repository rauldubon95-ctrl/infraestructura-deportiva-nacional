import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { type Entidad, GRUPOS, grupoDe } from "@/lib/datos";

export const alt = "Mapa de El Salvador con un punto por cada espacio deportivo";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const leer = async (n: string) => JSON.parse(await readFile(join(process.cwd(), "public/datos/sv", n), "utf8"));
const x = (lng: number) => (lng + 90.16) * 360 + 155, y = (lat: number) => (14.47 - lat) * 371 + 10;
type Forma = { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] };

/** La vista previa al compartir la dirección. Se dibuja al construir la página, con los mismos datos del mapa. */
export default async function Imagen() {
  const [espacios, departamentos] = await Promise.all([leer("espacios.geojson"), leer("departamentos.geojson")]);
  const borde = (departamentos.features as { geometry: Forma }[]).flatMap(({ geometry: g }) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates))
    .map(([anillo]) => `M${anillo.map(([a, b]) => `${x(a).toFixed(1)} ${y(b).toFixed(1)}`).join("L")}Z`).join("");
  const puntos = (espacios.features as Entidad[]).filter((e) => !e.properties.fuera)
    .map(({ properties: e }) => `<circle cx="${x(e.lng).toFixed(1)}" cy="${y(e.lat).toFixed(1)}" r="2.8" fill="${GRUPOS[grupoDe(e)].color}"/>`).join("");
  const mapa = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><path d="${borde}" fill="#ffffff" stroke="#9fb0a7" stroke-width="1.5"/>${puntos}</svg>`;
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#e4e9e5" }}>
      <img alt="" width={1200} height={630} src={`data:image/svg+xml;base64,${Buffer.from(mapa).toString("base64")}`} style={{ position: "absolute", top: 0, left: 0 }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", display: "flex", alignItems: "baseline", justifyContent: "space-between", background: "#0b5d43", color: "#ffffff", padding: "18px 40px 22px" }}>
        <div style={{ fontSize: 60, fontWeight: 700 }}>ONID</div>
        <div style={{ fontSize: 34 }}>Infraestructura deportiva de El Salvador</div>
      </div>
      <div style={{ position: "absolute", right: 16, top: 10, fontSize: 16, color: "#46554d" }}>© colaboradores de OpenStreetMap</div>
    </div>, size);
}
