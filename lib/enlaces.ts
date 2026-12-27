import type { Punto } from "./mapa";

const corto = ({ lat, lng }: Punto) => `${lat.toFixed(5)},${lng.toFixed(5)}`;

/** Servicios de fuera, sin clave: solo para mirar. No se copia nada de Google. */
export const enGoogleMaps = (p: Punto) => `https://www.google.com/maps/@?${new URLSearchParams({ api: "1", map_action: "map", center: corto(p), zoom: "18", basemap: "satellite" })}`;
export const enGoogleEarth = (p: Punto) => `https://earth.google.com/web/search/${corto(p)}/@${corto(p)},0a,900d,35y,0h,0t,0r`;
export const enEditorOsm = (p: Punto) => `https://www.openstreetmap.org/edit?editor=id#map=18/${p.lat.toFixed(5)}/${p.lng.toFixed(5)}`;

/** Abre el formulario con el mapa en ese lugar, sin marcar nada */
export const aportarCerca = (p: Punto) => `/aportar#cerca=${corto(p)}`;
export const deCerca = (hash: string): Punto | null => deEnlace(hash.replace(/^#cerca=/, "#lugares="))[0] ?? null;

/** El enlace compartido guarda los puntos detrás de «#»: esa parte de la dirección no viaja al servidor. */
export const aEnlace = (puntos: Punto[]) => `#lugares=${puntos.map(corto).join(";")}`;
export const deEnlace = (hash: string): Punto[] =>
  (/^#lugares=([-\d.,;]+)$/.exec(hash)?.[1] ?? "").split(";").slice(0, 3)
    .map((x) => x.split(",").map(Number))
    .filter((x) => x.length === 2 && x[0] > 13 && x[0] < 14.5 && x[1] > -90.2 && x[1] < -87.6)
    .map(([lat, lng]) => ({ lat, lng }));
