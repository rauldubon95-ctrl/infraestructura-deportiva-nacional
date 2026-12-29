import { useEffect, useState } from "react";
import { irA } from "@/lib/ir";

/** Lista de registros por estado, con decidir y borrar. La usan la revisión de aportes y la de solicitudes. */
export function useBandeja<T extends { id: string }, V extends string>(ruta: string, inicial: V) {
  const [vista, setVista] = useState<V>(inicial);
  const [r, setR] = useState<{ vista: V; conectada: boolean; filas: T[] } | null>(null);
  const [error, setError] = useState("");
  const [vuelta, setVuelta] = useState(0);

  useEffect(() => {
    let vigente = true;
    fetch(`${ruta}?estado=${vista}`).then(async (x) => {
      if (x.status === 401) return irA("/acceso");
      const o = await x.json();
      if (!vigente) return;
      if (x.ok) { setR({ vista, ...o }); setError(""); } else setError(o.error);
    }).catch(() => vigente && setError("No hay conexión."));
    return () => { vigente = false; };
  }, [ruta, vista, vuelta]);

  const quitar = (id: string) => setR((v) => v && { ...v, filas: v.filas.filter((f) => f.id !== id) });
  const enviar = async (method: "PATCH" | "DELETE", id: string, estado?: V) => {
    const x = await fetch(ruta, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, estado }) }).catch(() => null);
    if (x?.ok) { quitar(id); setError(""); }
    else setError(((await x?.json().catch(() => null)) as { error?: string } | null)?.error ?? "No se pudo guardar la decisión.");
  };

  return { vista, setVista, datos: r?.vista === vista ? r : null, error, quitar, recargar: () => setVuelta((n) => n + 1), decidir: (id: string, estado: V) => enviar("PATCH", id, estado), borrar: (id: string) => enviar("DELETE", id) };
}
