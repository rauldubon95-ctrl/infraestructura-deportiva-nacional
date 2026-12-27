import type { MetadataRoute } from "next";
import { SITIO } from "@/lib/sitio";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/departamentos", "/resultados", "/universidades", "/deportes", "/proposito", "/metodo", "/aportar", "/solicitar"].map((ruta) => ({ url: SITIO + ruta }));
}
