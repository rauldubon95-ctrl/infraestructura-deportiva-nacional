/** Opciones de la solicitud. Deben coincidir con supabase/migrations/0006_solicitudes_acceso.sql */
export const TIPOS_INSTITUCION = {
  municipalidad: "Municipalidad", gobierno_central: "Gobierno central", federacion: "Federación o asociación deportiva", cooperacion: "Cooperación internacional",
  ong: "ONG o fundación", academia: "Universidad o centro de investigación", empresa: "Empresa", otra: "Otra",
};
export const TERRITORIOS = ["Todo el país", "Ahuachapán", "Cabañas", "Chalatenango", "Cuscatlán", "La Libertad", "La Paz", "La Unión", "Morazán", "San Miguel",
  "San Salvador", "San Vicente", "Santa Ana", "Sonsonate", "Usulután"];

export type Solicitud = {
  id: string; created_at: string; institucion: string; tipo: keyof typeof TIPOS_INSTITUCION; contacto_nombre: string; contacto_correo: string;
  territorio: string; uso: string; estado: "recibida" | "aprobada" | "rechazada";
};
