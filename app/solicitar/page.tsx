import type { Metadata } from "next";
import Solicitud from "@/components/Solicitud";

export const metadata: Metadata = { title: "Solicitar acceso", description: "Solicitud de acceso al análisis territorial para instituciones." };

export default function Solicitar() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-8 sm:py-12">
      <div className="space-y-3">
        <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Solicite acceso para su institución</h1>
        <p className="text-lg">El equipo revisa cada solicitud y le responde por correo.</p>
      </div>
      <Solicitud />
    </main>
  );
}
