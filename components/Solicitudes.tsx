"use client";

import { useEffect, useState } from "react";
import { COBERTURA, type Entrega, type Institucion, type Solicitud, TIPOS_INSTITUCION } from "@/lib/solicitudes";
import { DatosAcceso, EnlaceListo, PorCorreo, sin } from "./Acceso";
import Bandeja, { Tarjeta, botonBandeja, botonPrincipal } from "./Bandeja";
import { Aviso } from "./Campos";
import { pedirA } from "./Clave";
import { useBandeja } from "./useBandeja";

const VISTAS = { recibida: "Por revisar", aprobada: "Aprobadas", rechazada: "Rechazadas" };
const RUTA = "/api/instituciones";
const codigoDe = (nombre: string) => Object.keys(COBERTURA).find((c) => COBERTURA[c] === nombre);

export default function Solicitudes() {
  const b = useBandeja<Solicitud, keyof typeof VISTAS>("/api/solicitudes", "recibida");
  const [porBorrar, setPorBorrar] = useState("");
  const [porAprobar, setPorAprobar] = useState("");
  const [entregas, setEntregas] = useState<Record<string, Entrega>>({}); // enlaces a la vista: puede haber varios sin entregar
  const [error, setError] = useState("");
  // null = la base todavía no tiene cuentas de instituciones: aprobar solo cambia el estado
  const [cuentas, setCuentas] = useState<{ correo: boolean; con: Set<string | null> } | null>(null);
  useEffect(() => {
    pedirA<{ correo: boolean; filas: Institucion[] }>(RUTA, "GET").then((r) => setCuentas(r.filas ? { correo: r.correo === true, con: new Set(r.filas.map((f) => f.solicitud)) } : null));
  }, []);

  const aprobar = async (s: Solicitud, d: object) => {
    const r = await pedirA<{ entrega: Entrega }>(RUTA, "POST", { solicitud: s.id, ...d });
    setError(r.error ?? "");
    if (!r.entrega) return;
    setCuentas((c) => c && { ...c, con: new Set(c.con).add(s.id) });
    const entrega = r.entrega;
    setEntregas((e) => ({ ...e, [s.id]: entrega })); setPorAprobar("");
  };
  const cerrar = (id: string) => { setEntregas((e) => sin(e, id)); if (b.vista === "recibida") b.quitar(id); };
  const conCuenta = (id: string) => cuentas?.con.has(id) ?? false;

  return (
    <Bandeja titulo="Solicitudes de acceso" nota={`${cuentas ? "Al aprobar se crea la cuenta y un enlace que usted entrega." : "Aprobar solo cambia el estado: no crea una cuenta ni avisa a la persona. Escríbale usted."} Estos datos son personales; bórrelos si se lo piden.`}
      vistas={VISTAS} vista={b.vista} alCambiar={b.setVista} error={b.error} datos={b.datos} vacio={b.vista === "recibida" ? "No hay solicitudes por revisar." : "Nada en esta lista."}>
      {b.datos?.filas.map((s) => (
        <Tarjeta key={s.id} titulo={s.institucion} cuando={s.created_at} datos={[
          ["Tipo", TIPOS_INSTITUCION[s.tipo]], ["Territorio", s.territorio], ["Contacto", s.contacto_nombre],
          ["Correo", <a key="c" className="font-medium text-cancha underline underline-offset-2" href={`mailto:${encodeURIComponent(s.contacto_correo)}`}>{s.contacto_correo}</a>],
          ["Para qué", s.uso], ["Cuenta", b.vista === "aprobada" && cuentas && (conCuenta(s.id) ? "Creada. Se maneja en Cuentas" : "Sin crear")],
        ]}>
          {entregas[s.id] ? <EnlaceListo entrega={entregas[s.id]} cerrar={() => cerrar(s.id)} />
            : porAprobar === s.id ? (
              <DatosAcceso territorio={codigoDe(s.territorio)} si="Aprobar y crear enlace" alGuardar={(d) => aprobar(s, d)} alCancelar={() => { setPorAprobar(""); setError(""); }}>
                {cuentas?.correo && <PorCorreo correo={s.contacto_correo} />}
                <Aviso>{error}</Aviso>
              </DatosAcceso>
            ) : porBorrar === s.id ? <>
              {conCuenta(s.id) && <p className="w-full text-sm">Se borran el nombre y el correo de la persona. La cuenta de la institución sigue abierta; si quiere cerrarla, hágalo en Cuentas.</p>}
              <button className={`${botonBandeja} !border-aviso !text-aviso`} onClick={() => b.borrar(s.id)}>Sí, borrar para siempre</button>
              <button className={botonBandeja} onClick={() => setPorBorrar("")}>No borrar</button>
            </> : <>
              {b.vista === "recibida" && <button className={botonPrincipal} onClick={() => (cuentas ? setPorAprobar(s.id) : b.decidir(s.id, "aprobada"))}>Aprobar</button>}
              {b.vista === "recibida" && <button className={botonBandeja} onClick={() => b.decidir(s.id, "rechazada")}>Rechazar</button>}
              {b.vista === "aprobada" && cuentas && !conCuenta(s.id) && <button className={botonPrincipal} onClick={() => setPorAprobar(s.id)}>Crear su cuenta</button>}
              {b.vista !== "recibida" && !conCuenta(s.id) && <button className={botonBandeja} onClick={() => b.decidir(s.id, "recibida")}>Volver a revisar</button>}
              <button className={botonBandeja} onClick={() => setPorBorrar(s.id)}>Borrar</button>
            </>}
        </Tarjeta>
      ))}
    </Bandeja>
  );
}
