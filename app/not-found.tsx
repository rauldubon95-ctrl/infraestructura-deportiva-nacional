import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NoEncontrada() {
  return (
    <main className="mx-auto max-w-xl space-y-4 px-4 py-16">
      <h1 className="font-titulo text-4xl font-bold">Esta página no existe</h1>
      <p>Puede que el enlace esté incompleto o que la dirección haya cambiado.</p>
      <p><Link href="/" className="font-medium text-cancha underline underline-offset-2">Ir al mapa</Link></p>
    </main>
  );
}
