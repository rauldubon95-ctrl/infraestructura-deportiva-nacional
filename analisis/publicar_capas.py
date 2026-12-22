"""Convierte los datos descargados en las capas ligeras que muestra la página web.

  python analisis/publicar_capas.py analisis/datos --salida public/datos

Escribe en public/datos/<pais>/:
  espacios.geojson       espacios deportivos mapeados, con área geodésica
  departamentos.geojson  límites simplificados, solo para orientar
  lugares.json           lugares poblados con su distancia a cada tipo de espacio
  celdas.json            población en cuadrícula con las mismas distancias
  resumen.json           totales y procedencia

Distancias en línea recta. La población no está calibrada al censo. Los límites y los espacios
derivan de OpenStreetMap: estas capas se publican bajo ODbL, con atribución, y no se mezclan
con el inventario propio.
"""
import argparse
import json
import math
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from pyproj import Geod
from scipy.spatial import cKDTree

GEOD = Geod(ellps="WGS84")
CELDA_M = 500
DEPORTES = {
    "soccer": "futbol", "futbol": "futbol", "fútbol": "futbol", "football": "futbol",  # «football» es ambiguo en OSM
    "futsal": "futsal", "five-a-side": "futsal", "beachsoccer": "futbol_playa", "beach_soccer": "futbol_playa",
    "fútbol_playa": "futbol_playa", "basketball": "baloncesto", "tennis": "tenis", "padel": "tenis", "volleyball": "voleibol",
    "beachvolleyball": "voleibol", "athletics": "atletismo", "running": "atletismo", "baseball": "beisbol", "softball": "beisbol",
    "skateboard": "patinaje", "patinaje": "patinaje",
}
USABLES = ["pitch", "stadium", "track"]  # donde se practica; parques y campos de recreo se muestran, no se cuentan


def deportes(texto):
    partes = [p.strip().lower() for p in (texto or "").split(";") if p.strip()]
    return sorted({DEPORTES.get(p, "otros") for p in partes})


def escribir(ruta, dato):
    ruta.write_text(json.dumps(dato, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{ruta.name}: {ruta.stat().st_size / 1024:,.0f} KB")


def cuantil(valores, pesos, q):
    orden = np.argsort(valores)
    acum = np.cumsum(pesos[orden]) / pesos.sum()
    return float(valores[orden][np.searchsorted(acum, q)])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--salida", type=Path, default=Path("public/datos"))
    a = ap.parse_args()
    pais, destino = a.pais.lower(), a.salida / a.pais.lower()
    destino.mkdir(parents=True, exist_ok=True)
    gpkg = a.datos / f"{pais}_overture.gpkg"

    limites = gpd.read_file(gpkg, layer="limites")
    utm = limites.estimate_utm_crs()
    deptos = limites[limites["subtype"] == "region"][["nombre", "geometry"]].reset_index(drop=True)
    deptos["nombre"] = deptos["nombre"].str.replace("Departamento de ", "", regex=False)
    territorio = limites[limites["subtype"] == "country"].union_all()

    esp = gpd.read_file(gpkg, layer="deportivos").reset_index(drop=True)
    etiquetas = esp["etiquetas"].map(json.loads)
    centro = gpd.GeoDataFrame(geometry=esp.representative_point(), crs=4326)
    union = gpd.sjoin(centro, deptos, predicate="within")
    esp["departamento"] = union[~union.index.duplicated()]["nombre"]
    esp["area_m2"] = [round(abs(GEOD.geometry_area_perimeter(g)[0])) if g.geom_type.endswith("Polygon") else None for g in esp.geometry]
    esp["deportes"] = [deportes(e.get("sport")) for e in etiquetas]
    for campo, clave in (("superficie", "surface"), ("iluminacion", "lit"), ("acceso", "access")):
        esp[campo] = etiquetas.map(lambda e, k=clave: e.get(k))

    def coords(g):
        return json.loads(gpd.GeoSeries([g.simplify(0.000005)]).to_json(drop_id=True))["features"][0]["geometry"]

    def redondear(x):
        return [redondear(i) for i in x] if isinstance(x, (list, tuple)) else round(x, 6)

    entidades = []
    for i, f in esp.iterrows():
        geo = coords(f.geometry)
        geo["coordinates"] = redondear(geo["coordinates"])
        p = centro.geometry[i]
        props = {"id": f["id"], "nombre": f["nombre"], "clase": f["class"], "deportes": f["deportes"], "area_m2": f["area_m2"],
                 "superficie": f["superficie"], "iluminacion": f["iluminacion"], "acceso": f["acceso"],
                 "departamento": f["departamento"], "lat": round(p.y, 6), "lng": round(p.x, 6)}
        props = {k: (None if isinstance(v, float) and math.isnan(v) else v) for k, v in props.items()}
        entidades.append({"type": "Feature", "geometry": geo, "properties": props})
    escribir(destino / "espacios.geojson", {"type": "FeatureCollection", "licencia": "ODbL 1.0 · © colaboradores de OpenStreetMap, Overture Maps Foundation",
                                            "features": entidades})

    simple = deptos.to_crs(utm)
    simple["geometry"] = simple.geometry.simplify_coverage(150)
    simple = simple.to_crs(4326)
    geo = json.loads(simple.to_json(drop_id=True))
    for f in geo["features"]:
        f["geometry"]["coordinates"] = [redondear(x) for x in f["geometry"]["coordinates"]]
    escribir(destino / "departamentos.geojson", geo)

    # Distancia de cada celda habitada (~30 m) al espacio más cercano de cada tipo
    xy = np.c_[centro.to_crs(utm).geometry.x, centro.to_crs(utm).geometry.y]
    usable = esp["class"].isin(USABLES).to_numpy()
    con = lambda d: usable & esp["deportes"].map(lambda x: d in x).to_numpy()
    grupos = {"espacio": usable, "futbol": con("futbol"), "baloncesto": con("baloncesto"), "estadio": (esp["class"] == "stadium").to_numpy()}
    arboles = {k: cKDTree(xy[m]) for k, m in grupos.items()}

    def leer(grupo):
        with rasterio.open(a.datos / f"{pais}_poblacion_{grupo}.tif") as r:
            return np.nan_to_num(r.read(1)), r.transform

    total, transf = leer("general")
    joven, _ = leer("youth_15_24")
    fc = np.argwhere(total > 0)
    x, y = rasterio.transform.xy(transf, fc[:, 0], fc[:, 1])
    pts = gpd.GeoDataFrame({"hab": total[total > 0], "jov": joven[total > 0]}, geometry=gpd.points_from_xy(x, y), crs=4326)
    pts = gpd.sjoin(pts, deptos, predicate="within")
    pts = pts[~pts.index.duplicated()].rename(columns={"nombre": "depto"})
    m = pts.to_crs(utm)
    pts["x"], pts["y"] = m.geometry.x, m.geometry.y
    for k, arbol in arboles.items():
        pts[k] = arbol.query(np.c_[pts["x"], pts["y"]])[0]

    pts["cx"], pts["cy"] = pts["x"] // CELDA_M, pts["y"] // CELDA_M
    pond = pts[list(arboles)].mul(pts["hab"], axis=0)
    pond[["cx", "cy", "hab", "jov"]] = pts[["cx", "cy", "hab", "jov"]]
    c = pond.groupby(["cx", "cy"]).sum()
    c[list(arboles)] = c[list(arboles)].div(c["hab"], axis=0)
    # Centro de la celda, para que el mapa dibuje una cuadrícula pareja
    esquina = c.index.to_frame().to_numpy()
    ll = gpd.GeoSeries(gpd.points_from_xy(*((esquina + 0.5) * CELDA_M).T), crs=utm).to_crs(4326)
    filas = [[round(p.y, 4), round(p.x, 4), round(h), round(j), *(int(round(v, -1)) for v in d)]
             for p, h, j, d in zip(ll, c["hab"], c["jov"], c[list(arboles)].to_numpy())]
    escribir(destino / "celdas.json", {"columnas": ["lat", "lng", "hab", "jov", *arboles], "lado_m": CELDA_M, "filas": filas})

    lug = gpd.read_file(gpkg, layer="lugares_poblados")
    lug = lug[lug["subtype"].isin(["locality"]) & lug["nombre"].notna() & lug.within(territorio)].reset_index(drop=True)
    union = gpd.sjoin(lug[["geometry"]], deptos, predicate="within")
    lug["depto"] = union[~union.index.duplicated()]["nombre"]
    ml = lug.to_crs(utm)
    pl = np.c_[ml.geometry.x, ml.geometry.y]
    dist = np.c_[tuple(arboles[k].query(pl)[0] for k in arboles)]
    filas = [[n, d if isinstance(d, str) else None, k if isinstance(k, str) else None, round(p.y, 5), round(p.x, 5), *(int(round(v)) for v in q)]
             for n, d, k, p, q in zip(lug["nombre"], lug["depto"], lug["class"], lug.geometry, dist)]
    escribir(destino / "lugares.json", {"columnas": ["nombre", "departamento", "clase", "lat", "lng", *arboles], "filas": sorted(filas, key=lambda f: (f[0], f[1] or ""))})

    def medir(p, e):
        h, d = p["hab"].to_numpy(), p["espacio"].to_numpy()
        u = e[e["class"].isin(USABLES)]
        return {"habitantes": int(h.sum()), "jovenes_15_24": int(p["jov"].sum()), "espacios": len(u), "area_m2": int(u["area_m2"].fillna(0).sum()),
                "distancia_mediana_m": int(cuantil(d, h, .5)), "distancia_p90_m": int(cuantil(d, h, .9)),
                "pct_mas_2km": round(100 * float(h[d > 2000].sum() / h.sum()), 1),
                "por_deporte": {k: int(v) for k, v in u.explode("deportes")["deportes"].fillna("sin_dato").value_counts().items()}}

    resumen = {"pais": a.pais, "fuentes": json.loads((a.datos / "FUENTES.json").read_text()), "total": medir(pts, esp),
               "clases": {k: int(v) for k, v in esp["class"].value_counts().items()}, "sin_departamento": int(esp["departamento"].isna().sum()),
               "departamentos": {d: medir(pts[pts["depto"] == d], esp[esp["departamento"] == d]) for d in sorted(deptos["nombre"])}}
    escribir(destino / "resumen.json", resumen)
    print(json.dumps(resumen["total"], ensure_ascii=False))


if __name__ == "__main__":
    main()
