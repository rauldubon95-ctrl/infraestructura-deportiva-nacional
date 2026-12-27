"""Qué deportes registra el INDES y cuáles tienen dónde practicarse, según lo que está dibujado en el mapa.

  python analisis/deportes.py analisis/datos --salida public/datos

Lee datos/indes/deportes.csv (tablas de federaciones y asociaciones de las memorias de labores) y datos/indes/historia.csv,
y escribe public/datos/<pais>/deportes.json.

Cuenta espacios que entran en las cifras (los de `marcar`), por la etiqueta original de OpenStreetMap. Ahí solo hay canchas,
estadios y pistas: de lo que se practica en gimnasios o al aire libre no se puede decir cuánto hay, y queda en null. Las piscinas se
cuentan aparte, porque el mapa no distingue una deportiva de la de un hotel.
"""
import argparse
import json
from pathlib import Path

import geopandas as gpd
import pandas as pd
import shapely

from comun import escribir

SE_DIBUJA = {"Cancha", "Pista"}
PISCINA_M = 24.5  # la piscina corta de competencia mide 25 m; medio metro de holgura por cómo se dibuja (supuesto)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--indes", type=Path, default=Path("datos/indes"))
    ap.add_argument("--salida", type=Path, default=Path("public/datos"))
    a = ap.parse_args()
    pais = a.pais.lower()

    d = pd.read_csv(a.indes / "deportes.csv").fillna("")
    assert d["id"].is_unique
    crudo = gpd.read_file(a.datos / f"{pais}_overture.gpkg", layer="deportivos", ignore_geometry=True).set_index("id")["etiquetas"].map(json.loads)
    publicados = [f["properties"] for f in json.loads((a.salida / pais / "espacios.geojson").read_text(encoding="utf-8"))["features"]]
    cuentan = pd.DataFrame([{"id": p["id"], "departamento": p["departamento"]} for p in publicados if not p["fuera"]])
    cuentan["etiquetas"] = cuentan["id"].map(lambda i: {x.strip().lower() for x in (crudo[i].get("sport") or "").split(";") if x.strip()})

    filas = []
    for r in d.itertuples():
        suyas = set(filter(None, r.etiquetas.split(";")))
        medible = r.donde in SE_DIBUJA and bool(suyas)
        hay = cuentan[cuentan["etiquetas"].map(lambda e: bool(e & suyas))] if suyas else cuentan[:0]
        filas.append({"id": r.id, "deporte": r.deporte, "adaptado": r.adaptado == "si", "donde": r.donde, "nota": r.nota or None,
                      # Lo que no se descarga no es cero: aunque alguien haya dibujado uno suelto, no dice cuántos hay
                      "espacios": len(hay) if medible else None, "departamentos": int(hay["departamento"].nunique()) if medible else None,
                      "sueltos": len(hay) if not medible and len(hay) else None,
                      "memorias": [m for m in ("2014-2019", "2020-2021", "2021-2022") if getattr(r, f"memoria_{m.replace('-', '_')}") == "si"]})
    agua = gpd.read_file(a.datos / f"{pais}_overture.gpkg", layer="piscinas")
    marco = agua.to_crs(agua.estimate_utm_crs()).geometry.minimum_rotated_rectangle()
    largas = marco.map(lambda g: g.geom_type == "Polygon" and max(shapely.Point(p).distance(shapely.Point(q)) for p, q in zip(g.exterior.coords, g.exterior.coords[1:])) >= PISCINA_M)
    assert all(f["memorias"] for f in filas), "hay un deporte sin ninguna memoria que lo respalde"
    historia = pd.read_csv(a.indes / "historia.csv", dtype=str)
    assert historia[["fuente", "enlace"]].notna().all().all(), "un hecho no tiene fuente"
    departamentos = len(json.loads((a.salida / pais / "resumen.json").read_text(encoding="utf-8"))["departamentos"])
    dato = {"total_departamentos": departamentos, "sin_deporte": int((cuentan["etiquetas"].map(len) == 0).sum()), "espacios": len(cuentan),
            "piscinas": {"dibujadas": len(agua), "de_25_m": int(largas.sum())},
            "deportes": filas, "historia": historia.to_dict("records")}
    escribir(a.salida / pais / "deportes.json", dato)
    medidos = [f for f in filas if f["espacios"] is not None]
    print(f"{len(filas)} deportes · {len(medidos)} se pueden contar en el mapa · sin ningún espacio: {[f['deporte'] for f in medidos if not f['espacios']]}")
    for f in sorted(medidos, key=lambda f: -f["espacios"]):
        print(f"  {f['deporte']:<18}{f['espacios']:>6} en {f['departamentos']} departamentos")
    print("  sueltos:", {f["deporte"]: f["sueltos"] for f in filas if f["sueltos"]})


if __name__ == "__main__":
    main()
