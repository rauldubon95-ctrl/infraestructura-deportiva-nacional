/** Opciones del formulario. Deben coincidir con las reglas de supabase/migrations/0005_aportes_publicos.sql y 0007_aportes_mas_exactos.sql; las listas de deportes y barreras, también con 0008_colaboradores.sql */
export const DEPORTES_APORTE = {
  futbol: "Fútbol", futsal: "Futsal o fútbol rápido", baloncesto: "Baloncesto", voleibol: "Voleibol", beisbol: "Béisbol", softbol: "Softbol",
  atletismo: "Atletismo o correr", natacion: "Natación", tenis: "Tenis o pádel", patinaje: "Patinaje", artes_marciales: "Artes marciales",
  ciclismo: "Ciclismo", calistenia: "Calistenia", otro: "Otro",
};
export const INFRAESTRUCTURA = {
  cancha: "Cancha", estadio: "Estadio", complejo: "Complejo o polideportivo", gimnasio: "Gimnasio techado", piscina: "Piscina", pista: "Pista",
  parque: "Parque", escuela: "Instalación de una escuela", calle: "Calle, playa o terreno sin instalación", otro: "Otra",
};
export const MUJERES = { ninguna: "Ninguna", pocas: "Pocas", mitad: "Cerca de la mitad", mayoria: "La mayoría" };
export const HORARIOS = { manana: "Mañana", tarde: "Tarde", noche: "Noche" };
export const ESTADOS = { 4: "Sin daños visibles", 3: "Con desgaste, pero se usa bien", 2: "Se usa con riesgo o limitaciones", 1: "No se puede usar" };
export const ACCESO = { libre: "Entra cualquiera, gratis", con_costo: "Hay que pagar", restringido: "Solo ciertas personas" };
export const BARRERAS = {
  lejos: "Queda lejos", costo: "Cuesta dinero", inseguridad: "Inseguridad", mal_estado: "Está en mal estado", sin_luz: "No hay luz de noche",
  saturada: "Siempre está llena", cerrada: "Pasa cerrada", sin_accesibilidad: "No es accesible con discapacidad",
};
export const CONOCE = { practica: "Practico ahí", visita: "He estado ahí", referencia: "Me lo contaron" };
export const DENTRO_DE = { comunidad: "La comunidad, abierta", parque: "Un parque o complejo", escuela: "Una escuela o colegio", universidad: "Una universidad o instituto", club: "Un club o residencial", otro: "Otro lugar" };
export const SUPERFICIES_APORTE = { grama: "Grama", grama_sintetica: "Grama sintética", tierra: "Tierra", cemento: "Cemento o asfalto", arena: "Arena", duela: "Duela o madera", otra: "Otra" };
export const LUZ = { funciona: "Sí, y funciona", no_funciona: "Hay, pero no funciona", no_hay: "No hay" };
export const MEDIDA_COMO = { pasos: "Contando pasos", cinta: "Con cinta", ojo: "A ojo" };

export type Aporte = {
  id: string; created_at: string; espacio_mapa: string | null; lat: number; lng: number; punto_origen: string; precision_gps_m: number | null;
  nombre_lugar: string | null; deportes: (keyof typeof DEPORTES_APORTE)[]; infraestructura: keyof typeof INFRAESTRUCTURA;
  personas_dia: number; dias_semana: number; mujeres: keyof typeof MUJERES | null; horarios: (keyof typeof HORARIOS)[] | null;
  estado_percibido: keyof typeof ESTADOS | null; acceso: keyof typeof ACCESO | null; barreras: (keyof typeof BARRERAS)[] | null;
  conoce?: keyof typeof CONOCE | null; gps_a_m?: number | null; dentro_de?: keyof typeof DENTRO_DE | null; cantidad?: number | null; superficie?: keyof typeof SUPERFICIES_APORTE | null;
  techada?: boolean | null; luz?: keyof typeof LUZ | null; largo_m?: number | null; ancho_m?: number | null; medida_como?: keyof typeof MEDIDA_COMO | null;
  colaborador?: string | null; comentario: string | null; estado: "recibido" | "aceptado" | "rechazado" | "duplicado";
};

/** Con cuántas personas que describen el mismo lugar se le muestra su promedio a una institución. Es un supuesto nuestro. */
export const VOCES_MINIMAS = 3;
export type Reportes = { conectada: boolean; lugares: { id: string; personas: number; asistencias: number }[]; otros: number };

export const claves = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];
