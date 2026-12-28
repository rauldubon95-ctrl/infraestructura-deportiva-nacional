"use client";

import { ACCESO, type Aporte, BARRERAS, CONOCE, DENTRO_DE, DEPORTES_APORTE, ESTADOS, HORARIOS, INFRAESTRUCTURA, LUZ, MEDIDA_COMO, MUJERES, SUPERFICIES_APORTE } from "@/lib/aportes";
import { entero } from "@/lib/datos";
import Bandeja, { Tarjeta, botonBandeja, botonPrincipal } from "./Bandeja";
import { useBandeja } from "./useBandeja";

const VISTAS = { recibido: "Por revisar", aceptado: "Aceptados", rechazado: "Rechazados", duplicado: "Duplicados" };

export default function Revision() {
  const b = useBandeja<Aporte, keyof typeof VISTAS>("/api/aportes", "recibido");
  const deLaMisma = (c: string) => { const n = b.datos!.filas.filter((f) => f.colaborador === c).length; return n > 1 ? `Con cuenta. ${n} aportes de esta lista son de la misma` : "Con cuenta"; };
  return (
    <Bandeja titulo="Aportes de la gente" nota="Solo los aceptados aparecen en el análisis. Aceptar no significa que el dato esté medido: sigue siendo lo que contó una persona."
      vistas={VISTAS} vista={b.vista} alCambiar={b.setVista} error={b.error} datos={b.datos} vacio={b.vista === "recibido" ? "No hay aportes por revisar." : "Nada en esta lista."}>
      {b.datos?.filas.map((a) => (
        <Tarjeta key={a.id} titulo={a.nombre_lugar ?? INFRAESTRUCTURA[a.infraestructura]} cuando={a.created_at} datos={[
          ["Qué es", `${INFRAESTRUCTURA[a.infraestructura]} · ${a.deportes.map((x) => DEPORTES_APORTE[x]).join(", ")}`],
          ["Gente", a.personas_dia === 0 ? "Nadie la usa" : `${entero(a.personas_dia)} al día, ${a.dias_semana} días a la semana`],
          ["Cómo es", [a.cantidad && `${a.cantidad} ${a.cantidad === 1 ? "cancha" : "canchas"}`, a.superficie && `piso: ${SUPERFICIES_APORTE[a.superficie].toLowerCase()}`, a.techada != null && (a.techada ? "techada" : "sin techo"), a.luz && `luz: ${LUZ[a.luz].toLowerCase()}`].filter(Boolean).join(" · ")],
          ["Medida", a.largo_m && a.ancho_m && a.medida_como && `${a.largo_m} × ${a.ancho_m} m, ${entero(a.largo_m * a.ancho_m)} m² (${MEDIDA_COMO[a.medida_como].toLowerCase()})`],
          ["Está en", a.dentro_de && DENTRO_DE[a.dentro_de]], ["Quien lo cuenta", a.conoce && CONOCE[a.conoce]], ["Cuenta", a.colaborador && deLaMisma(a.colaborador)],
          ["Mujeres", a.mujeres && MUJERES[a.mujeres]], ["Horario", a.horarios?.map((x) => HORARIOS[x]).join(", ")],
          ["Estado", a.estado_percibido && ESTADOS[a.estado_percibido]], ["Entrada", a.acceso && ACCESO[a.acceso]],
          ["Obstáculos", a.barreras?.map((x) => BARRERAS[x]).join(", ")], ["Comentario", a.comentario],
          ["Ubicación", { gps: `Teléfono, ±${a.precision_gps_m ?? "?"} m`, mapa: "Marcada en el mapa", espacio: "Espacio que ya estaba en el mapa" }[a.punto_origen] + (a.gps_a_m != null ? `, a ${entero(a.gps_a_m)} m del teléfono (±${a.precision_gps_m ?? "?"} m)` : "")],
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
