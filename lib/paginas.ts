/** Todas las páginas, en el orden en que se muestran. `arriba`: también van en la barra. `privada`: no se ofrece a buscadores. */
export const LISTA_PAGINAS: { ruta: string; nombre: string; que: string; arriba?: boolean; privada?: boolean }[] = [
  { ruta: "/", nombre: "Mapa", que: "Buscar un lugar y ver qué hay cerca", arriba: true },
  { ruta: "/departamentos", nombre: "Cifras", que: "Espacios, población y distancias por departamento", arriba: true },
  { ruta: "/resultados", nombre: "Resultados", que: "Dónde hay más gente por cada espacio", arriba: true },
  { ruta: "/universidades", nombre: "Universidades", que: "Sedes del país y sus instalaciones", arriba: true },
  { ruta: "/deportes", nombre: "Deportes", que: "Qué se practica, según el INDES, y su historia", arriba: true },
  { ruta: "/proposito", nombre: "Propósito", que: "Para qué existe ONID y a quién le sirve", arriba: true },
  { ruta: "/metodo", nombre: "Método", que: "Cómo se calcula y qué no se puede concluir", arriba: true },
  { ruta: "/aportar", nombre: "Aportar", que: "Registrar un lugar y cuánta gente lo usa" },
  { ruta: "/cuenta", nombre: "Mi cuenta", que: "Seguir sus aportes, sin nombre ni correo", privada: true },
  { ruta: "/solicitar", nombre: "Solicitar acceso", que: "Para instituciones" },
  { ruta: "/analisis", nombre: "Instituciones", que: "Análisis por territorio, con contraseña", arriba: true, privada: true },
];
