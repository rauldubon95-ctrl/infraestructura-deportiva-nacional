/** Navega recargando la página: al abrir o cerrar sesión no debe quedar en memoria nada de lo restringido */
export function irA(ruta: string) {
  window.location.assign(ruta);
}
