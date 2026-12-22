"""Primer cálculo de contraste: tres lugares de jerarquía distinta. NO es el modelo final.

  python exploracion_inicial.py datos/

Distancia en línea recta, oferta tal como está en OpenStreetMap (incompleta, sobre todo en lo
rural) y población HRSL sin calibrar al censo. Sirve para decidir el método, no para concluir.
"""
import sys
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from scipy.spatial import cKDTree

datos = Path(sys.argv[1] if len(sys.argv) > 1 else "datos")
gpkg, UTM = datos / "sv_overture.gpkg", 32616
capa = lambda n: gpd.read_file(gpkg, layer=n)

limites = capa("limites")
pais = limites[limites["subtype"] == "country"].union_all()
with rasterio.open(datos / "sv_poblacion_general.tif") as r:
    a = np.nan_to_num(r.read(1))
    fc = np.argwhere(a > 0)
    x, y = rasterio.transform.xy(r.transform, fc[:, 0], fc[:, 1])
pob = gpd.GeoDataFrame({"hab": a[a > 0]}, geometry=gpd.points_from_xy(x, y), crs=4326)
pob = pob[pob.within(pais)].to_crs(UTM)

dep = capa("deportivos").to_crs(UTM)
esp = dep[dep["class"].isin(["pitch", "stadium", "track"])]
centro = esp.representative_point()
xy_pob, xy_esp = np.c_[pob.geometry.x, pob.geometry.y], np.c_[centro.x, centro.y]
arbol_pob, arbol_esp, hab, m2 = cKDTree(xy_pob), cKDTree(xy_esp), pob["hab"].to_numpy(), esp.area.to_numpy()

lugares = capa("lugares_poblados").to_crs(UTM)
buscar = lambda d, t: d[d["nombre"].fillna("").str.contains(t)].geometry.centroid.iloc[0]
sitios = {"Estadio Mágico González": buscar(dep, "Mágico"), "Estadio Ana Mercedes Campos (Sonsonate)": buscar(dep, "Ana Mercedes Campos"),
          "Garita Palmera (Ahuachapán)": buscar(lugares, "^Garita Palmera$")}
print(f"Población en la cuadrícula: {hab.sum():,.0f} · espacios mapeados: {len(esp):,}")
for nombre, p in sitios.items():
    print(nombre)
    for km in (2, 5, 10):
        h = hab[arbol_pob.query_ball_point((p.x, p.y), km * 1000)].sum()
        i = arbol_esp.query_ball_point((p.x, p.y), km * 1000)
        print(f"  {km:>2} km: {h:>11,.0f} hab · {len(i):>3} espacios · {m2[i].sum() / h:.2f} m²/hab")
d, _ = arbol_esp.query(xy_pob)
o = np.argsort(d); acum = np.cumsum(hab[o]) / hab.sum()
print("Distancia al espacio mapeado más cercano (ponderada por población):",
      " · ".join(f"p{int(q * 100)} {d[o][np.searchsorted(acum, q)]:,.0f} m" for q in (.5, .9)),
      f"· a más de 2 km: {100 * hab[d > 2000].sum() / hab.sum():.1f} %")
