"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import { type Entidad, GRUPOS, type Lugar, type SedeUniversitaria, type Universidad, grupoDe } from "@/lib/datos";
import { type Punto, crearMapa, dibujarLimites, dibujarNombres, dibujarUniversidades, encuadrar } from "@/lib/mapa";

type Props = { sedes: SedeUniversitaria[]; espacios: Entidad[]; departamentos: GeoJSON.FeatureCollection; lugares: Lugar[]; elegida: (Punto & { id: string }) | null; alElegir: (u: Universidad) => void };

export default function MapaUniversidades(props: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<L.Map | null>(null);
  const actual = useRef(props);
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, "");
    mapa.current = m;
    m.scrollWheelZoom.disable(); // la página se desplaza: la rueda no debe quedar atrapada en el mapa
    dibujarLimites(m, actual.current.departamentos);
    dibujarNombres(m, actual.current.departamentos, actual.current.lugares);
    return () => { desmontar(); mapa.current = null; };
  }, []);
  useEffect(() => dibujarUniversidades(mapa.current!, props.sedes, (u) => actual.current.alElegir(u)), [props.sedes]);
  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    const dibujar = () => {
      g.clearLayers();
      if (m.getZoom() < 15) return;
      const vista = m.getBounds().pad(0.2);
      for (const f of props.espacios) {
        const e = f.properties, color = GRUPOS[grupoDe(e)].color;
        if (e.fuera !== "uso" && e.fuera !== "pieza" && e.fuera !== "doble" && vista.contains([e.lat, e.lng])) L.geoJSON(f.geometry, { interactive: false, style: { color, weight: 2, fillColor: color, fillOpacity: 0.35 } }).addTo(g);
      }
    };
    dibujar();
    m.on("moveend", dibujar);
    return () => { m.off("moveend", dibujar); g.remove(); };
  }, [props.espacios]);
  useEffect(() => {
    const u = props.elegida;
    if (u) encuadrar(mapa.current!, u, 17, actual.current.sedes.find((s) => s.properties.id === u.id)?.geometry, false);
  }, [props.elegida]);

  return <div className="h-full"><div ref={caja} role="application" aria-label="Mapa de universidades" /></div>;
}
