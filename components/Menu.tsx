"use client";

import { Menu as Icono, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LISTA_PAGINAS } from "@/lib/paginas";

const suave = "rounded px-2.5 py-2.5 hover:bg-white/15 aria-[current]:bg-white/20";

/** Arriba: todo a la vista en pantallas anchas; en el teléfono, aportar y un botón que abre el resto */
export default function Menu() {
  const ruta = usePathname();
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === ruta; // al cambiar de página se cierra solo
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e: KeyboardEvent) => { if (e.key === "Escape") { setAbiertoEn(null); boton.current?.focus(); } };
    document.addEventListener("keydown", cerrar);
    return () => document.removeEventListener("keydown", cerrar);
  }, [abierto]);
  const enlaces = LISTA_PAGINAS.filter((p) => p.arriba);
  const enTelefono = LISTA_PAGINAS.filter((p) => p.ruta !== "/aportar"); // ese ya está a la vista
  return (
    <nav aria-label="Principal" className="flex items-center gap-1 font-medium">
      <ul className="hidden items-center lg:flex">
        {enlaces.map((p) => <li key={p.ruta}><Link href={p.ruta} prefetch={p.ruta === "/analisis" ? false : undefined} aria-current={ruta === p.ruta ? "page" : undefined} className={`block ${suave}`}>{p.nombre}</Link></li>)}
      </ul>
      <Link href="/aportar" aria-current={ruta === "/aportar" ? "page" : undefined} className="rounded bg-white px-3 py-2 text-cancha hover:bg-cancha-claro">Aportar</Link>
      <button ref={boton} aria-expanded={abierto} aria-controls="menu" onClick={() => setAbiertoEn(abierto ? null : ruta)} className="inline-flex min-h-10 items-center gap-1.5 rounded px-2.5 hover:bg-white/15 lg:hidden">
        {abierto ? <X size={18} aria-hidden /> : <Icono size={18} aria-hidden />}Menú
      </button>
      {abierto && (
        <ul id="menu" className="absolute inset-x-0 top-14 z-[1100] divide-y divide-linea border-b border-linea bg-white text-tinta shadow-lg lg:hidden">
          {enTelefono.map((p) => <li key={p.ruta}><Link href={p.ruta} aria-current={ruta === p.ruta ? "page" : undefined} onClick={() => setAbiertoEn(null)} prefetch={p.ruta === "/analisis" ? false : undefined} className="block px-4 py-3 hover:bg-cancha-claro aria-[current]:font-semibold aria-[current]:text-cancha">{p.nombre}<span className="block text-sm font-normal text-tenue">{p.que}</span></Link></li>)}
        </ul>
      )}
    </nav>
  );
}

/** El mapa y la vista institucional ocupan toda la pantalla: ahí no hay pie */
export function Pie() {
  const ruta = usePathname();
  if (ruta === "/" || ruta === "/analisis") return null;
  return (
    <footer className="mt-8 border-t border-linea bg-white">
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-8 text-sm">
        <ul className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
          {LISTA_PAGINAS.map((p) => <li key={p.ruta}><Link className="text-cancha underline underline-offset-2" href={p.ruta} prefetch={false}>{p.nombre}</Link></li>)}
        </ul>
        <p className="max-w-3xl text-tenue">
          ONID no es un sitio oficial del Gobierno ni del INDES. Los espacios vienen de <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright">colaboradores de OpenStreetMap</a> y Overture Maps, con licencia ODbL.
          Son datos incompletos: un vacío en el mapa no prueba que falte una cancha.
        </p>
      </div>
    </footer>
  );
}
