"""Descarga del geoportal de la OPAMSS lo que publica sobre tráfico y buses del área metropolitana de San Salvador.

  python analisis/obtener_opamss.py --salida analisis/datos

  sv_opamss_pico.geojson    calles que circulan a 20 km/h en promedio en hora de máxima demanda (Mapa 6)
  sv_opamss_ejes.geojson    ejes por donde pasan rutas de bus, con `desde`: el mínimo de rutas de su clase (Mapa 11)

La OPAMSS los elaboró con datos del Ministerio de Obras Públicas y no indica de qué fecha son. Tampoco indica una licencia:
los trazos no se versionan ni se publican aquí; la página los muestra desde el propio servicio de la OPAMSS.
El número de rutas no viene en los datos descargables, así que se lee del color con que el servicio dibuja cada eje.
"""
import argparse
import json
import urllib.parse
import urllib.request
import warnings
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio

warnings.filterwarnings("ignore", category=rasterio.errors.NotGeoreferencedWarning)  # es un dibujo, no una capa

SERVICIO = "https://geovisor.opamss.org.sv/server/rest/services/Transporte_y_Movilidad/MapServer"
PICO, EJES = 11, 16
ANCHO = 2400


def pedir(ruta, **q):
    with urllib.request.urlopen(f"{SERVICIO}/{ruta}?{urllib.parse.urlencode(q)}", timeout=60) as r:
        return r.read()


def capa(n):
    d = json.loads(pedir(f"{n}/query", where="1=1", outFields="objectid", outSR=4326, f="geojson"))
    assert d.get("features") and not d.get("exceededTransferLimit"), f"la capa {n} vino vacía o incompleta"
    return gpd.GeoDataFrame.from_features(d, crs=4326)


def clases(ejes, temporal):
    """Clase de cada eje según el color del mapa oficial. Leyenda: «0-10 Rutas» → 0, «10-20 Rutas» → 10…"""
    dibujo = json.loads(pedir(str(EJES), f="json"))["drawingInfo"]
    opaco = 1 - dibujo.get("transparency", 0) / 100
    leyenda = dibujo["renderer"]["uniqueValueInfos"]
    colores = np.array([[255 * (1 - opaco) + c * opaco for c in x["symbol"]["color"][:3]] for x in leyenda])
    m = ejes.to_crs(3857)
    x0, y0, x1, y1 = m.total_bounds + np.array([-500, -500, 500, 500])
    alto = round(ANCHO * (y1 - y0) / (x1 - x0))
    temporal.write_bytes(pedir("export", bbox=f"{x0},{y0},{x1},{y1}", bboxSR=3857, imageSR=3857, size=f"{ANCHO},{alto}", layers=f"show:{EJES}", format="png32", f="image"))
    with rasterio.open(temporal) as r:
        z = r.read()[:3].transpose(1, 2, 0).astype(float)
    temporal.unlink()
    salida = []
    for g in m.geometry:
        p = np.array([g.interpolate(t, normalized=True).coords[0] for t in np.linspace(.05, .95, 60)])
        f, c = ((y1 - p[:, 1]) / (y1 - y0) * alto).astype(int), ((p[:, 0] - x0) / (x1 - x0) * ANCHO).astype(int)
        # Las líneas finas miden 2 píxeles: de los nueve alrededor del punto se toma el menos blanco
        cerca = np.stack([z[f + i, c + j] for i in (-1, 0, 1) for j in (-1, 0, 1)], axis=1)
        color = cerca[np.arange(len(p)), cerca.sum(2).argmin(1)]
        d = np.linalg.norm(color[:, None] - colores[None], axis=2)
        votos = np.bincount(d.argmin(1)[d.min(1) < 70], minlength=len(leyenda))  # entre dos clases hay más de 100
        assert votos.max() > 30, "un eje no coincide con ningún color de la leyenda"
        salida.append(int(leyenda[votos.argmax()]["label"].split("-")[0]))
    return salida


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--salida", type=Path, default=Path("analisis/datos"))
    a = ap.parse_args()
    capa(PICO).to_file(a.salida / "sv_opamss_pico.geojson", driver="GeoJSON")
    ejes = capa(EJES)
    ejes["desde"] = clases(ejes, a.salida / "ejes.png")
    ejes.to_file(a.salida / "sv_opamss_ejes.geojson", driver="GeoJSON")
    utm = ejes.to_crs(ejes.estimate_utm_crs())
    print("km de ejes por clase:", (utm.length / 1000).groupby(utm["desde"]).agg(["count", "sum"]).round(1).to_dict("index"))


if __name__ == "__main__":
    main()
