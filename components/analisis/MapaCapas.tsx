"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Aporte } from "@/lib/aportes";
import { type Encima, type Tema, TEMAS, leerHexagono } from "@/lib/capas";
import { type Lugar, type Ubicada, entero } from "@/lib/datos";
import type { Candidato } from "@/lib/patrones";
import { type Punto, capaHexagonos, capaOpamss, capaSatelital, crearMapa, dibujarInstalaciones, dibujarLimites, dibujarNombres } from "@/lib/mapa";
import { type CeldaValor, type Ficha, aprox } from "@/lib/presion";
import type { SedePresion } from "@/lib/sedes";
import { COLORES_VIAJE, type Trazo } from "@/lib/viajes";
import { type Alcance, COLORES_ALCANCE, type Parada, type Zona } from "@/lib/traslado";

type Props = {
  departamentos: GeoJSON.FeatureCollection; lugares: Lugar[]; territorio: string;
  tema: Tema; celdas: CeldaValor[]; horas: number; opacidad: number; encima: ReadonlySet<Encima>;
  fichas: Ficha[]; aportes: Aporte[]; zonas: Zona[]; flujos: Trazo[]; paradas: Parada[]; candidatos: Candidato[]; indes: Ubicada[]; sedes: SedePresion[]; pasoSede: number; radio: number;
  centro: Punto | null; ruta: [number, number][] | null; alcance: Alcance | null; enfoque: (Punto & { zoom?: number }) | null;
  alElegir: (f: Ficha) => void; alElegirAporte: (a: Aporte) => void; alElegirZona: (z: Zona) => void; alElegirCandidato: (c: Candidato) => void; alElegirIndes: (i: Ubicada) => void; alElegirSede: (s: SedePresion) => void; alTocar: (p: Punto) => void; alFallarOficial: () => void; alFallarSatelite: () => void;
};

const ZOOM_ESPACIOS = 11;
const TINTA = "#14201b";

/** Curva suave hacia la derecha del viaje, para que la ida y la vuelta no se tapen */
function curva([a, b]: [number, number], [c, d]: [number, number]): L.LatLngTuple[] {
  const mx = (a + c) / 2 + (b - d) * 0.14, my = (b + d) / 2 + (c - a) * 0.14;
  return Array.from({ length: 17 }, (_, i) => { const t = i / 16, u = 1 - t; return [u * u * a + 2 * u * t * mx + t * t * c, u * u * b + 2 * u * t * my + t * t * d]; });
}

export default function MapaCapas(props: Props) {
  const caja = useRef<HTMLDivElement>(null), mapa = useRef<L.Map | null>(null), hexagonos = useRef<ReturnType<typeof capaHexagonos> | null>(null);
  const actual = useRef(props);
  const { tema, celdas, horas, opacidad, encima, fichas, aportes, zonas, flujos, paradas, candidatos, indes, sedes, pasoSede, radio, centro, ruta, alcance, enfoque } = props;
  useEffect(() => { actual.current = props; });

  useEffect(() => {
    const { mapa: m, desmontar } = crearMapa(caja.current!, " · Censo 2024 (BCR) · población HRSL (Meta/CIESIN)");
    mapa.current = m;
    m.on("click", (e) => actual.current.alTocar({ lat: e.latlng.lat, lng: e.latlng.lng }));
    if (window.matchMedia("(hover: hover)").matches) {
      const nota = L.tooltip({ className: "lectura", direction: "top", offset: [0, -14], opacity: 1 });
      m.on("mousemove", (e) => {
        const p = actual.current, h = p.tema === "nada" ? null : hexagonos.current?.en(e.latlng, m.getZoom());
        if (!h || (e.originalEvent.target as HTMLElement).closest(".zona")) return void nota.remove();
        nota.setLatLng(e.latlng).setContent(leerHexagono(p.tema, h.hab, h.valores, p.horas)).addTo(m);
      });
      m.on("mouseout movestart", () => { nota.remove(); });
    }
    return () => { desmontar(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current!, { limites, quitar } = dibujarLimites(m, props.departamentos, props.territorio);
    // En pantalla ancha se deja libre el mar, abajo a la izquierda, para la leyenda
    m.fitBounds(limites, { paddingTopLeft: [12, 12], paddingBottomRight: [12, m.getSize().x > 800 ? 130 : 12], animate: false });
    const sinNombres = dibujarNombres(m, props.departamentos, props.lugares, props.territorio);
    return () => { sinNombres(); quitar(); };
  }, [props.departamentos, props.lugares, props.territorio]);

  useEffect(() => {
    if (tema === "nada" || !celdas.length) return;
    const h = capaHexagonos(celdas, (v) => TEMAS[tema].color(v, horas), celdas[0].slice(3).map((_, i) => i + 3), actual.current.opacidad);
    h.capa.addTo(mapa.current!);
    hexagonos.current = h;
    return () => { h.capa.remove(); hexagonos.current = null; };
  }, [tema, celdas, horas]);
  useEffect(() => { hexagonos.current?.capa.setOpacity(opacidad); }, [opacidad, tema, celdas, horas]);

  const verEspacios = encima.has("espacios"), verZonas = encima.has("zonas"), verTrabajo = encima.has("trabajo"), verParadas = encima.has("paradas"), verEjes = encima.has("ejes"), verPico = encima.has("pico"), verSatelite = encima.has("satelite"), verCandidatos = encima.has("candidatos"), verIndes = encima.has("indes"), verSedes = encima.has("sedes");

  useEffect(() => {
    if (!verSatelite) return;
    const c = capaSatelital().on("tileerror", () => actual.current.alFallarSatelite()).addTo(mapa.current!);
    return () => { c.remove(); };
  }, [verSatelite]);

  useEffect(() => {
    if (!verCandidatos) return;
    const g = L.layerGroup().addTo(mapa.current!);
    for (const c of candidatos) L.circleMarker([c.lat, c.lng], { radius: 7, color: "#b3245f", weight: 3, dashArray: "4 3", fillColor: "#ffffff", fillOpacity: 1 })
      .bindTooltip(`${c.nombre}. Por verificar`, { className: "lectura", opacity: 1 }).on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegirCandidato(c); }).addTo(g);
    return () => { g.remove(); };
  }, [verCandidatos, candidatos]);

  useEffect(() => {
    if (!verIndes) return;
    const g = L.layerGroup().addTo(mapa.current!);
    dibujarInstalaciones(g, indes, (i) => actual.current.alElegirIndes(i));
    return () => { g.remove(); };
  }, [verIndes, indes]);

  useEffect(() => {
    if (!verSedes) return;
    const g = L.layerGroup().addTo(mapa.current!);
    // Las grandes primero, para que no tapen a las demás
    for (const s of [...sedes].sort((a, b) => b.dependen[pasoSede] - a.dependen[pasoSede])) L.circleMarker([s.lat, s.lng], { radius: Math.max(4, Math.min(18, Math.sqrt(s.dependen[pasoSede]) / 27)), color: TINTA, weight: 1.5, fillColor: "#f2a600", fillOpacity: 0.9 })
      .bindTooltip(`${s.nombre}. Dependen ${aprox(s.dependen[pasoSede])} personas`, { className: "lectura", opacity: 1 }).on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegirSede(s); }).addTo(g);
    return () => { g.remove(); };
  }, [verSedes, sedes, pasoSede]);

  useEffect(() => {
    if (!verTrabajo) return;
    const g = L.layerGroup().addTo(mapa.current!);
    // Los grandes al final, para que queden encima
    for (const f of [...flujos].reverse()) L.polyline(curva(f.de, f.a), { color: COLORES_VIAJE[f.llega ? "llega" : "sale"], weight: Math.max(1.2, Math.sqrt(f.personas) / 17), opacity: 0.6, lineCap: "round" })
      .bindTooltip(f.texto, { sticky: true, className: "lectura", opacity: 1 }).addTo(g);
    // Una línea no dice hacia dónde va: el círculo marca la llegada y crece con la gente que recibe de los viajes dibujados
    const llegadas = new Map<string, Trazo>();
    for (const f of flujos) { const k = f.a.join(), x = llegadas.get(k); llegadas.set(k, x ? { ...x, personas: x.personas + f.personas } : f); }
    for (const f of llegadas.values()) L.circleMarker(f.a, { radius: Math.max(3, Math.min(16, Math.sqrt(f.personas) / 25)), color: "#ffffff", weight: 1.5, fillColor: COLORES_VIAJE[f.llega ? "llega" : "sale"], fillOpacity: 1 })
      .bindTooltip(`${f.destino}: llegan ${entero(f.personas)} personas en los viajes dibujados`, { className: "lectura", opacity: 1 }).addTo(g);
    return () => { g.remove(); };
  }, [verTrabajo, flujos]);

  useEffect(() => {
    // Los números son los de las capas del servicio de la OPAMSS
    const capas = [...(verPico ? [11] : []), ...(verEjes ? [16] : [])].map((n) => capaOpamss(n, () => actual.current.alFallarOficial()).addTo(mapa.current!));
    return () => capas.forEach((c) => c.remove());
  }, [verEjes, verPico]);

  useEffect(() => {
    if (!verParadas) return;
    const g = L.layerGroup().addTo(mapa.current!);
    for (const [lat, lng, terminal, nombre] of paradas) L.circleMarker([lat, lng], { radius: terminal ? 5 : 3, color: TINTA, weight: 1.5, fillColor: "#ffffff", fillOpacity: 1 })
      .bindTooltip(nombre ?? (terminal ? "Terminal sin nombre" : "Parada sin nombre"), { className: "lectura", opacity: 1 }).addTo(g);
    return () => { g.remove(); };
  }, [verParadas, paradas]);

  useEffect(() => {
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    const dibujar = () => {
      g.clearLayers();
      const z = m.getZoom(), escala = z >= 14 ? 1 : z >= 12.5 ? 0.75 : 0.5, vista = m.getBounds().pad(0.2);
      if (verEspacios && z >= ZOOM_ESPACIOS) for (const f of fichas) {
        if (!vista.contains([f.espacio.lat, f.espacio.lng])) continue;
        L.circleMarker([f.espacio.lat, f.espacio.lng], { radius: Math.max(3.5, Math.min(24, Math.sqrt(f.dependen) / 5) * escala), color: TINTA, weight: 1, fillColor: "#f2a600", fillOpacity: 0.9 })
          .on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegir(f); }).addTo(g);
      }
      for (const a of aportes) L.circleMarker([a.lat, a.lng], { radius: 9, color: "#ffffff", weight: 2, fillColor: "#0b5d43", fillOpacity: 1 })
        .on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegirAporte(a); }).addTo(g);
    };
    dibujar();
    m.on("moveend", dibujar);
    return () => { m.off("moveend", dibujar); g.remove(); };
  }, [verEspacios, fichas, aportes]);

  useEffect(() => {
    if (!verZonas) return;
    const g = L.layerGroup().addTo(mapa.current!);
    zonas.forEach((z, i) => {
      const lado = i < 3 ? 30 : 25;
      L.marker([z.lat, z.lng], { icon: L.divIcon({ className: "zona", html: String(i + 1), iconSize: [lado, lado] }), title: `Zona ${i + 1}: ${z.municipio}, ${aprox(z.gana)} personas`, zIndexOffset: -10 * i })
        .on("click", (ev) => { L.DomEvent.stop(ev); actual.current.alElegirZona(z); }).addTo(g);
    });
    return () => { g.remove(); };
  }, [verZonas, zonas]);

  useEffect(() => {
    const g = L.layerGroup().addTo(mapa.current!);
    // Radio cero: una sede se mide por calle a decenas de kilómetros, y un círculo diría otra cosa
    if (centro && radio && !ruta && !alcance) L.circle([centro.lat, centro.lng], { radius: radio * 1000, color: TINTA, weight: 2, dashArray: "5 6", fill: false, interactive: false }).addTo(g);
    if (centro) L.circleMarker([centro.lat, centro.lng], { radius: 9, color: "#ffffff", weight: 3, fillColor: TINTA, fillOpacity: 1, interactive: false }).addTo(g);
    return () => { g.remove(); };
  }, [centro, ruta, alcance, radio]);

  useEffect(() => {
    if (!alcance) return;
    const m = mapa.current!, g = L.layerGroup().addTo(m), [la, lo] = alcance.origen, todo = L.latLngBounds([]);
    // Lo más lejano primero, para que lo cercano quede encima
    [...alcance.pasos].reverse().forEach((p, i) => {
      const lineas: L.LatLngTuple[][] = [];
      for (let k = 0; k < p.tramos.length; k += 4) lineas.push([[(la + p.tramos[k]) / 1e5, (lo + p.tramos[k + 1]) / 1e5], [(la + p.tramos[k + 2]) / 1e5, (lo + p.tramos[k + 3]) / 1e5]]);
      if (lineas.length) todo.extend(L.polyline(lineas, { color: COLORES_ALCANCE[COLORES_ALCANCE.length - 1 - i], weight: 4, opacity: 0.95, interactive: false }).addTo(g).getBounds());
    });
    if (todo.isValid()) m.fitBounds(todo, { padding: [30, 30], maxZoom: 15, animate: false });
    return () => { g.remove(); };
  }, [alcance]);

  useEffect(() => {
    if (!ruta || ruta.length < 2) return;
    const m = mapa.current!, g = L.layerGroup().addTo(m);
    L.polyline(ruta, { color: "#ffffff", weight: 9, opacity: 0.95, interactive: false }).addTo(g);
    const linea = L.polyline(ruta, { color: "#d6336c", weight: 5, interactive: false }).addTo(g);
    L.circleMarker(ruta[ruta.length - 1], { radius: 9, color: "#ffffff", weight: 3, fillColor: "#d6336c", fillOpacity: 1, interactive: false }).addTo(g);
    m.fitBounds(linea.getBounds(), { padding: [60, 60], maxZoom: 15, animate: false });
    return () => { g.remove(); };
  }, [ruta]);

  useEffect(() => { if (enfoque) mapa.current!.setView([enfoque.lat, enfoque.lng], enfoque.zoom ?? 13.5, { animate: false }); }, [enfoque]);

  return <div className="h-full"><div ref={caja} role="application" aria-label={`Mapa: ${TEMAS[tema].nombre}`} /></div>;
}
