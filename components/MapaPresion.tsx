"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Aporte } from "@/lib/aportes";
import { type Punto, capaCeldas, crearMapa } from "@/lib/mapa";
import { type CeldaPresion, type Ficha, colorPresion } from "@/lib/presion";

type Props = {
  departamentos: GeoJSON.FeatureCollection; territorio: string; celdas: CeldaPresion[]; horas: number; fichas: Ficha[]; aportes: Aporte[];
  centro: Punto | null; radio: number; enfoque: Punto | null; alElegir: (f: Ficha) => void; alElegirAporte: (a: Aporte) => void; alTocar: (p: Punto) => void;
};

export default function MapaPresion(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  const { centro, radio } = props;
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, " · población HRSL (Meta/CIESIN) ajustada al censo 2024");
    mapa.current = m;
    m.on("click", (e) => actual.current.alTocar({ lat: e.latlng.lat, lng: e.latlng.lng }));
    return () => { desmontar(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current!;
    const capa = L.geoJSON(props.departamentos, {
      interactive: false, filter: (f) => !props.territorio || f.properties.nombre === props.territorio, style: { color: "#14201b", weight: props.territorio ? 2 : 1, fill: false },
    }).addTo(m);
    m.fitBounds(capa.getBounds(), { padding: [12, 12], animate: false });
    return () => { capa.remove(); };
  }, [props.departamentos, props.territorio]);

  useEffect(() => {
    const capa = capaCeldas(props.celdas, (c) => colorPresion(c[3], props.horas)).addTo(mapa.current!);
    return () => { capa.remove(); };
  }, [props.celdas, props.horas]);

  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    const dibujar = () => {
      g.clearLayers();
      const z = m.getZoom(), escala = z >= 14 ? 1 : z >= 12 ? 0.7 : z >= 10 ? 0.4 : 0.2, vista = m.getBounds().pad(0.2);
      for (const f of props.fichas) {
        if (!vista.contains([f.espacio.lat, f.espacio.lng])) continue;
        L.circleMarker([f.espacio.lat, f.espacio.lng], { radius: Math.max(2, Math.min(24, Math.sqrt(f.dependen) / 5) * escala), color: "#14201b", weight: 1, fillColor: "#f2a600", fillOpacity: 0.85 })
          .on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegir(f); }).addTo(g);
      }
      for (const a of props.aportes) L.circleMarker([a.lat, a.lng], { radius: 9, color: "#ffffff", weight: 2, fillColor: "#0b5d43", fillOpacity: 1 })
        .on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegirAporte(a); }).addTo(g);
    };
    dibujar();
    m.on("moveend", dibujar);
    return () => { m.off("moveend", dibujar); g.remove(); };
  }, [props.fichas, props.aportes]);

  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    if (centro) {
      L.circle([centro.lat, centro.lng], { radius: radio * 1000, color: "#14201b", weight: 2, dashArray: "5 6", fill: false, interactive: false }).addTo(g);
      L.circleMarker([centro.lat, centro.lng], { radius: 9, color: "#ffffff", weight: 3, fillColor: "#14201b", fillOpacity: 1, interactive: false }).addTo(g);
    }
    return () => { g.remove(); };
  }, [centro, radio]);

  useEffect(() => { if (props.enfoque) mapa.current!.setView([props.enfoque.lat, props.enfoque.lng], 14, { animate: false }); }, [props.enfoque]);

  return <div className="h-full"><div ref={caja} role="application" aria-label="Mapa de presión y oportunidad de práctica" /></div>;
}
