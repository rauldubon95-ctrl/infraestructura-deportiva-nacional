"""Lo que comparten los programas de análisis: catálogo del país, nombres y archivos de HDX."""
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio

PAISES = Path(__file__).parent / "paises"


def cargar_pais(codigo):
    """Lee analisis/paises/<codigo>.json. Agregar un país es agregar su archivo."""
    ruta = PAISES / f"{codigo.lower()}.json"
    if not ruta.exists():
        raise SystemExit(f"Falta {ruta}. Hay: {', '.join(sorted(p.stem for p in PAISES.glob('*.json')))}")
    return json.loads(ruta.read_text(encoding="utf-8"))


def norma(s):
    """«Concepción de Ataco» → «concepcion de ataco», para comparar nombres entre fuentes."""
    if not isinstance(s, str):
        return ""
    s = unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()
    return re.sub("[^a-z0-9]+", " ", s).strip()


def hdx(carpeta, conjunto, recurso):
    """Baja un archivo de HDX una sola vez."""
    destino = Path(carpeta) / recurso
    if not destino.exists():
        api = f"https://data.humdata.org/api/3/action/package_show?id={conjunto}"
        recursos = json.load(urllib.request.urlopen(api, timeout=60))["result"]["resources"]
        url = next(r["url"] for r in recursos if r["name"] == recurso)
        destino.write_bytes(urllib.request.urlopen(url, timeout=120).read())
    return destino


def territorios(pais):
    """Aplana el árbol del catálogo: [(código, nivel, código del padre, nombre)], de mayor a menor."""
    filas = []

    def bajar(rama, padre, nivel):
        for nombre in rama:
            codigo = f"{padre}.{norma(nombre).replace(' ', '-')}"
            filas.append((codigo, nivel, padre if nivel > 1 else None, nombre))
            if isinstance(rama, dict):
                bajar(rama[nombre], codigo, nivel + 1)
    bajar(pais["territorio"], pais["codigo"], 1)
    codigos = [f[0] for f in filas]
    assert len(codigos) == len(set(codigos)), "hay códigos de territorio repetidos"
    assert max(f[1] for f in filas) == len(pais["niveles"]), "los niveles no coinciden con el árbol"
    return sorted(filas, key=lambda f: (f[1], f[0]))


def limites_nivel_1(datos, pais):
    """Polígonos del primer nivel, con el nombre que usa el catálogo."""
    lim = gpd.read_file(Path(datos) / f"{pais['codigo']}_overture.gpkg", layer="limites")
    uno = lim[lim["subtype"] == pais["limites"]["subtipo_nivel_1"]][["nombre", "geometry"]].reset_index(drop=True)
    uno["nombre"] = uno["nombre"].str.replace(pais["limites"]["prefijo_nivel_1"], "", regex=False)
    assert set(uno["nombre"]) == set(pais["censo"]["nivel_1"]), "el censo y el mapa no tienen los mismos territorios de nivel 1"
    return uno


def poblacion_ajustada(datos, pais, grupos=("general",)):
    """Puntos habitados de la cuadrícula HRSL, ajustados para que cada territorio de nivel 1 sume lo que dice el censo.

    Devuelve (puntos con una columna por grupo y «nombre» del nivel 1, factor aplicado a cada uno). El factor sale de la
    población total y se aplica igual a los demás grupos: supone que el error de la cuadrícula es parejo entre edades.
    """
    capas = {}
    for g in grupos:
        with rasterio.open(Path(datos) / f"{pais['codigo']}_poblacion_{g}.tif") as r:
            capas[g], transf = np.nan_to_num(r.read(1)), r.transform
    hay = capas["general"] > 0
    fc = np.argwhere(hay)
    x, y = rasterio.transform.xy(transf, fc[:, 0], fc[:, 1])
    p = gpd.GeoDataFrame({g: z[hay] for g, z in capas.items()}, geometry=gpd.points_from_xy(x, y), crs=4326)
    p = gpd.sjoin(p, limites_nivel_1(datos, pais), predicate="within")
    p = p[~p.index.duplicated()].drop(columns="index_right")
    censo = pais["censo"]["nivel_1"]
    factor = {d: censo[d] / h for d, h in p.groupby("nombre")["general"].sum().items()}
    for g in grupos:
        p[g] *= p["nombre"].map(factor)
    return p, factor
