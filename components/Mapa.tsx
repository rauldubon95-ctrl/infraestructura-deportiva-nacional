"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { type Datos, type Entidad, type Espacio, GRUPOS, TRAMOS, distancia, grupoDe } from "@/lib/datos";
import { type Punto, capaCeldas, crearMapa } from "@/lib/mapa";

type Props = {
  datos: Datos;
  visibles: Entidad[];
  porVerificar: boolean;
  destino: number | null;
  seleccion: Espacio | null;
  lugar: Punto | null;
  enfoque: { punto: Punto; zoom: number } | null;
  midiendo: boolean;
  medida: Punto[];
  alElegir: (e: Espacio) => void;
  alTocar: (p: Punto) => void;
};

const ZOOM_FORMA = 15;

export default function Mapa(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, " · población HRSL (Meta/CIESIN)");
    mapa.current = m;
    L.geoJSON(actual.current.datos.departamentos, { interactive: false, style: { color: "#56645d", weight: 1, fill: false } }).addTo(m);
    m.on("click", (e) => actual.current.alTocar({ lat: e.latlng.lat, lng: e.latlng.lng }));
    return () => { desmontar(); mapa.current = null; };
  }, []);

  useEffect(() => {
    if (props.destino == null) return;
    const destino = props.destino;
    const capa = capaCeldas(props.datos.celdas, (c) => TRAMOS.find((t) => c[destino] < t.hasta)!.color).addTo(mapa.current!);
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
      const orden = [...props.visibles].sort((a, b) => (a.properties.nivel ?? 0) - (b.properties.nivel ?? 0));
      if (cerca) // el contorno de cada predio, para entender qué canchas son del mismo sitio
        for (const f of props.datos.espacios)
          if (f.properties.no_cuenta_por === "predio" && vista.contains([f.properties.lat, f.properties.lng]))
            L.geoJSON(f.geometry, { interactive: false, style: { color: "#14201b", weight: 1.5, dashArray: "5 4", fill: false } }).addTo(grupo);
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
  }, [props.visibles, props.datos]);

  useEffect(() => {
    if (!props.porVerificar) return;
    const g = L.layerGroup().addTo(mapa.current!);
    for (const v of props.datos.porVerificar) {
      // Los nombres vienen de otra fuente: entran como texto, nunca como HTML
      const caja = document.createElement("div"), nombre = document.createElement("strong"), nota = document.createElement("p"), enlace = document.createElement("a");
      nombre.textContent = v.nombre;
      nota.textContent = `Otra fuente la menciona aquí. El espacio dibujado más cercano está a ${distancia(v.espacio_mas_cercano_m)}.`;
      enlace.href = "/aportar"; enlace.textContent = "¿La conoce? Cuéntenos";
      caja.append(nombre, nota, enlace);
      L.circleMarker([v.lat, v.lng], { radius: 7, color: "#b3261e", weight: 2.5, dashArray: "3 3", fillColor: "#ffffff", fillOpacity: 0.85, bubblingMouseEvents: false }).bindPopup(caja).addTo(g);
    }
    return () => { g.remove(); };
  }, [props.datos, props.porVerificar]);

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
