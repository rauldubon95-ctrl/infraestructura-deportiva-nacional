import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import Link from "next/link";
import { SITIO } from "@/lib/sitio";
import "./globals.css";

const texto = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-texto" });
// «optional»: si la letra de los títulos llega tarde no se cambia, porque al cambiar se corre toda la página
const titulo = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--fuente-titulo", display: "optional" });

const DESCRIPCION = "Mapa y análisis territorial de la infraestructura deportiva de El Salvador.";
export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: { default: "ONID · Infraestructura deportiva", template: "%s · ONID" },
  description: DESCRIPCION,
  openGraph: { type: "website", locale: "es_SV", siteName: "ONID", description: DESCRIPCION },
  twitter: { card: "summary_large_image" },
};

const enlaces = [
  ["/", "Mapa"],
  ["/departamentos", "Cifras"],
  ["/resultados", "Resultados"],
  ["/metodo", "Método"],
  ["/aportar", "Aportar"],
  ["/analisis", "Instituciones"],
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${texto.variable} ${titulo.variable}`}>
      <body className="font-sans antialiased">
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 bg-cancha px-4 text-white">
          <Link href="/" className="flex items-baseline gap-2 pt-2 sm:pt-0">
            <span className="font-titulo text-2xl font-bold">ONID</span>
            <span className="text-sm text-white/85">Infraestructura deportiva de El Salvador</span>
          </Link>
          <nav aria-label="Principal" className="-mx-2 flex grow flex-wrap justify-between text-[0.8125rem] font-medium sm:mx-0 sm:grow-0 sm:gap-1 sm:text-base">
            {enlaces.map(([ruta, nombre]) => (
              <Link key={ruta} href={ruta} prefetch={ruta === "/analisis" ? false : undefined} className="rounded px-1 py-2.5 hover:bg-white/15 min-[380px]:px-1.5 sm:px-2.5">
                {nombre}
              </Link>
            ))}
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
