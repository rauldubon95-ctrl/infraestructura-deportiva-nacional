"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { type Celda, type Datos, type Entidad, type Espacio, GRUPOS, type SedeUniversitaria, type Ubicada, type Universidad, grupoDe, tramosDe } from "@/lib/datos";
import { type Punto, capaHexagonos, crearMapa, dibujarInstalaciones, dibujarLimites, dibujarNombres, dibujarUniversidades, encuadrar } from "@/lib/mapa";

type Props = {
  datos: Datos;
  /** Null mientras llega: el mapa se ve antes que la población */
  celdas: Celda[] | null;
  visibles: Entidad[];
  instalaciones: Ubicada[];
  universidades: SedeUniversitaria[];
  destino: number | null;
  seleccion: Punto | null;
  lugar: Punto | null;
  enfoque: { punto: Punto; zoom: number; forma?: GeoJSON.Geometry | null } | null;
  midiendo: boolean;
  medida: Punto[];
  alElegir: (e: Espacio) => void;
  alElegirInstalacion: (i: Ubicada) => void;
  alElegirUniversidad: (u: Universidad) => void;
  alTocar: (p: Punto) => void;
};

const ZOOM_FORMA = 15;

export default function Mapa(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, " · Censo 2024 (BCR) · población HRSL (Meta/CIESIN)");
    mapa.current = m;
    const { departamentos, lugares } = actual.current.datos;
    dibujarLimites(m, departamentos);
    dibujarNombres(m, departamentos, lugares);
    m.on("click", (e) => actual.current.alTocar({ lat: e.latlng.lat, lng: e.latlng.lng }));
    return () => { desmontar(); mapa.current = null; };
  }, []);

  useEffect(() => {
    if (props.destino == null || !props.celdas) return;
    const { capa } = capaHexagonos(props.celdas, ([m]) => tramosDe(props.destino!).find((t) => m! < t.hasta)!.color, [props.destino], 0.8);
    capa.addTo(mapa.current!);
    return () => { capa.remove(); };
  }, [props.celdas, props.destino]);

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
      const orden = [...props.visibles].sort((a, b) => (a.properties.nivel ?? 0) - (b.properties.nivel ?? 0));
      for (const f of orden) {
        const e = f.properties, color = GRUPOS[grupoDe(e)].color;
        if (cerca) {
          if (vista.contains([e.lat, e.lng]))
            L.geoJSON(f.geometry, { style: { color, weight: 2, fillColor: color, fillOpacity: 0.3 } }).on("click", elegir(e)).addTo(grupo);
        } else {
          const mayor = (e.nivel ?? 0) >= 2, lejos = m.getZoom() < 10;
          L.circleMarker([e.lat, e.lng], { radius: (mayor ? 6 : 4) - (lejos ? 1.5 : 0), color: mayor ? "#14201b" : "#ffffff", weight: mayor && !lejos ? 2 : 1, fillColor: color, fillOpacity: 1 })
            .on("click", elegir(e)).addTo(grupo);
        }
      }
    };
    dibujar();
    m.on("moveend", dibujar);
    return () => { m.off("moveend", dibujar); grupo.remove(); };
  }, [props.visibles]);

  useEffect(() => {
    // Al medir se quitan: un marcador atrapa el toque y no dejaría poner el punto
    if (!props.midiendo) return dibujarInstalaciones(mapa.current!, props.instalaciones, (i) => actual.current.alElegirInstalacion(i));
  }, [props.instalaciones, props.midiendo]);
  useEffect(() => {
    if (!props.midiendo) return dibujarUniversidades(mapa.current!, props.universidades, (u) => actual.current.alElegirUniversidad(u));
  }, [props.universidades, props.midiendo]);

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
    const { punto, zoom, forma } = props.enfoque;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    encuadrar(mapa.current!, punto, zoom, forma, !quieto);
  }, [props.enfoque]);

  // La clase va en el contenedor de afuera: Leaflet administra las del suyo y React las borraría
  return (
    <div className={`h-full ${props.midiendo ? "midiendo" : ""}`}>
      <div ref={caja} role="application" aria-label="Mapa de espacios deportivos" />
    </div>
  );
}
