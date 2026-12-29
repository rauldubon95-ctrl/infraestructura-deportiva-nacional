import type { Metadata } from "next";
import CuentaInstitucion from "@/components/Institucion";

export const metadata: Metadata = { title: "Cuenta de su institución", robots: { index: false } };

export default function PaginaInstitucion() {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-8 sm:py-12">
      <h1 className="font-titulo text-4xl font-bold leading-tight sm:text-5xl">Cuenta de su institución</h1>
      <CuentaInstitucion />
    </main>
  );
}
