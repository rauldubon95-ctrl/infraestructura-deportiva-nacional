import type { Metadata } from "next";
import Formulario from "@/components/Formulario";

export const metadata: Metadata = { title: "Aportar", description: "Cuente dónde practica deporte, qué hay y cuánta gente llega." };

export default function Aportar() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-8 sm:py-12">
      <div className="space-y-3">
        <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Cuente dónde practica</h1>
        <p className="text-lg">El mapa dice dónde hay canchas, pero no cuánta gente las usa. Con su respuesta se puede calcular si alcanzan para quienes viven cerca. Lo opcional se puede saltar.</p>
      </div>
      <Formulario />
    </main>
  );
}
