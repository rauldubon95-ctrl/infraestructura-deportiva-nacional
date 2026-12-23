import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Solicitudes from "@/components/Solicitudes";
import { haySesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Solicitudes de acceso", robots: { index: false } };

export default async function PaginaSolicitudes() {
  if (!(await haySesion())) redirect("/acceso");
  return <Solicitudes />;
}
