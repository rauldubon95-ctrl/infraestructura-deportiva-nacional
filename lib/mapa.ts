import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type Punto = { lat: number; lng: number };

const PASO = 0.05;
export const PAIS: L.LatLngBoundsLiteral = [[13.15, -90.13], [14.45, -87.69]];

/** Mapa base común. Devuelve también cómo desmontarlo. */
export function crearMapa(caja: HTMLElement, atribucion: string) {
  const m = L.map(caja, { zoomControl: false, preferCanvas: true, minZoom: 7, zoomSnap: 0.25, maxBounds: [[11.5, -92], [16, -86]] });
  m.createPane("celdas").style.zIndex = "250";
  m.fitBounds(PAIS);
  L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
  L.control.scale({ imperial: false, position: "topright" }).addTo(m);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, className: "mapa-base",
    attribution: `© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a> · Overture Maps${atribucion}`,
  }).addTo(m);
  const ajuste = new ResizeObserver(() => m.invalidateSize());
  ajuste.observe(caja);
  return { mapa: m, desmontar: () => { ajuste.disconnect(); m.remove(); } };
}

/** Dibuja la cuadrícula de 500 m en teselas: 43 mil rectángulos sueltos harían lento el mapa. */
export function capaCeldas<T extends number[]>(celdas: T[], color: (c: T) => string) {
  const indice = new Map<string, T[]>();
  for (const c of celdas) {
    const k = `${Math.floor(c[0] / PASO)}:${Math.floor(c[1] / PASO)}`;
    const lista = indice.get(k);
    if (lista) lista.push(c); else indice.set(k, [c]);
  }
  const Capa = L.GridLayer.extend({
    createTile(this: L.GridLayer & { _map: L.Map }, t: L.Coords) {
      const lienzo = document.createElement("canvas");
      const lado = this.getTileSize();
      lienzo.width = lado.x; lienzo.height = lado.y;
      const ctx = lienzo.getContext("2d");
      if (!ctx) return lienzo;
      const origen = L.point(t.x * lado.x, t.y * lado.y);
      const no = this._map.unproject(origen, t.z), se = this._map.unproject(origen.add(lado), t.z);
      const w = Math.max(1.2, 500 / ((156543.034 * Math.cos((no.lat * Math.PI) / 180)) / 2 ** t.z));
      for (let i = Math.floor(se.lat / PASO) - 1; i <= Math.floor(no.lat / PASO) + 1; i++)
        for (let j = Math.floor(no.lng / PASO) - 1; j <= Math.floor(se.lng / PASO) + 1; j++)
          for (const c of indice.get(`${i}:${j}`) ?? []) {
            const p = this._map.project([c[0], c[1]], t.z).subtract(origen);
            ctx.fillStyle = color(c);
            ctx.fillRect(p.x - w / 2, p.y - w / 2, w, w);
          }
      return lienzo;
    },
  }) as unknown as new (o: L.GridLayerOptions) => L.GridLayer;
  return new Capa({ opacity: 0.78, pane: "celdas", bounds: [[13, -90.2], [14.5, -87.6]] });
}
