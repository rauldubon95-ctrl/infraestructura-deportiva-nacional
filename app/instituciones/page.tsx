import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Instituciones from "@/components/Instituciones";
import { haySesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Cuentas de instituciones", robots: { index: false } };

export default async function PaginaInstituciones() {
  if (!(await haySesion())) redirect("/acceso");
  return <Instituciones />;
}
