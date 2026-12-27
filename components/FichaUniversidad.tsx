import { X } from "lucide-react";
import Link from "next/link";
import { CLASES, DEPORTES, TIPOS_SUPERIOR, type Universidad, distancia, entero, situacion } from "@/lib/datos";
import { aportarCerca } from "@/lib/enlaces";

const ENLACE = "font-medium text-cancha underline underline-offset-2";

/** Lo que se sabe de una sede: qué hay adentro, qué falta verificar y qué tiene cerca. La usan el mapa y la lista. */
export function DetalleUniversidad({ u }: { u: Universidad }) {
  const s = situacion(u);
  return (
    <div className="space-y-2 text-sm">
      {s === "con" && (
        <ul className="space-y-1">
          {u.instalaciones!.map((i) => (
            <li key={i.id}><strong className="font-semibold">{i.nombre ?? (i.estadio ? "Estadio" : CLASES[i.clase])}</strong>: {i.deportes.map((d) => DEPORTES[d].toLowerCase()).join(", ") || "deporte sin registrar"}{i.area_m2 ? `, ${entero(i.area_m2)} m²` : ""}{i.cerrada && <span className="text-tenue"> · marcada como privada</span>}</li>
          ))}
        </ul>
      )}
      {s === "ninguna" && <p>No hay instalaciones dibujadas dentro del campus. Eso no prueba que no tenga.</p>}
      {s === "sin_contorno" && <p>El mapa no trae el contorno del campus, así que no se sabe qué tiene adentro.</p>}
      {s === "sin_ubicar" && <p>{u.como}.</p>}
      {u.junto > 0 && <p>{u.junto === 1 ? "Hay un espacio deportivo" : `Hay ${u.junto} espacios deportivos`} a 30 metros o menos del campus. No sabemos si {u.junto === 1 ? "es" : "son"} de la institución.</p>}
      {u.por_verificar.length > 0 && (
        <div className="rounded bg-aviso-fondo px-3 py-2 text-aviso">
          <p className="font-semibold">Por verificar, no se cuenta:</p>
          <ul className="list-disc space-y-1 pl-5">{u.por_verificar.map((v) => <li key={v.que}>{v.que}. {v.fuente.replace(/\.$/, "")}.{v.enlace && <> <a className="underline underline-offset-2" href={v.enlace} target="_blank" rel="noreferrer">Ver la nota</a></>}</li>)}</ul>
        </div>
      )}
      {u.pie?.todos != null && <p className="text-tenue">Fuera del campus, el espacio deportivo más cercano queda a {distancia(u.pie.todos)} a pie{u.pie.futbol != null && u.pie.baloncesto != null && `; de fútbol, a ${distancia(u.pie.futbol)}; de baloncesto, a ${distancia(u.pie.baloncesto)}`}.</p>}
      {u.ubicacion === "probable" && <p className="text-tenue"><strong className="font-semibold">Ubicación probable.</strong> {u.como}.</p>}
    </div>
  );
}

export const subtitulo = (u: Universidad) => `${TIPOS_SUPERIOR[u.tipo]}${u.publica ? " pública" : ""} · ${u.departamento}${u.matricula_2018 ? ` · ${entero(u.matricula_2018)} estudiantes en 2018` : ""}`;

export default function FichaUniversidad({ u, cerrar, children }: { u: Universidad; cerrar: () => void; children?: React.ReactNode }) {
  return (
    <section className="space-y-3 border-b border-linea bg-cancha-claro p-4" aria-label="Universidad seleccionada">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="font-titulo text-2xl font-semibold leading-tight">{u.institucion}</h2><p className="text-sm text-tenue">{subtitulo(u)}</p></div>
        <button onClick={cerrar} aria-label="Cerrar ficha" className="grid size-10 shrink-0 place-items-center rounded hover:bg-white"><X size={18} /></button>
      </div>
      <DetalleUniversidad u={u} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">{children}
        {u.lat != null && <Link className={ENLACE} href={aportarCerca({ lat: u.lat, lng: u.lng! })}>Registrar lo que falta aquí</Link>}
        <Link className={ENLACE} href="/universidades">Ver todas las sedes</Link>
      </div>
    </section>
  );
}
