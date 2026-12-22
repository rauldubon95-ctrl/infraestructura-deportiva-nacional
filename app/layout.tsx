import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const texto = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--fuente-texto" });
const titulo = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--fuente-titulo" });

export const metadata: Metadata = {
  title: { default: "ONID · Infraestructura deportiva", template: "%s · ONID" },
  description: "Mapa y análisis territorial de la infraestructura deportiva de El Salvador.",
};

const enlaces = [
  ["/", "Mapa"],
  ["/departamentos", "Departamentos"],
  ["/metodo", "Método"],
];

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${texto.variable} ${titulo.variable}`}>
      <body className="font-sans antialiased">
        <header className="flex h-14 items-center justify-between gap-4 bg-cancha px-4 text-white">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="font-titulo text-2xl font-bold">ONID</span>
            <span className="hidden text-sm text-white/85 sm:inline">Infraestructura deportiva de El Salvador</span>
          </Link>
          <nav aria-label="Principal" className="flex gap-1 text-sm font-medium sm:text-base">
            {enlaces.map(([ruta, nombre]) => (
              <Link key={ruta} href={ruta} className="rounded px-2 py-2 hover:bg-white/15 sm:px-3">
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
