import type { MetadataRoute } from "next";
import { SITIO } from "@/lib/sitio";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/departamentos", "/resultados", "/metodo", "/aportar", "/solicitar"].map((ruta) => ({ url: SITIO + ruta }));
}
