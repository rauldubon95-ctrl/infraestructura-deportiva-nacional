"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import { type Celda, type Datos, type Entidad, type Espacio, GRUPOS, TRAMOS, grupoDe } from "@/lib/datos";

export type Punto = { lat: number; lng: number };

type Props = {
  datos: Datos;
  visibles: Entidad[];
  destino: number | null;
  seleccion: Espacio | null;
  lugar: Punto | null;
  enfoque: { punto: Punto; zoom: number } | null;
  midiendo: boolean;
  medida: Punto[];
  alElegir: (e: Espacio) => void;
  alTocar: (p: Punto) => void;
};

const PASO = 0.05;
const ZOOM_FORMA = 15;

/** Dibuja la cuadrícula de población en teselas: 43 mil rectángulos sueltos harían lento el mapa. */
function capaCeldas(celdas: Celda[], destino: number) {
  const indice = new Map<string, Celda[]>();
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
      const medio = 250 / (156543.034 * Math.cos((no.lat * Math.PI) / 180) / 2 ** t.z);
      const w = Math.max(1.2, medio * 2);
      for (let i = Math.floor(se.lat / PASO) - 1; i <= Math.floor(no.lat / PASO) + 1; i++)
        for (let j = Math.floor(no.lng / PASO) - 1; j <= Math.floor(se.lng / PASO) + 1; j++)
          for (const c of indice.get(`${i}:${j}`) ?? []) {
            const p = this._map.project([c[0], c[1]], t.z).subtract(origen);
            ctx.fillStyle = TRAMOS.find((r) => c[destino] < r.hasta)!.color;
            ctx.fillRect(p.x - w / 2, p.y - w / 2, w, w);
          }
      return lienzo;
    },
  }) as unknown as new (o: L.GridLayerOptions) => L.GridLayer;
  return new Capa({ opacity: 0.78, pane: "celdas", bounds: [[13, -90.2], [14.5, -87.6]] });
}

export default function Mapa(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const m = L.map(caja.current!, { zoomControl: false, preferCanvas: true, minZoom: 7, zoomSnap: 0.25, maxBounds: [[11.5, -92], [16, -86]] });
    mapa.current = m;
    m.createPane("celdas").style.zIndex = "250";
    m.fitBounds([[13.15, -90.13], [14.45, -87.69]]);
    L.control.zoom({ position: "bottomright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
    L.control.scale({ imperial: false, position: "topright" }).addTo(m);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, className: "mapa-base",
      attribution: '© <a href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a> · Overture Maps · población HRSL (Meta/CIESIN)',
    }).addTo(m);
    L.geoJSON(actual.current.datos.departamentos, { interactive: false, style: { color: "#56645d", weight: 1, fill: false } }).addTo(m);
    m.on("click", (e) => actual.current.alTocar({ lat: e.latlng.lat, lng: e.latlng.lng }));
    const ajuste = new ResizeObserver(() => m.invalidateSize());
    ajuste.observe(caja.current!);
    return () => { ajuste.disconnect(); m.remove(); mapa.current = null; };
  }, []);

  useEffect(() => {
    if (props.destino == null) return;
    const capa = capaCeldas(props.datos.celdas, props.destino).addTo(mapa.current!);
    return () => { capa.remove(); };
  }, [props.datos, props.destino]);

  useEffect(() => {
    const m = mapa.current!;
    const grupo = L.layerGroup().addTo(m);
    const elegir = (e: Espacio) => (ev: L.LeafletMouseEvent) => {
      if (actual.current.midiendo) return; // el clic sigue hacia el mapa y agrega un vértice
      L.DomEvent.stop(ev);
      actual.current.alElegir(e);
    };
    const dibujar = () => {
      grupo.clearLayers();
      const cerca = m.getZoom() >= ZOOM_FORMA, vista = m.getBounds().pad(0.2);
      const orden = [...props.visibles].sort((a, b) => Number(a.properties.clase === "stadium") - Number(b.properties.clase === "stadium"));
      for (const f of orden) {
        const e = f.properties, color = GRUPOS[grupoDe(e)].color;
        if (cerca) {
          if (vista.contains([e.lat, e.lng]))
            L.geoJSON(f.geometry, { style: { color, weight: 2, fillColor: color, fillOpacity: 0.3 } }).on("click", elegir(e)).addTo(grupo);
        } else {
          const estadio = e.clase === "stadium", lejos = m.getZoom() < 10;
          L.circleMarker([e.lat, e.lng], { radius: (estadio ? 6 : 4) - (lejos ? 1.5 : 0), color: estadio ? "#14201b" : "#ffffff", weight: estadio && !lejos ? 2 : 1, fillColor: color, fillOpacity: 1 })
            .on("click", elegir(e)).addTo(grupo);
        }
      }
    };
    dibujar();
    m.on("moveend", dibujar);
    return () => { m.off("moveend", dibujar); grupo.remove(); };
  }, [props.visibles]);

  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    if (props.lugar) {
      const c: L.LatLngTuple = [props.lugar.lat, props.lugar.lng];
      for (const km of [2, 5, 10]) L.circle(c, { radius: km * 1000, color: "#14201b", weight: 1.5, dashArray: "4 5", fill: false, interactive: false }).addTo(g);
      L.circleMarker(c, { radius: 8, color: "#ffffff", weight: 3, fillColor: "#14201b", fillOpacity: 1, interactive: false }).addTo(g);
    }
    if (props.seleccion) L.circleMarker([props.seleccion.lat, props.seleccion.lng], { radius: 15, color: "#14201b", weight: 3, fill: false, interactive: false }).addTo(g);
    return () => { g.remove(); };
  }, [props.lugar, props.seleccion, props.visibles]);

  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    const pts = props.medida.map((p): L.LatLngTuple => [p.lat, p.lng]);
    if (pts.length > 1) L.polyline(pts, { color: "#14201b", weight: 3, dashArray: "8 6", interactive: false }).addTo(g);
    for (const p of pts) L.circleMarker(p, { radius: 5, color: "#ffffff", weight: 2, fillColor: "#14201b", fillOpacity: 1, interactive: false }).addTo(g);
    return () => { g.remove(); };
  }, [props.medida]);

  useEffect(() => {
    if (!props.enfoque) return;
    const { punto, zoom } = props.enfoque;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    mapa.current!.setView([punto.lat, punto.lng], zoom, { animate: !quieto });
  }, [props.enfoque]);

  // La clase va en el contenedor de afuera: Leaflet administra las del suyo y React las borraría
  return (
    <div className={`h-full ${props.midiendo ? "midiendo" : ""}`}>
      <div ref={caja} role="application" aria-label="Mapa de espacios deportivos" />
    </div>
  );
}
