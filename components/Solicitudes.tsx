"use client";

import { useState } from "react";
import { type Solicitud, TIPOS_INSTITUCION } from "@/lib/solicitudes";
import Bandeja, { Tarjeta, botonBandeja, botonPrincipal } from "./Bandeja";
import { useBandeja } from "./useBandeja";

const VISTAS = { recibida: "Por revisar", aprobada: "Aprobadas", rechazada: "Rechazadas" };

export default function Solicitudes() {
  const b = useBandeja<Solicitud, keyof typeof VISTAS>("/api/solicitudes", "recibida");
  const [porBorrar, setPorBorrar] = useState("");
  return (
    <Bandeja titulo="Solicitudes de acceso" nota="Aprobar solo cambia el estado: no crea una cuenta ni avisa a la persona. Escríbale usted. Estos datos son personales; bórrelos si se lo piden."
      vistas={VISTAS} vista={b.vista} alCambiar={b.setVista} error={b.error} datos={b.datos} vacio={b.vista === "recibida" ? "No hay solicitudes por revisar." : "Nada en esta lista."}>
      {b.datos?.filas.map((s) => (
        <Tarjeta key={s.id} titulo={s.institucion} cuando={s.created_at} datos={[
          ["Tipo", TIPOS_INSTITUCION[s.tipo]], ["Territorio", s.territorio], ["Contacto", s.contacto_nombre],
          ["Correo", <a key="c" className="font-medium text-cancha underline underline-offset-2" href={`mailto:${encodeURIComponent(s.contacto_correo)}`}>{s.contacto_correo}</a>],
          ["Para qué", s.uso],
        ]}>
          {b.vista === "recibida" ? <>
            <button className={botonPrincipal} onClick={() => b.decidir(s.id, "aprobada")}>Aprobar</button>
            <button className={botonBandeja} onClick={() => b.decidir(s.id, "rechazada")}>Rechazar</button>
          </> : <button className={botonBandeja} onClick={() => b.decidir(s.id, "recibida")}>Volver a revisar</button>}
          {porBorrar === s.id ? <>
            <button className={`${botonBandeja} !border-aviso !text-aviso`} onClick={() => b.borrar(s.id)}>Sí, borrar para siempre</button>
            <button className={botonBandeja} onClick={() => setPorBorrar("")}>No borrar</button>
          </> : <button className={botonBandeja} onClick={() => setPorBorrar(s.id)}>Borrar</button>}
        </Tarjeta>
      ))}
    </Bandeja>
  );
}
