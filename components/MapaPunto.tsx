"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { type Entidad, GRUPOS, grupoDe } from "@/lib/datos";
import { type Punto, crearMapa } from "@/lib/mapa";

type Props = { espacios: Entidad[]; punto: Punto | null; alElegir: (p: Punto, espacio: Entidad | null) => void };

export default function MapaPunto(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, "");
    mapa.current = m;
    m.on("click", (e) => actual.current.alElegir({ lat: e.latlng.lat, lng: e.latlng.lng }, null));
    return () => { desmontar(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    const dibujar = () => {
      g.clearLayers();
      const vista = m.getBounds().pad(0.2), cerca = m.getZoom() >= 13;
      for (const f of props.espacios) {
        const e = f.properties;
        if (!vista.contains([e.lat, e.lng])) continue;
        L.circleMarker([e.lat, e.lng], { radius: cerca ? 9 : 3, color: "#ffffff", weight: cerca ? 2 : 0.5, fillColor: GRUPOS[grupoDe(e)].color, fillOpacity: 1, interactive: cerca })
          .on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegir({ lat: e.lat, lng: e.lng }, f); }).addTo(g);
      }
    };
    dibujar();
    m.on("moveend", dibujar);
    return () => { m.off("moveend", dibujar); g.remove(); };
  }, [props.espacios]);

  useEffect(() => {
    if (!props.punto) return;
    const m = mapa.current!, c: L.LatLngTuple = [props.punto.lat, props.punto.lng];
    const marca = L.circleMarker(c, { radius: 13, color: "#14201b", weight: 4, fill: false, interactive: false }).addTo(m);
    if (m.getZoom() < 15) m.setView(c, 16, { animate: false }); else m.panTo(c, { animate: false });
    return () => { marca.remove(); };
  }, [props.punto]);

  return <div className="h-full"><div ref={caja} role="application" aria-label="Mapa para señalar el lugar" /></div>;
}
