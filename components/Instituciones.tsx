"use client";

import { useState } from "react";
import { COBERTURA, type Entrega, type Institucion, dia, diaDe } from "@/lib/solicitudes";
import { DatosAcceso, EnlaceListo, sin } from "./Acceso";
import Bandeja, { Tarjeta } from "./Bandeja";
import { Aviso, Confirmar, boton } from "./Campos";
import { pedirA } from "./Clave";
import { useBandeja } from "./useBandeja";

const VISTAS = { activas: "Con acceso", pendientes: "Sin abrir", cerradas: "Cerradas" };
const GRUPO: Record<Institucion["estado"], keyof typeof VISTAS> = { activa: "activas", sin_abrir: "pendientes", enlace_vencido: "pendientes", suspendida: "cerradas", vencida: "cerradas" };
const RUTA = "/api/instituciones";
const estado = (i: Institucion) => ({
  activa: `Entra con su clave desde el ${i.abierta_en && diaDe(i.abierta_en)}`, sin_abrir: `Enlace sin abrir. Vence el ${i.invitacion_vence && diaDe(i.invitacion_vence)}`,
  enlace_vencido: "El enlace venció sin abrirse. Cree otro", suspendida: "Suspendida por el equipo", vencida: `Su acceso terminó el ${dia(i.vence)}`,
})[i.estado];

export default function Instituciones() {
  const b = useBandeja<Institucion, keyof typeof VISTAS>(RUTA, "activas");
  const [editando, setEditando] = useState("");
  const [entregas, setEntregas] = useState<Record<string, Entrega>>({}); // enlaces a la vista: puede haber varios sin entregar
  const [error, setError] = useState<{ id: string; texto: string } | null>(null);
  const filas = b.datos?.filas.filter((i) => GRUPO[i.estado] === b.vista || entregas[i.id]) ?? [];
  const correo = (b.datos as { correo?: boolean } | null)?.correo;

  const hacer = async (i: Institucion, metodo: string, cuerpo: object) => {
    const r = await pedirA<{ entrega: Entrega }>(RUTA, metodo, { id: i.id, ...cuerpo });
    setError(r.error ? { id: i.id, texto: r.error } : null);
    if (r.error) return;
    const entrega = r.entrega;
    if (entrega) return setEntregas((e) => ({ ...e, [i.id]: entrega }));
    setEditando(""); b.recargar();
  };
  const ajustar = (i: Institucion, d: { territorio?: string; vence?: string; suspendida?: boolean }) =>
    hacer(i, "PATCH", { territorio: d.territorio ?? i.territorio, vence: d.vence ?? i.vence, suspendida: d.suspendida ?? i.estado === "suspendida" });

  return (
    <Bandeja titulo="Cuentas de instituciones" nota="Cada cuenta nace al aprobar una solicitud. Suspenderla o dejarla vencer la cierra en el momento."
      vistas={VISTAS} vista={b.vista} alCambiar={(v) => { setEntregas({}); setEditando(""); b.setVista(v); }} error={b.error} datos={b.datos && { ...b.datos, filas }} vacio="Nada en esta lista.">
      {filas.map((i) => (
        <Tarjeta key={i.id} titulo={i.nombre} cuando={i.created_at} datos={[
          ["Estado", estado(i)], ["Territorio", COBERTURA[i.territorio] ?? i.territorio], ["Acceso hasta", dia(i.vence)],
          ["Contacto", i.contacto_nombre ?? "Sin dato: se borró su solicitud"],
          ["Correo", i.contacto_correo && <a key="c" className="font-medium text-cancha underline underline-offset-2" href={`mailto:${encodeURIComponent(i.contacto_correo)}`}>{i.contacto_correo}</a>],
        ]}>
          {error?.id === i.id && <div className="w-full"><Aviso>{error.texto}</Aviso></div>}
          {entregas[i.id] ? <EnlaceListo entrega={entregas[i.id]} cerrar={() => { setEntregas((e) => sin(e, i.id)); b.recargar(); }} />
            : editando === i.id ? <DatosAcceso territorio={i.territorio} vence={i.vence} si="Guardar" alGuardar={(d) => ajustar(i, d)} alCancelar={() => setEditando("")} />
            : <>
              {(i.estado === "activa" || GRUPO[i.estado] === "pendientes") && <>
                <Confirmar texto="Otro enlace" pregunta="El enlace o la clave que tenga ahora deja de servir. La institución entra de nuevo al abrir el que usted le entregue." si="Crear otro enlace" alConfirmar={() => hacer(i, "PATCH", { enlace: true })} />
                {correo && i.contacto_correo && <Confirmar texto="Otro enlace, por correo" pregunta={`Se envía a ${i.contacto_correo}. El enlace o la clave que tenga ahora deja de servir.`} si="Enviar otro enlace" alConfirmar={() => hacer(i, "PATCH", { enlace: true, enviar: true })} />}
              </>}
              <button className={boton} onClick={() => setEditando(i.id)}>Cambiar territorio o fecha</button>
              {i.estado === "suspendida" ? <button className={boton} onClick={() => ajustar(i, { suspendida: false })}>Reactivar</button>
                : i.estado !== "vencida" && <Confirmar texto="Suspender" pregunta="Queda afuera desde este momento. La puede reactivar cuando quiera y su clave volverá a servir." si="Suspender" alConfirmar={() => ajustar(i, { suspendida: true })} />}
              <Confirmar texto="Borrar" pregunta="Se borra la cuenta y su clave deja de servir. La solicitud sigue en Aprobadas y desde ahí se puede crear otra." si="Sí, borrarla" alConfirmar={() => hacer(i, "DELETE", {})} />
            </>}
        </Tarjeta>
      ))}
    </Bandeja>
  );
}
