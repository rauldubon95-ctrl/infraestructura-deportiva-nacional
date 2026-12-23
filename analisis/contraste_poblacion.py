"""¿Qué tan bien ubicada queda la gente? Compara el reparto de población con el censo, distrito por distrito.

  python analisis/contraste_poblacion.py analisis/datos

El reparto se ajusta al censo por municipio, así que los distritos no se usan para calcular: sirven de examen. Solo cuentan
los distritos cuyo límite coincide bien en dos fuentes; en los demás no se sabría si falla la población o el límite.
El peso es cuánto se le cree a los edificios: 0 es la cuadrícula HRSL sola, 1 son los edificios solos.
Los límites de HDX/GADM no permiten uso comercial ni redistribución: se descargan aparte y se quedan en local.
"""
import argparse
import json
import urllib.request
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd

from comun import PESO_EDIFICIOS, departamentos, distritos, leer_censo, norma, poblacion

PARECIDO, PESOS = 0.7, (0, 0.25, 0.5, 0.75, 1)
CONJUNTO, ARCHIVO = "cod-ab-slv", "slv_admin_boundaries.geojson.zip"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--censo", type=Path, default=Path("datos/censo/sv_distritos.csv"))
    a = ap.parse_args()
    if not (a.datos / ARCHIVO).exists():
        r = json.load(urllib.request.urlopen(f"https://data.humdata.org/api/3/action/package_show?id={CONJUNTO}", timeout=60))["result"]["resources"]
        (a.datos / ARCHIVO).write_bytes(urllib.request.urlopen(next(x["url"] for x in r if x["name"] == ARCHIVO), timeout=120).read())
    dep, utm = departamentos(a.datos, "sv")
    censo = leer_censo(a.censo)
    d = distritos(a.datos, "sv", dep, censo).dropna(subset="codigo").drop_duplicates("codigo").to_crs(utm)
    otro = gpd.read_file(f"zip://{a.datos / ARCHIVO}!slv_admin3.geojson").to_crs(utm)
    otro = otro.assign(clave=otro["adm1_name"].map(norma) + "|" + otro["adm3_name"].map(norma), otra=otro.make_valid()).drop_duplicates("clave", keep=False)
    d = d.assign(clave=d["d"] + "|" + d["k"], geometry=d.make_valid()).merge(otro[["clave", "otra"]], on="clave").set_index("codigo")
    d = d[d.geometry.intersection(gpd.GeoSeries(d["otra"], crs=utm)).area / d.geometry.union(gpd.GeoSeries(d["otra"], crs=utm)).area >= PARECIDO]
    oficial = censo.set_index("codigo")["habitantes"].reindex(d.index)

    error, mal = {}, {}
    for p in PESOS:
        c, _ = poblacion(a.datos, "sv", dep, utm, censo, peso=p)
        en = gpd.sjoin(gpd.GeoDataFrame(c[["hab"]], geometry=gpd.points_from_xy(c.x, c.y), crs=utm), d[["geometry"]], predicate="within")
        estimado = en.groupby("codigo")["hab"].sum().reindex(d.index).fillna(0)
        error[p], mal[p] = (estimado / oficial - 1).abs().to_numpy(), float((estimado - oficial).abs().sum() / oficial.sum())
        print(f"peso {p:<5}error mediano {100 * np.median(error[p]):5.1f} %   gente mal ubicada {100 * mal[p]:5.1f} %{'   ← en uso' if p == PESO_EDIFICIOS else ''}")
    # Elegir el peso con una mitad de los distritos y medirlo en la otra, para no premiar la casualidad
    azar, n, elegido, sola = np.random.default_rng(0), len(d), [], []
    for _ in range(1000):
        orden = azar.permutation(n)
        mejor = min(PESOS, key=lambda p: np.median(error[p][orden[: n // 2]]))
        elegido.append(np.median(error[mejor][orden[n // 2:]]))
        sola.append(np.median(error[0][orden[n // 2:]]))
    print(f"{n} distritos · con distritos no usados para elegir: {100 * np.mean(elegido):.1f} % frente a {100 * np.mean(sola):.1f} % de la cuadrícula sola")
    print(f"El peso en uso mejora {int((error[PESO_EDIFICIOS] < error[0]).sum())} de {n} distritos")


if __name__ == "__main__":
    main()
