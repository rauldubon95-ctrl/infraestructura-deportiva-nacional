"use client";

import { ExternalLink } from "lucide-react";
import { entero } from "@/lib/datos";
import type { Punto } from "@/lib/mapa";
import { enEditorOsm, enGoogleEarth, enGoogleMaps } from "@/lib/enlaces";
import type { Candidato, Patrones } from "@/lib/patrones";
import { DEPORTES_MODELO, type Deporte, aprox } from "@/lib/presion";
import { Encabezado, boton } from "./comunes";

const entre = ([a, b]: [number, number]) => `entre ${a.toFixed(0)} % y ${b.toFixed(0)} %`;

/** Dos preguntas antes de creer una cifra: ¿puede ser que falte dibujar?, ¿puede ser casualidad? */
export default function Firmeza({ p, depto, deporte, radio, viendo, alVer }: { p: Patrones; depto: string; deporte: Deporte; radio: number; viendo: boolean; alVer: () => void }) {
  const { mapeo } = p, visto = mapeo.coinciden["150"], sin = mapeo.sin_espacio[radio], pais = p.azar[deporte][radio], [menos, mas] = pais.azar_rango;
  const [real, azar, v] = p.departamentos[depto]?.[deporte][radio] ?? [pais.real, pais.azar, 0];
  const propio = depto ? mapeo.departamentos[depto] : null, flojos = Object.entries(mapeo.departamentos).filter(([, x]) => x.poco_dibujado);
  return (
    <section className="space-y-4 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">¿Qué tan firme es esta cifra?</h2>
      <div className="space-y-1">
        <h3 className="font-semibold">Al mapa le faltan canchas</h3>
        <p>De cada 100 canchas y estadios que aparecen en otra fuente, {visto.pct.toFixed(0)} están dibujados en el mapa que usamos.
          {!depto && deporte === "todos" && <> Si estuvieran todos, la población sin espacio a {radio} km bajaría de {sin.mapa.toFixed(0)} % a cerca de {sin.si_el_mapa_estuviera_completo.toFixed(0)} %. Es una estimación: supone que las que faltan están donde vive más gente.</>}</p>
        {propio?.poco_dibujado && <p className="rounded bg-aviso-fondo p-2 text-aviso"><strong>Cuidado con {depto}:</strong> solo {propio.dibujados} de {propio.de} lugares conocidos están dibujados. Aquí la falta puede ser del mapa y no de canchas.</p>}
        {!depto && flojos.map(([n, x]) => <p key={n}>El caso más claro es {n}: solo {x.dibujados} de {x.de} están dibujados. Ahí la falta puede ser del mapa.</p>)}
      </div>
      {depto ? <div className="space-y-1">
        <h3 className="font-semibold">{v === 1 ? "Aquí falta más de lo esperable" : v === -1 ? "Aquí falta menos de lo esperable" : "Aquí la diferencia no es clara"}</h3>
        <p>Imagine las mismas canchas del país puestas al azar, más donde vive más gente. En {depto} le faltaría espacio cerca al {azar.toFixed(0)} % de la población; hoy le falta al <strong>{real.toFixed(0)} %</strong>.{v === 0 && " Puede ser casualidad, o depender de cómo se cuente."}</p>
      </div> : <div className="space-y-1">
        <h3 className="font-semibold">{real > mas + 1 ? "Hay más gente sin espacio de lo que daría el azar" : real < menos - 1 ? "Hay menos gente sin espacio de lo que daría el azar" : azar > 15 ? "Pesa más cuántas hay que dónde están" : "El reparto se parece al que daría el azar"}</h3>
        <p>Imagine las mismas canchas del país puestas al azar, más donde vive más gente. Sin espacio cerca quedaría {entre(pais.azar_rango)} de la población; hoy es el <strong>{real.toFixed(0)} %</strong>.{azar > 15 && " Mejorar solo la ubicación no resolvería la falta."} Por municipio sí hay diferencias claras.</p>
      </div>}
      <button className={boton} aria-pressed={viendo} onClick={alVer}>{viendo ? "Volver a la presión" : "Ver en el mapa dónde falta más de lo esperable"}</button>
      <p className="text-xs text-tenue">Contraste con {mapeo.referencia} lugares de Overture Places; con esa cantidad, el {visto.pct.toFixed(0)} puede estar entre {visto.intervalo[0].toFixed(0)} y {visto.intervalo[1].toFixed(0)}. Reparto al azar repetido {entero(p.repeticiones)} veces, contando de tres maneras las canchas que están juntas.</p>
    </section>
  );
}

/** Mirar en Google Maps y dibujar en OpenStreetMap: ninguno necesita clave. Lo que se dibuja en OpenStreetMap llega aquí al actualizar los datos. */
export function Verificar({ punto }: { punto: Punto }) {
  const enlace = `${boton} no-underline`;
  return (
    <div className="space-y-2 border-t border-linea pt-3 text-sm">
      <h3 className="font-semibold">¿Hay una cancha aquí que no sale en el mapa?</h3>
      <div className="flex flex-wrap gap-2">
        <a className={enlace} href={enGoogleMaps(punto)} target="_blank" rel="noreferrer">Verlo en Google Maps<ExternalLink size={14} aria-hidden /></a>
        <a className={enlace} href={enGoogleEarth(punto)} target="_blank" rel="noreferrer">Verlo en Google Earth<ExternalLink size={14} aria-hidden /></a>
        <a className={enlace} href={enEditorOsm(punto)} target="_blank" rel="noreferrer">Dibujarla en OpenStreetMap<ExternalLink size={14} aria-hidden /></a>
      </div>
      <p className="text-xs text-tenue">Google sirve para mirar, y Google Earth guarda además imágenes de otros años; pero sus condiciones no permiten copiar de ahí. El editor de OpenStreetMap trae su propia imagen satelital, con permiso para dibujar encima; pide una cuenta gratuita.</p>
    </div>
  );
}

export function FichaCandidato({ c, cerrar }: { c: Candidato; cerrar: () => void }) {
  return (
    <section className="space-y-3 border-b border-linea bg-cancha-claro p-4" aria-label="Lugar por verificar">
      <Encabezado titulo={c.nombre} cerrar={cerrar} />
      <p className="text-sm"><strong>Por verificar.</strong> Otra fuente dice que aquí hay una instalación deportiva, pero en nuestro mapa no hay ningún espacio dibujado a menos de 150 metros. No cuenta en las cifras.</p>
      <p className="text-sm">{c.sin_espacio_cerca >= 10 ? <>A 2 km a la redonda viven {aprox(c.sin_espacio_cerca)} personas que hoy aparecen sin espacio cerca. Si existe y está abierta, la cifra cambia.</> : "La gente que vive cerca ya tiene otro espacio en el mapa."}</p>
      <Verificar punto={c} />
    </section>
  );
}

/** Lo más barato antes de construir: confirmar lo que quizá ya existe. */
export function PorVerificar({ candidatos, deporte, alElegir, alBajar }: { candidatos: Candidato[]; deporte: Deporte; alElegir: (c: Candidato) => void; alBajar: () => void }) {
  const utiles = candidatos.filter((c) => c.sin_espacio_cerca >= 10).slice(0, 8);
  if (!utiles.length) return null;
  return (
    <section className="space-y-3 border-b border-linea p-4 text-sm">
      <h2 className="font-titulo text-xl font-semibold">Primero, verificar</h2>
      <p>{candidatos.length === 1 ? "Hay un lugar" : `Hay ${entero(candidatos.length)} lugares`} que otra fuente conoce y nadie ha dibujado en el mapa. Confirmarlos cuesta menos que construir. {deporte !== "todos" && `Pueden ser de cualquier deporte, no solo de ${DEPORTES_MODELO[deporte].nombre.toLowerCase()}. `}Estos son los que tienen más gente sin espacio a su alrededor:</p>
      <ul>{utiles.map((c) => (
        <li key={`${c.lat},${c.lng}`}><button onClick={() => alElegir(c)} className="flex min-h-11 w-full items-center gap-3 rounded px-1 text-left hover:bg-cancha-claro">
          <span className="flex-1">{c.nombre}<span className="block text-xs text-tenue">{c.departamento}</span></span>
          <span className="text-right font-semibold tabular-nums">{aprox(c.sin_espacio_cerca)}<span className="block text-xs font-normal text-tenue">sin espacio cerca</span></span></button></li>))}
      </ul>
      <button className={boton} onClick={alBajar}>Descargar los {entero(candidatos.length)} en CSV</button>
    </section>
  );
}
