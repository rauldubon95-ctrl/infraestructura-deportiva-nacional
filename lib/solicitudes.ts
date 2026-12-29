/** Opciones de la solicitud. Deben coincidir con supabase/migrations/0006_solicitudes_acceso.sql */
export const TIPOS_INSTITUCION = {
  municipalidad: "Municipalidad", gobierno_central: "Gobierno central", federacion: "Federación o asociación deportiva", cooperacion: "Cooperación internacional",
  ong: "ONG o fundación", academia: "Universidad o centro de investigación", empresa: "Empresa", otra: "Otra",
};
export const TERRITORIOS = ["Todo el país", "Ahuachapán", "Cabañas", "Chalatenango", "Cuscatlán", "La Libertad", "La Paz", "La Unión", "Morazán", "San Miguel",
  "San Salvador", "San Vicente", "Santa Ana", "Sonsonate", "Usulután"];

/** Igual que en analisis/territorio.py: el código es la ruta sin tildes ni espacios */
export const tramo = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
/** Código de territorio → nombre. Una cuenta cubre el país o un departamento: es lo que el servidor sabe limitar. */
export const COBERTURA: Record<string, string> = Object.fromEntries(TERRITORIOS.map((n, i) => [i ? `sv.${tramo(n)}` : "sv", n]));

export type Solicitud = {
  id: string; created_at: string; institucion: string; tipo: keyof typeof TIPOS_INSTITUCION; contacto_nombre: string; contacto_correo: string;
  territorio: string; uso: string; estado: "recibida" | "aprobada" | "rechazada";
};

/** Cuenta de institución: supabase/migrations/0009_instituciones.sql */
export type Acceso = { nombre: string; territorio: string; vence: string; estado: "activa" | "vencida" | "suspendida" };
export type Institucion = Omit<Acceso, "estado"> & {
  id: string; created_at: string; solicitud: string | null; estado: Acceso["estado"] | "sin_abrir" | "enlace_vencido"; invitacion_vence: string | null; abierta_en: string | null;
  contacto_nombre: string | null; contacto_correo: string | null;
};
export type Entrega = { nombre: string; enlace: string; vence: string; enviado?: boolean };

const largo = { dateStyle: "long" } as const;
/** Fecha sin hora («2027-01-05»): se lee en UTC para que no se corra un día */
export const dia = (f: string) => new Date(`${f}T00:00:00Z`).toLocaleDateString("es-SV", { ...largo, timeZone: "UTC" });
export const diaDe = (f: string) => new Date(f).toLocaleDateString("es-SV", { ...largo, timeZone: "America/El_Salvador" });

/** Lo que recibe la institución, por correo o copiado a mano. No lleva el nombre de quien lo envía. */
export const mensaje = ({ nombre, enlace, vence }: Entrega) =>
  `ONID: acceso para ${nombre}\n\nAbra este enlace para activar la cuenta de su institución:\n${enlace}\n\nSirve una sola vez y vence el ${diaDe(vence)}. Al abrirlo le damos una clave: guárdela, porque con ella entra desde cualquier aparato.\n`;
