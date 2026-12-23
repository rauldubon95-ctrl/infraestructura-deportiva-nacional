import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Revision from "@/components/Revision";
import { haySesion } from "@/lib/sesion";

export const metadata: Metadata = { title: "Aportes por revisar", robots: { index: false } };

export default async function PaginaRevision() {
  if (!(await haySesion())) redirect("/acceso");
  return <Revision />;
}
