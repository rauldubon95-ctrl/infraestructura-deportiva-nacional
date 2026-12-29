import type { MetadataRoute } from "next";
import { SITIO } from "@/lib/sitio";

/** Las vistas con sesión ya están cerradas por el servidor; esto solo evita que aparezcan en buscadores. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/acceso", "/cuenta", "/analisis", "/revision", "/solicitudes", "/institucion"] }, sitemap: `${SITIO}/sitemap.xml` };
}
