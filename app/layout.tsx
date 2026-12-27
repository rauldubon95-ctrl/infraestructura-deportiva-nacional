import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import Link from "next/link";
import Menu, { Pie } from "@/components/Menu";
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

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${texto.variable} ${titulo.variable}`}>
      <body className="font-sans antialiased">
        <header className="relative flex h-14 items-center justify-between gap-x-3 bg-cancha px-4 text-white">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="font-titulo text-2xl font-bold">ONID</span>
            <span className="hidden text-sm leading-tight text-white/85 sm:inline lg:hidden xl:inline">Infraestructura deportiva de El Salvador</span>
          </Link>
          <Menu />
        </header>
        {children}
        <Pie />
      </body>
    </html>
  );
}
