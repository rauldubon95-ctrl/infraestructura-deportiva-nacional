import { ExternalLink, X } from "lucide-react";
import { LISTA_INDES, type Ubicada } from "@/lib/datos";
import { enGoogleEarth, enGoogleMaps } from "@/lib/enlaces";

/** Una instalación de la lista oficial del INDES. `children`: los botones propios de cada vista. */
export default function FichaInstalacion({ i, cerrar, children }: { i: Ubicada; cerrar: () => void; children?: React.ReactNode }) {
  const enlace = "inline-flex items-center gap-1 underline underline-offset-2 hover:text-cancha";
  return (
    <section className="space-y-3 border-b border-linea bg-cancha-claro p-4 text-sm" aria-label="Instalación del INDES">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="font-titulo text-2xl font-semibold leading-tight">{i.nombre}</h2><p className="text-tenue">Instalación del INDES, según su lista de 2019</p></div>
        <button onClick={cerrar} aria-label="Cerrar ficha" className="grid size-10 shrink-0 place-items-center rounded hover:bg-white"><X size={18} /></button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt className="text-tenue">Dirección</dt><dd className="font-medium">{[i.direccion, i.distrito, i.distrito !== i.departamento && i.departamento].filter(Boolean).join(", ")}</dd>
        <dt className="text-tenue">Tenía</dt><dd className="font-medium">{i.tiene.join(", ")}</dd>
      </dl>
      {i.ubicacion === "probable" && <p className="rounded bg-aviso-fondo px-3 py-2 text-aviso"><strong>Ubicación probable.</strong> {i.como[0].toUpperCase() + i.como.slice(1)}.</p>}
      <p className="text-tenue">No sabemos si hoy está abierta ni en qué estado. <a className={enlace} href={LISTA_INDES} target="_blank" rel="noreferrer">Ver la lista<ExternalLink size={12} aria-hidden /></a></p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">{children}
        <a className={enlace} href={enGoogleMaps(i)} target="_blank" rel="noreferrer">Google Maps<ExternalLink size={12} aria-hidden /></a>
        <a className={enlace} href={enGoogleEarth(i)} target="_blank" rel="noreferrer">Google Earth<ExternalLink size={12} aria-hidden /></a>
      </div>
    </section>
  );
}
