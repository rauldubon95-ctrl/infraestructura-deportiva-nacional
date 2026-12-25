import { X } from "lucide-react";

export const boton = "inline-flex min-h-10 items-center gap-2 rounded border border-linea bg-white px-3 text-sm font-medium hover:border-cancha hover:text-cancha";
export const campo = "mt-1 h-11 w-full rounded border border-linea bg-white px-2 font-normal";

export function Encabezado({ titulo, cerrar }: { titulo: string; cerrar: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <h2 className="font-titulo text-2xl font-semibold leading-tight">{titulo}</h2>
      <button onClick={cerrar} aria-label="Cerrar" className="grid size-10 shrink-0 place-items-center rounded hover:bg-white"><X size={18} /></button>
    </div>
  );
}

/** Opciones que se excluyen entre sí, a la vista */
export function Opciones<T extends string>({ nombre, valor, opciones, alCambiar }: { nombre: string; valor: T; opciones: readonly (readonly [T, string])[]; alCambiar: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={nombre} className="flex rounded border border-linea bg-white p-0.5 text-sm font-medium">
      {opciones.map(([k, texto]) => (
        <button key={k} role="radio" aria-checked={valor === k} onClick={() => alCambiar(k)} className={`min-h-9 flex-1 rounded-sm px-2 ${valor === k ? "bg-cancha text-white" : "hover:text-cancha"}`}>{texto}</button>
      ))}
    </div>
  );
}

export function Cifra({ valor, texto }: { valor: string; texto: string }) {
  return <div><dd className="font-titulo text-2xl font-semibold leading-tight tabular-nums">{valor}</dd><dt className="text-sm text-tenue">{texto}</dt></div>;
}
