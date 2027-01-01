"""A qué distrito va a trabajar la gente de cada distrito, en todo el país.

  python analisis/viajes.py analisis/datos --salida datos/analisis

Escribe en datos/analisis/<pais>/:
  viajes.json  distritos: código → nombre, departamento, lat, lng, personas ocupadas, cuántas trabajan en otro distrito y si es metropolitano
               flujos: origen, destino, personas, km por la ruta más corta y minutos por la más rápida, en carro y sin tráfico

Las personas son conteos del Censo 2024 (censo.py). Los trayectos de menos de 10 personas vienen juntos en «otros» y no tienen destino.
SUPUESTOS: se mide de centro a centro de población, y las velocidades son por tipo de vía y sin tráfico (red.py).
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

from comun import centros_distritales, cuantil, departamentos, escribir, leer_censo, metropolitana, poblacion
from red import cargar

LEJOS_M = 2000  # más lejos que esto de una calle conectada (una isla) no hay viaje en carro que medir


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    a = ap.parse_args()
    pais = a.pais.lower()

    dep, utm = departamentos(a.datos, pais)
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    centros, por_cabecera = centros_distritales(a.datos, pais, dep, utm, censo, poblacion(a.datos, pais, dep, utm, censo)[0])
    f = pd.read_csv(a.censo / f"{pais}_trabajo.csv", dtype={"origen": str, "destino": str})
    personas = int(f["personas"].sum())
    assert personas == censo["trabaja_en_otro_distrito"].sum(), "los trayectos no suman lo que dice el censo por distrito"
    f = f[f["destino"] != "otros"]

    red = cargar(a.datos, pais)
    # Al trozo de la red que está conectado de ida y vuelta: algún centro queda junto a un pasaje que el mapa dejó suelto
    metros, minutos = red.matriz("carro_m"), red.matriz("carro")
    trozo = connected_components(minutos, connection="strong")[1]
    unidos = np.flatnonzero(trozo == np.bincount(trozo).argmax())
    lejos, cerca = cKDTree(red.xy[unidos]).query(centros.to_numpy())
    nodo = unidos[cerca]
    lugar = {k: n for n, k in enumerate(centros.index)}
    de, al = f["origen"].map(lugar).to_numpy(), f["destino"].map(lugar).to_numpy()
    def entre(m):
        return np.vstack([dijkstra(m, indices=nodo[k:k + 32])[:, nodo] for k in range(0, len(nodo), 32)])[de, al]
    with ThreadPoolExecutor(2) as ex:
        km, tiempo = ex.map(entre, (metros, minutos))
    isla = (lejos[de] > LEJOS_M) | (lejos[al] > LEJOS_M)
    f["km"], f["min"] = np.where(isla, np.inf, km / 1000), np.where(isla, np.inf, tiempo)
    f = f.sort_values(["personas", "origen", "destino"], ascending=[False, True, True])

    ll = gpd.GeoSeries(gpd.points_from_xy(centros.x, centros.y), crs=utm).to_crs(4326)
    metro = {(d, x) for d, l in metropolitana(pais).items() for x in l}
    limpio = lambda v: round(v, 1) if np.isfinite(v) else None  # una isla no tiene ruta en carro: sin dato, no cero
    escribir(a.salida / pais / "viajes.json", {
        "distritos": {str(int(r.codigo)): [r.distrito, r.departamento, round(p.y, 4), round(p.x, 4), r.ocupados, r.trabaja_en_otro_distrito, int((r.departamento, r.distrito) in metro)]
                      for r, p in zip(censo.set_index("codigo", drop=False).loc[centros.index].itertuples(), ll)},
        "flujos": [[int(o), int(d), int(n), limpio(km), limpio(t)] for o, d, n, km, t in f[["origen", "destino", "personas", "km", "min"]].itertuples(index=False)]})

    ok = np.isfinite(f["km"]) & np.isfinite(f["min"])
    nom = censo.set_index("codigo")["distrito"]
    mayor = f.drop_duplicates("origen")
    print("ubicados por la cabecera:", sorted(nom[por_cabecera]), "· lejos de una calle:", nom[centros.index[lejos > LEJOS_M]].tolist(), "· sin ruta:", f.loc[~ok, ["origen", "destino"]].to_numpy().tolist())
    print("personas", personas, "· con destino", int(f.personas.sum()), "· km", round(float(np.average(f.km[ok], weights=f.personas[ok])), 1), "mediana", round(cuantil(f.km[ok].to_numpy(), f.personas[ok].to_numpy(), .5), 1),
          "· min", round(float(np.average(f["min"][ok], weights=f.personas[ok])), 1))
    print("destino principal:", {nom[k]: int(n) for k, n in mayor.groupby("destino").size().sort_values(ascending=False).head(8).items()})


if __name__ == "__main__":
    main()
