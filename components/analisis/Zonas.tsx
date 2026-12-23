"use client";

import { Download } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import { type Lugar, entero, metros } from "@/lib/datos";
import { FUENTE, csv, descargar } from "@/lib/exportar";
import { DEPORTES_MODELO, type Deporte, aprox } from "@/lib/presion";
import type { Zona } from "@/lib/traslado";
import { boton } from "./comunes";

/** El poblado mapeado más cercano, para distinguir zonas del mismo municipio */
const junto = (z: Zona, lugares: Lugar[]) => lugares.reduce<[string, number]>((a, l) => { const d = metros(z.lat, z.lng, l[3], l[4]); return d < a[1] ? [l[0], d] : a; }, ["", Infinity])[0];

type Props = { zonas: Zona[]; lugares: Lugar[]; deporte: Deporte; radio: number; depto: string; sin: number; elegida: Zona | null; alElegir: (z: Zona) => void; verificar: ReactNode; pocoDibujados: string[] };

export default function PanelZonas({ zonas, lugares, deporte, radio, depto, sin, elegida, alElegir, verificar, pocoDibujados }: Props) {
  const m = DEPORTES_MODELO[deporte], suma = zonas.reduce((s, z) => s + z.gana, 0);
  const nombres = useMemo(() => zonas.map((z) => junto(z, lugares)), [zonas, lugares]);
  const bajar = () => descargar(`zonas-${deporte}-${radio}km${depto ? `-${depto}` : ""}.csv`, csv([
    ["orden", "municipio", "departamento", "poblado_cercano", "lat", "lng", "personas_que_ganarian_un_espacio", "espacios_privados_cerca", "lugares_por_verificar_cerca", "formas_de_calcular_que_coinciden_de_9", "poblacion_por_confirmar", "fuente"],
    ...zonas.map((z, i) => [i + 1, z.municipio, z.departamento, nombres[i], z.lat, z.lng, z.gana, z.privados_cerca, z.por_verificar_cerca, z.coinciden, z.gente_dudosa ? "sí" : "no", FUENTE]),
  ]), "text/csv;charset=utf-8");
  if (!zonas.length) return <p className="p-4">No quedan zonas con población sin {m.ninguno.replace(/^ning[uú]na? /, "")} a esta distancia.</p>;
  return (
    <>
      <section className="space-y-3 border-b border-linea p-4">
        <h1 className="font-titulo text-3xl font-bold leading-tight">{m.un[0].toUpperCase() + m.un.slice(1)} en cada una de estas {zonas.length} zonas le quedaría cerca a {aprox(suma)} personas más</h1>
        <p className="text-tenue">Son {((100 * suma) / sin).toFixed(0)} de cada 100 personas que hoy no tienen {m.ninguno} a {radio} km por calle{depto && ` en ${depto}`}. Cada zona suma solo a quienes las anteriores no alcanzan.</p>
      </section>
      <section className="space-y-3 border-b border-linea p-4">
        <ol>{zonas.map((z, i) => (
          <li key={`${z.lat},${z.lng}`}>
            <button aria-pressed={elegida === z} onClick={() => alElegir(z)} className={`flex min-h-12 w-full items-center gap-3 rounded px-1 py-1 text-left text-sm ${elegida === z ? "bg-cancha-claro" : "hover:bg-cancha-claro"}`}>
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-tinta font-titulo text-sm font-semibold text-white">{i + 1}</span>
              <span className="flex-1">{nombres[i]}<span className="block text-xs text-tenue">{z.municipio}</span><span className={`block text-xs ${z.coinciden >= 7 ? "font-semibold text-cancha" : "text-tenue"}`}>{z.coinciden >= 7 ? "Firme: " : z.coinciden >= 4 ? "Medianamente firme: " : "Depende del supuesto: "}sale en {z.coinciden} de 9 cálculos</span>{pocoDibujados.includes(z.departamento) && <span className="block text-xs text-[#a8431a]">Aquí el mapa está poco dibujado: verifique antes</span>}{z.gente_dudosa && <span className="block text-xs text-[#a8431a]">Confirme cuánta gente vive aquí: la estimación pone muchas personas por edificio</span>}{z.por_verificar_cerca > 0 && <span className="block text-xs text-tenue">{z.por_verificar_cerca === 1 ? "Hay un lugar por verificar cerca" : `Hay ${entero(z.por_verificar_cerca)} lugares por verificar cerca`}</span>}{z.privados_cerca > 0 && <span className="block text-xs text-tenue">{z.privados_cerca === 1 ? "Hay un espacio privado cerca" : `Hay ${entero(z.privados_cerca)} espacios privados cerca`}: abrirlo puede ser más rápido que construir</span>}</span>
              <span className="text-right font-semibold tabular-nums">{aprox(z.gana)}<span className="block text-xs font-normal text-tenue">personas</span></span>
            </button>
          </li>))}
        </ol>
        <p className="text-xs text-tenue">Los 9 cálculos cambian hasta dónde se camina (1, 2 o 3 km) y a quién se cuenta: toda la población, jóvenes de 15 a 24 años, o personas de hogares sin carro ni moto. Una zona que sale en casi todos no depende de ese supuesto.</p>
        <button className={boton} onClick={bajar}><Download size={16} aria-hidden />Descargar las zonas en CSV</button>
      </section>
      {verificar}
      <section className="space-y-2 p-4 text-sm text-tenue">
        <h2 className="font-titulo text-xl font-semibold text-tinta">Antes de decidir</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Es dónde ir a mirar primero, no dónde construir. No sabe si hay terreno, de quién es, cuánto cuesta ni si es seguro.</li>
          <li>Puede haber una cancha que nadie ha mapeado. Verifíquelo en campo o con los aportes.</li>
          <li>Solo cuenta quién quedaría cerca, no si la cancha alcanzaría para todos.</li>
        </ul>
      </section>
    </>
  );
}
