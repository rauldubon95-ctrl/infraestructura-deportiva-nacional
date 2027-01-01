"""Convierte los datos descargados en las capas ligeras que muestra la página web.

  python analisis/publicar_capas.py analisis/datos --salida public/datos

Escribe en public/datos/<pais>/:
  espacios.geojson       espacios deportivos mapeados, con área geodésica
  departamentos.geojson  límites simplificados, solo para orientar
  lugares.json           lugares poblados con su distancia a cada tipo de espacio
  celdas.json            población en cuadrícula con las mismas distancias
  indes.json             instalaciones de la lista oficial del INDES (datos/indes/)
  sedes.json             lista de sedes con la fuente de cada una (nivel.py)
  resumen.json           totales y procedencia

Distancias en línea recta. La población es la del censo 2024 por municipio, repartida con la cuadrícula HRSL. Los límites y los espacios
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
from pyproj import Geod
from scipy.spatial import cKDTree

from comun import cuantil, departamentos, instalaciones, insumo, leer_censo, marcar, poblacion, sedes_por_nivel
from nivel import casos_a_mano, clasificar, leer_campus, leer_sedes

GEOD = Geod(ellps="WGS84")
CELDA_M = 500
DEPORTES = {
    "soccer": "futbol", "futbol": "futbol", "fútbol": "futbol", "football": "futbol",  # «football» es ambiguo en OSM
    "futsal": "futsal", "five-a-side": "futsal", "beachsoccer": "futbol_playa", "beach_soccer": "futbol_playa",
    "fútbol_playa": "futbol_playa", "basketball": "baloncesto", "tennis": "tenis", "padel": "tenis", "volleyball": "voleibol",
    "beachvolleyball": "voleibol", "athletics": "atletismo", "running": "atletismo", "baseball": "beisbol", "softball": "beisbol",
    "skateboard": "patinaje", "patinaje": "patinaje",
}


def deportes(texto):
    partes = [p.strip().lower() for p in (texto or "").split(";") if p.strip()]
    return sorted({DEPORTES.get(p, "otros") for p in partes})


def escribir(ruta, dato):
    ruta.write_text(json.dumps(dato, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{ruta.name}: {ruta.stat().st_size / 1024:,.0f} KB")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--salida", type=Path, default=Path("public/datos"))
    a = ap.parse_args()
    casos_a_mano()
    pais, destino = a.pais.lower(), a.salida / a.pais.lower()
    destino.mkdir(parents=True, exist_ok=True)
    gpkg = a.datos / f"{pais}_overture.gpkg"

    limites = gpd.read_file(gpkg, layer="limites")
    utm = limites.estimate_utm_crs()
    deptos, _ = departamentos(a.datos, pais)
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
    esp = esp.rename(columns={"class": "clase"})
    esp[["fuera", "estadio", "nombre"]] = marcar(esp.to_crs(utm))
    contados = esp["fuera"].isna()
    niveles, sedes = clasificar(esp.to_crs(utm), leer_sedes(pais, utm), leer_campus(gpkg))
    esp[list(niveles)] = niveles
    nacional = sedes[sedes["nivel"] == 3]

    def coords(g):
        return json.loads(gpd.GeoSeries([g.simplify(0.000005)]).to_json(drop_id=True))["features"][0]["geometry"]

    def redondear(x):
        return [redondear(i) for i in x] if isinstance(x, (list, tuple)) else round(x, 6)

    entidades = []
    for i, f in esp.iterrows():
        geo = coords(f.geometry)
        geo["coordinates"] = redondear(geo["coordinates"])
        p = centro.geometry[i]
        props = {"id": f["id"], "nombre": f["nombre"], "clase": f["clase"], "estadio": bool(f["estadio"]), "fuera": f["fuera"], "nivel": f["nivel"], "nivel_por": f["nivel_por"], "sede": f["sede"], "fuente": f["fuente"], "entorno": f["entorno"], "deportes": f["deportes"], "area_m2": f["area_m2"],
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

    en = gpd.sjoin(sedes[["geometry"]].to_crs(4326), deptos, predicate="within")["nombre"].reindex(sedes.index)
    p = sedes.to_crs(4326).geometry
    escribir(destino / "sedes.json", [{"id": r.indes or f"N-{k + 1}", "nombre": r.nombre, "nivel": int(r.nivel), "indes": r.indes, "por": r.por, "motivo": r.motivo, "fuente": r.fuente, "dibujada": r.dibujada,
                                       "departamento": en[r.Index] if isinstance(en[r.Index], str) else None, "lat": round(q.y, 6), "lng": round(q.x, 6)} for k, (r, q) in enumerate(zip(sedes.itertuples(), p))])

    # Distancia de cada celda habitada (~30 m) al espacio más cercano de cada tipo
    xy = np.c_[centro.to_crs(utm).geometry.x, centro.to_crs(utm).geometry.y]
    con = lambda d: (contados & esp["deportes"].map(lambda x: d in x)).to_numpy()
    grupos = {"espacio": contados.to_numpy(), "futbol": con("futbol"), "baloncesto": con("baloncesto")}
    arboles = {k: cKDTree(xy[m]) for k, m in grupos.items()}
    mayores = sedes_por_nivel(a.salida, pais, utm)
    pm = gpd.GeoSeries(mayores["punto"], crs=utm)
    for k, n in (("municipal", 2), ("nacional", 3)):
        arboles[k] = cKDTree(np.c_[pm.x, pm.y][mayores["nivel"] >= n])
    sede = instalaciones(pais, utm)
    arboles["indes"] = cKDTree(np.c_[sede.geometry.x, sede.geometry.y])
    arboles = {k: t for k, t in arboles.items() if t.n}  # un país sin lista de sedes ni de instalaciones no lleva esas distancias
    propia = insumo(pais, "indes", "instalaciones.csv")
    lista = pd.read_csv(propia).astype(object) if propia else pd.DataFrame({"departamento": [], "tiene": []}, dtype=object)
    lista = lista.where(lista.notna(), None)
    lista["tiene"] = lista["tiene"].str.split("; ")
    escribir(destino / "indes.json", lista.to_dict("records"))

    # Población oficial repartida en celdas de 100 m; los jóvenes se ajustan con su propio total
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    pts, _ = poblacion(a.datos, pais, deptos, utm, censo)
    jov, _ = poblacion(a.datos, pais, deptos, utm, censo, "youth_15_24", "edad_15_24")
    llave = ["cx", "cy", "muni", "dep"]
    pts = pts.merge(jov[[*llave, "hab"]].rename(columns={"hab": "jov"}), on=llave, how="left").fillna({"jov": 0}).rename(columns={"dep": "depto"})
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
        u = e[e["fuera"].isna()]
        return {"habitantes": int(round(h.sum())), "jovenes_15_24": int(round(p["jov"].sum())), "espacios": len(u), "estadios": int(u["estadio"].sum()), "niveles": {n: int((u["nivel"] == k).sum()) for k, n in ((1, "comunitario"), (2, "municipal"), (3, "nacional"))} | {"sin_clasificar": int(u["nivel"].isna().sum())},
                "en_centro_educativo": {k: int((u["entorno"] == k).sum()) for k in ("escuela", "universidad")}, "area_m2": int(u["area_m2"].fillna(0).sum()),
                "distancia_mediana_m": int(cuantil(d, h, .5)), "distancia_p90_m": int(cuantil(d, h, .9)),
                "pct_mas_2km": round(100 * float(h[d > 2000].sum() / h.sum()), 1),
                **{f"mediana_a_{k}_m": int(cuantil(p[k].to_numpy(), h, .5)) if k in p else None for k in ("municipal", "nacional")},
                "por_deporte": {k: int(v) for k, v in u.explode("deportes")["deportes"].fillna("sin_dato").value_counts().items()}}

    resumen = {"pais": a.pais, "fuentes": json.loads((a.datos / f"{pais}_fuentes.json").read_text()), "total": medir(pts, esp),
               "dibujados": len(esp), "no_se_cuentan": {k: int(v) for k, v in esp["fuera"].value_counts().items()}, "sin_departamento": int(esp["departamento"].isna().sum()),
               "sedes": {"municipales": int((mayores["nivel"] == 2).sum()), "nacionales": len(nacional), "por": {k: int(v) for k, v in nacional["por"].value_counts().items()}, "sin_dibujar": int((~nacional["dibujada"]).sum())},
               "indes": {"lista": len(lista), "ubicadas": len(sede), "por_departamento": {d: int((lista["departamento"] == d).sum()) for d in sorted(deptos["nombre"])}},
               "departamentos": {d: medir(pts[pts["depto"] == d], esp[esp["departamento"] == d]) for d in sorted(deptos["nombre"])}}
    escribir(destino / "resumen.json", resumen)
    print(json.dumps(resumen["total"], ensure_ascii=False))


if __name__ == "__main__":
    main()
