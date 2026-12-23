import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Entrada from "@/components/Entrada";
import { haySesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Instituciones" };

export default async function Acceso() {
  if (await haySesion()) redirect("/analisis");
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
        <p className="text-tenue">Las solicitudes de suscripción todavía no están abiertas. Por ahora entra solo el equipo.</p>
      </section>
      <Entrada />
    </main>
  );
}
