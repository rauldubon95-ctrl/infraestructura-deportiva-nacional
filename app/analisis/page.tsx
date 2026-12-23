import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Analisis from "@/components/Analisis";
import { haySesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Presión y oportunidad", robots: { index: false } };

export default async function PaginaAnalisis() {
  if (!(await haySesion())) redirect("/acceso");
  return <Analisis />;
}
