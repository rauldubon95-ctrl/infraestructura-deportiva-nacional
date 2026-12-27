import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type SedeUniversitaria, type Universidad, situacion } from "./datos";

type Cuenta = { sedes: number; estudiantes: number };
type Capa = {
  fuente: string; enlace: string; features: SedeUniversitaria[];
  resumen: {
    instituciones: number; sedes: number; sedes_en_la_lista: number; estudiantes_2018: number; instalaciones: number; cerradas: number; area_m2: number; por_verificar: number; por_deporte: Record<string, number>;
    por_situacion: Record<"con_instalaciones" | "ninguna_dibujada" | "sin_contorno" | "sin_ubicar", Cuenta>; viven_cerca: Record<"1" | "2" | "3", number>;
    escenario: Record<"1" | "2" | "3", { sin_espacio_hoy: number; si_las_universitarias_cierran: number; si_abren_las_privadas: number }>;
  };
};

/** Se lee una vez, al construir la página */
const capa = JSON.parse(readFileSync(join(process.cwd(), "public/datos/sv/universidades.geojson"), "utf-8")) as Capa;
export const { resumen, enlace } = capa;
export const sedes: Universidad[] = capa.features.map((f) => f.properties);

const vacias = sedes.filter((u) => situacion(u) === "ninguna");
export const conAlternativa = { de: vacias.length, a1km: vacias.filter((u) => u.pie?.todos != null && u.pie.todos <= 1000).length };

export const porDepartamento = [...new Set(sedes.map((u) => u.departamento))].map((nombre) => {
  const suyas = sedes.filter((u) => u.departamento === nombre);
  return { nombre, sedes: suyas.length, con: suyas.filter((u) => situacion(u) === "con").length, sin_saber: suyas.filter((u) => ["sin_contorno", "sin_ubicar"].includes(situacion(u))).length, estudiantes: suyas.reduce((n, u) => n + (u.matricula_2018 ?? 0), 0) };
}).sort((a, b) => b.estudiantes - a.estudiantes);
