/** Presión en los niveles municipal y nacional, por calle y en carro (analisis/presion_sedes.py) */
export type NivelSede = "municipal" | "nacional";
/** Lo que mira la vista «Presión»: todos los espacios, a pie, o las sedes de un nivel, en carro */
export type NivelPresion = "espacios" | NivelSede;

/** `toca`: sedes que le corresponden al repartir cada una entre la gente a su alcance. `personas_por_sede` es nulo si nadie tiene una a su alcance. */
type MedidaKm = { sin_sede: number; pct_sin_sede: number; toca: number; personas_por_sede: number | null };
export type MedidaSede = { habitantes: number; km: Record<string, MedidaKm> };
/** En cuántas de las formas de medir hay más, o menos, gente por sede que en el país. `lado` es 1 o -1 solo si pasa en todas.
 *  `veces`: la menor y la mayor de esas comparaciones; nulo si alguna deja al territorio sin sede. */
export type FirmeSede = MedidaSede & { mas: number; menos: number; lado: 1 | 0 | -1; veces: [number | null, number | null] };
/** `dependen`: una cifra por cada radio. `jugadores` nulo: la sede no está dibujada y no se sabe cuántos caben. */
export type SedePresion = { id: string; nombre: string; departamento: string; nivel: 2 | 3; indes: boolean; lat: number; lng: number; jugadores: number | null; dependen: number[] };
export type PresionNivel = {
  radios_km: number[]; formas: number; sedes: number; sin_tamano: number; sedes_contrario: number;
  total: MedidaSede; departamentos: Record<string, FirmeSede>; municipios: Record<string, FirmeSede & { nombre: string; departamento: string }>; lista: SedePresion[];
};
export type PresionSedes = Record<NivelSede, PresionNivel>;

export const NIVELES_SEDE: Record<NivelSede, { una: string; ninguna: string; cual: string }> = {
  municipal: { una: "sede municipal o mayor", ninguna: "ninguna sede municipal o mayor", cual: "Municipal es lo que se llama estadio, polideportivo, complejo o cancha municipal, más las sedes de nivel mayor." },
  nacional: { una: "sede nacional o departamental", ninguna: "ninguna sede nacional o departamental", cual: "Nacional o departamental son las sedes de competencia nacional, de un programa nacional de obras o del INDES." },
};
