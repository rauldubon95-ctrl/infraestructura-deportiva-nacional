import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import Entrada from "@/components/Entrada";
import { institucionAbierta } from "@/lib/institucion";
import { haySesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Instituciones" };

export default async function Acceso() {
  if (await haySesion()) redirect("/analisis");
  const cuenta = await institucionAbierta().catch(() => null);
  if (cuenta) redirect(cuenta.estado === "activa" ? "/analisis" : "/institucion");
  return (
    <main className="mx-auto grid max-w-4xl gap-10 px-4 py-8 sm:py-12 md:grid-cols-[1.4fr_1fr]">
      <section className="space-y-4">
        <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Análisis para decidir dónde invertir en deporte</h1>
        <p className="text-lg">Para municipalidades, federaciones, cooperación y academia.</p>
        <ul className="list-disc space-y-2 pl-5">
          <li>Cuántas personas dependen de cada cancha y para cuántas alcanza.</li>
          <li>Qué población no tiene ningún espacio a una distancia caminable, por deporte.</li>
          <li>Qué cambiaría si se construye una cancha en un punto.</li>
          <li>Cuánta gente llega, según quienes practican ahí.</li>
        </ul>
        <Link href="/solicitar" className="inline-flex min-h-12 items-center rounded bg-cancha px-6 text-lg font-semibold text-white">Solicitar acceso</Link>
        <p className="text-tenue">Está en preparación: hoy trabaja con datos abiertos. Al solicitarlo, el equipo revisa su caso y le responde por correo.</p>
      </section>
      <section className="space-y-3">
        <h2 className="font-titulo text-2xl font-semibold">Ya tengo acceso</h2>
        <Entrada />
        <p className="text-sm text-tenue">Si recibió un enlace, ábralo primero: ahí le damos la clave de su institución.</p>
      </section>
    </main>
  );
}
