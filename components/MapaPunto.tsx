"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { type Entidad, GRUPOS, grupoDe } from "@/lib/datos";
import { deCerca } from "@/lib/enlaces";
import { type Punto, crearMapa } from "@/lib/mapa";

type Props = {
  espacios: Entidad[]; punto: Punto | null;
  /** Metros de error del teléfono: se dibuja el círculo donde podría estar */
  precision: number | null;
  /** Un espacio del mapa no se mueve de lugar */
  fijo: boolean;
  alElegir: (p: Punto, espacio: Entidad | null) => void;
  /** La persona arrastró la marca o puso la mira encima */
  alMover: (p: Punto) => void;
};

const MARCA = L.divIcon({ className: "", iconSize: [44, 44], html: '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="13" fill="none" stroke="#fff" stroke-width="7"/><circle cx="22" cy="22" r="13" fill="none" stroke="#14201b" stroke-width="4"/><circle cx="22" cy="22" r="2" fill="#14201b"/></svg>' });

export default function MapaPunto(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, "");
    mapa.current = m;
    const vista = deCerca(window.location.hash); // se llegó desde la ficha de un lugar
    if (vista) m.setView([vista.lat, vista.lng], 17, { animate: false });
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
    const m = mapa.current!, c: L.LatLngTuple = [props.punto.lat, props.punto.lng], g = L.layerGroup().addTo(m);
    if (props.precision) L.circle(c, { radius: props.precision, color: "#14201b", weight: 1, dashArray: "4 4", fillColor: "#14201b", fillOpacity: 0.08, interactive: false }).addTo(g);
    L.marker(c, { icon: MARCA, draggable: !props.fijo, interactive: !props.fijo, autoPan: true, keyboard: false, title: props.fijo ? "" : "Arrastre para corregir", alt: "Lugar marcado" })
      .on("dragend", (e) => { const q = (e.target as L.Marker).getLatLng(); actual.current.alMover({ lat: q.lat, lng: q.lng }); }).addTo(g);
    if (m.getZoom() < 15) m.setView(c, 17, { animate: false }); else if (!m.getBounds().pad(-0.1).contains(c)) m.panTo(c, { animate: false });
    return () => { g.remove(); };
  }, [props.punto, props.precision, props.fijo]);

  const enLaMira = () => { const c = mapa.current!.getCenter(); actual.current.alMover({ lat: c.lat, lng: c.lng }); };
  return (
    <div className="h-full">
      <div ref={caja} role="application" aria-label="Mapa para señalar el lugar" />
      <svg className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] size-7 -translate-x-1/2 -translate-y-1/2" viewBox="0 0 28 28" aria-hidden><path d="M14 2v9M14 17v9M2 14h9M17 14h9" stroke="#fff" strokeWidth="4" /><path d="M14 2v9M14 17v9M2 14h9M17 14h9" stroke="#14201b" strokeWidth="1.75" /></svg>
      <button type="button" onClick={enLaMira} className="absolute left-3 top-3 z-[1000] min-h-11 rounded border border-linea bg-white px-3 text-sm font-medium shadow-sm hover:border-cancha">Marcar donde está la mira</button>
    </div>
  );
}
