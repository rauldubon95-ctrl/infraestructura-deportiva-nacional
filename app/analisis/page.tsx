import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Analisis from "@/components/Analisis";
import { claveGuardada } from "@/lib/institucion";
import { mirada } from "@/lib/mirada";

export const metadata: Metadata = { title: "Presión y oportunidad", robots: { index: false } };

export default async function PaginaAnalisis() {
  const m = await mirada().catch(() => null);
  // Una cuenta vencida o suspendida, o una base que no responde, se explican en la página de la institución
  if (!m) redirect((await claveGuardada()) ? "/institucion" : "/acceso");
  return <Analisis cuenta={m.cuenta && { nombre: m.cuenta.nombre, vence: m.cuenta.vence, departamento: m.departamento }} />;
}
