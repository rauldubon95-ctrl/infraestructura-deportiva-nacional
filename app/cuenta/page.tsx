import type { Metadata } from "next";
import Cuenta from "@/components/Cuenta";
import { MUNICIPIOS } from "@/lib/municipios";

export const metadata: Metadata = { title: "Mi cuenta", description: "Siga sus aportes con una cuenta sin nombre, correo ni teléfono." };

export default function PaginaCuenta() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-8 sm:py-12">
      <div className="space-y-3">
        <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Siga sus aportes</h1>
        <p className="text-lg">Con una cuenta sabe si lo que contó se aceptó, y puede decir qué deporte le hace falta. No pide nombre, correo ni teléfono.</p>
      </div>
      <Cuenta municipios={MUNICIPIOS} />
    </main>
  );
}
