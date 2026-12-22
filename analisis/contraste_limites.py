"""¿Qué límites distritales son más confiables? Contrasta Overture y HDX/GADM contra datos ajenos.

  python contraste_limites.py datos/

Pruebas: (1) población de la cuadrícula HRSL dentro de cada distrito contra la proyección oficial
2024; (2) cuántas cabeceras caen dentro del distrito que lleva su nombre. Las dos referencias son
imperfectas: esto ordena fuentes, no certifica límites. Los datos de HDX quedan solo en local:
los límites provienen de GADM, que no permite uso comercial ni redistribución sin permiso.
"""
import json
import re
import sys
import unicodedata
import urllib.request
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from rasterio.features import rasterize

D = Path(sys.argv[1] if len(sys.argv) > 1 else "datos")
UTM = 32616


def norma(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub("[^a-z0-9]+", " ", s).strip()


def hdx(conjunto, recurso):
    destino = D / recurso
    if not destino.exists():
        api = f"https://data.humdata.org/api/3/action/package_show?id={conjunto}"
        recursos = json.load(urllib.request.urlopen(api, timeout=60))["result"]["resources"]
        url = next(r["url"] for r in recursos if r["name"] == recurso)
        destino.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    return destino


pob = pd.read_csv(hdx("cod-ps-slv", "slv_admpop_adm3_2024.csv"))
pob = pob[pob["T_TL"] > 0]  # los lagos vienen con cero
malos = pob[pob.duplicated("ADM3_PCODE", keep=False)]
print(f"Filas con código repetido en la tabla de población: {len(malos)} ({', '.join(sorted(malos['ADM3_ES'].unique()))})")
total, pob = pob["T_TL"].sum(), pob[~pob.index.isin(malos.index)]

ref = gpd.read_file(f"zip://{hdx('cod-ab-slv', 'slv_admin_boundaries.geojson.zip')}!slv_admin3.geojson")
ref["k"], ref["d"] = ref["adm3_name"].map(norma), ref["adm1_name"].map(norma)
ref = ref.merge(pob[["ADM3_PCODE", "T_TL"]], left_on="adm3_srcid", right_on="ADM3_PCODE")

lim = gpd.read_file(D / "sv_overture.gpkg", layer="limites")
ov = lim[lim["subtype"] == "county"].copy()
ov["k"] = ov["nombre"].map(norma)
deptos = lim[lim["subtype"] == "region"][["nombre", "geometry"]].rename(columns={"nombre": "depto"})
puntos = ov.set_geometry(ov.representative_point())
union = gpd.sjoin(puntos, deptos, predicate="within")
ov["d"] = union[~union.index.duplicated()]["depto"].str.replace("Departamento de ", "").map(norma)
ov = ov[~ov.duplicated(["d", "k"], keep=False)].merge(ref[["d", "k", "T_TL"]], on=["d", "k"]).set_index(["d", "k"]).sort_index()
ref = ref.set_index(["d", "k"]).loc[ov.index]
oficial = ov["T_TL"].to_numpy()

with rasterio.open(D / "sv_poblacion_general.tif") as r:
    celdas, transf = np.nan_to_num(r.read(1)), r.transform
lugares = gpd.read_file(D / "sv_overture.gpkg", layer="lugares_poblados")
nombres = list(ov.index.get_level_values("k"))
cab = lugares[(lugares["subtype"] == "locality") & lugares["class"].isin(["town", "city"])].copy()
cab["cabecera"] = cab["nombre"].map(norma)
cab = cab[cab["cabecera"].isin(nombres)]
print(f"Distritos comparables: {len(ov)}")
for fuente, g in (("Overture", ov), ("HDX/GADM", ref)):
    zonas = rasterize(((x, i + 1) for i, x in enumerate(g.geometry)), out_shape=celdas.shape, transform=transf, dtype="int32")
    est = np.bincount(zonas.ravel(), celdas.ravel(), minlength=len(g) + 1)[1:] * total / 6491299
    err = np.abs(est - oficial) / oficial
    dentro = gpd.sjoin(cab[["cabecera", "geometry"]], gpd.GeoDataFrame({"distrito": nombres}, geometry=g.geometry.values, crs=4326), predicate="within")
    print(f"{fuente}: error mediano de población {100 * np.median(err):.0f} % · con error mayor a 50 %: {(err > .5).sum()} · "
          f"cabeceras en su distrito: {(dentro['cabecera'] == dentro['distrito']).sum()} de {len(cab)}")
a, b = (gpd.GeoSeries(g.geometry.values, crs=4326).to_crs(UTM).make_valid() for g in (ov, ref))
iou = a.intersection(b).area / a.union(b).area
print(f"Coincidencia entre ambas fuentes (intersección sobre unión): mediana {iou.median():.2f} · menor a 0.5 en {(iou < .5).sum()} distritos")
