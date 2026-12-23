"use client";

import { ACCESO, type Aporte, BARRERAS, DEPORTES_APORTE, ESTADOS, HORARIOS, INFRAESTRUCTURA, MUJERES } from "@/lib/aportes";
import { entero } from "@/lib/datos";
import Bandeja, { Tarjeta, botonBandeja, botonPrincipal } from "./Bandeja";
import { useBandeja } from "./useBandeja";

const VISTAS = { recibido: "Por revisar", aceptado: "Aceptados", rechazado: "Rechazados", duplicado: "Duplicados" };

export default function Revision() {
  const b = useBandeja<Aporte, keyof typeof VISTAS>("/api/aportes", "recibido");
  return (
    <Bandeja titulo="Aportes de la gente" nota="Solo los aceptados aparecen en el análisis. Aceptar no significa que el dato esté medido: sigue siendo lo que contó una persona."
      vistas={VISTAS} vista={b.vista} alCambiar={b.setVista} error={b.error} datos={b.datos} vacio={b.vista === "recibido" ? "No hay aportes por revisar." : "Nada en esta lista."}>
      {b.datos?.filas.map((a) => (
        <Tarjeta key={a.id} titulo={a.nombre_lugar ?? INFRAESTRUCTURA[a.infraestructura]} cuando={a.created_at} datos={[
          ["Qué es", `${INFRAESTRUCTURA[a.infraestructura]} · ${a.deportes.map((x) => DEPORTES_APORTE[x]).join(", ")}`],
          ["Gente", a.personas_dia === 0 ? "Nadie la usa" : `${entero(a.personas_dia)} al día, ${a.dias_semana} días a la semana`],
          ["Mujeres", a.mujeres && MUJERES[a.mujeres]], ["Horario", a.horarios?.map((x) => HORARIOS[x]).join(", ")],
          ["Estado", a.estado_percibido && ESTADOS[a.estado_percibido]], ["Entrada", a.acceso && ACCESO[a.acceso]],
          ["Obstáculos", a.barreras?.map((x) => BARRERAS[x]).join(", ")], ["Comentario", a.comentario],
          ["Ubicación", { gps: `Teléfono, ±${a.precision_gps_m ?? "?"} m`, mapa: "Marcada en el mapa", espacio: "Espacio que ya estaba en el mapa" }[a.punto_origen]],
        ]}>
          {b.vista === "recibido" ? <>
            <button className={botonPrincipal} onClick={() => b.decidir(a.id, "aceptado")}>Aceptar</button>
            <button className={botonBandeja} onClick={() => b.decidir(a.id, "duplicado")}>Es duplicado</button>
            <button className={botonBandeja} onClick={() => b.decidir(a.id, "rechazado")}>Rechazar</button>
          </> : <button className={botonBandeja} onClick={() => b.decidir(a.id, "recibido")}>Volver a revisar</button>}
          <a className={`${botonBandeja} inline-flex items-center`} target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${a.lat}&mlon=${a.lng}#map=18/${a.lat}/${a.lng}`}>Ver el punto</a>
        </Tarjeta>
      ))}
    </Bandeja>
  );
}
