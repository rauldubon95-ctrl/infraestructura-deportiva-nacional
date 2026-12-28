import type { MetadataRoute } from "next";
import { LISTA_PAGINAS } from "@/lib/paginas";
import { SITIO } from "@/lib/sitio";

export default function sitemap(): MetadataRoute.Sitemap {
  return LISTA_PAGINAS.filter((p) => !p.privada).map((p) => ({ url: SITIO + p.ruta }));
}
