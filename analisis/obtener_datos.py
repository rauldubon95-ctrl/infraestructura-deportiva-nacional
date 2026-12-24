"""Descarga los insumos abiertos del análisis territorial para un país.

  python obtener_datos.py --pais SV --salida datos/

Fuentes (ambas públicas, sin cuenta):
  Overture Maps  límites, lugares poblados, espacios deportivos, centros educativos y lugares de interés.
                 Lo tomado de OpenStreetMap conserva licencia ODbL: exige atribución y, si se
                 publica una base derivada, compartirla igual. Por eso NO se mezcla con el
                 inventario propio: vive en sus propios archivos.
  HRSL           población en cuadrícula de ~30 m (Meta y CIESIN), total y por grupo.

Los datos no se versionan en git; se regeneran con este script.
"""
import argparse
import json
import os
import subprocess
from pathlib import Path

import geopandas as gpd
import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import shapely

from comun import cargar_pais

VERSION_OVERTURE = "2026-12-16.0"
RAIZ = f"overturemaps-us-west-2/release/{VERSION_OVERTURE}"
HRSL = "https://dataforgood-fb-data.s3.amazonaws.com/hrsl-cogs"
DEPORTIVAS = ["pitch", "stadium", "track", "sports_centre", "swimming_pool", "recreation_ground", "golf_course", "playground"]


def s3():
    fs.initialize_s3(fs.S3LogLevel.Off)
    extra = {"proxy_options": os.environ["HTTPS_PROXY"]} if os.environ.get("HTTPS_PROXY") else {}
    if os.environ.get("SSL_CERT_FILE"):
        try:
            return fs.S3FileSystem(anonymous=True, region="us-west-2", tls_ca_file_path=os.environ["SSL_CERT_FILE"], **extra)
        except TypeError:
            pass
    return fs.S3FileSystem(anonymous=True, region="us-west-2", **extra)


def leer(sistema, tema, caja, columnas, filtro=None):
    x0, y0, x1, y1 = caja
    c = lambda n: pc.field("bbox", n)
    dentro = (c("xmin") < x1) & (c("xmax") > x0) & (c("ymin") < y1) & (c("ymax") > y0)
    tabla = ds.dataset(f"{RAIZ}/{tema}/", filesystem=sistema, format="parquet").to_table(
        columns=["id", "geometry", *columnas], filter=dentro if filtro is None else dentro & filtro)
    d = tabla.to_pandas()
    return gpd.GeoDataFrame(d.drop(columns="geometry"), geometry=shapely.from_wkb(d["geometry"].tolist()), crs=4326)


def nombre(n):
    return n.get("primary") if isinstance(n, dict) else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pais", default="SV", help="código ISO de dos letras; necesita analisis/paises/<codigo>.json")
    ap.add_argument("--salida", type=Path, default=Path("datos"))
    a = ap.parse_args()
    a.pais = a.pais.upper()
    caja, sistema = cargar_pais(a.pais)["caja"], s3()
    a.salida.mkdir(parents=True, exist_ok=True)
    destino = a.salida / f"{a.pais.lower()}_overture.gpkg"
    destino.unlink(missing_ok=True)

    areas = leer(sistema, "theme=divisions/type=division_area", caja, ["names", "subtype", "class", "region"], pc.field("country") == a.pais)
    areas["nombre"] = areas.pop("names").map(nombre)
    # El mar territorial no es territorio donde construir canchas.
    pais = areas[(areas["subtype"] == "country") & (areas["class"] == "land")].union_all()
    areas[areas["class"] == "land"].to_file(destino, layer="limites", driver="GPKG")

    lugares = leer(sistema, "theme=divisions/type=division", caja, ["names", "subtype", "class", "region", "population"], pc.field("country") == a.pais)
    lugares["nombre"] = lugares.pop("names").map(nombre)
    lugares.to_file(destino, layer="lugares_poblados", driver="GPKG")

    dep = leer(sistema, "theme=base/type=land_use", caja, ["names", "subtype", "class", "surface", "source_tags"], pc.field("class").isin(DEPORTIVAS))
    dep["nombre"] = dep.pop("names").map(nombre)
    etiquetas = dep.pop("source_tags").map(lambda t: dict(t) if t is not None else {})
    dep["deporte_osm"], dep["etiquetas"] = etiquetas.map(lambda t: t.get("sport")), etiquetas.map(lambda t: json.dumps(t, ensure_ascii=False))
    dep = dep[dep.representative_point().within(pais)]
    dep.to_file(destino, layer="deportivos", driver="GPKG")

    campus = leer(sistema, "theme=base/type=land_use", caja, ["names", "class"], pc.field("subtype") == "education")
    campus["nombre"] = campus.pop("names").map(nombre)
    campus[campus.representative_point().within(pais)].to_file(destino, layer="educacion", driver="GPKG")

    edu = leer(sistema, "theme=places/type=place", caja, ["names", "basic_category", "taxonomy", "confidence", "operating_status", "sources"])
    edu["nombre"], edu["categoria"] = edu.pop("names").map(nombre), edu.pop("taxonomy").map(nombre)
    # Cada registro dice de dónde salió y con qué licencia: aquí no todo es de OpenStreetMap
    origen = edu.pop("sources").map(lambda f: f[0] if f is not None and len(f) else {})
    edu["origen"], edu["licencia"] = origen.map(lambda f: f.get("dataset")), origen.map(lambda f: f.get("license"))
    edu = edu[lambda d: d["categoria"].fillna("").str.contains(
        r"college|university|stadium|sport|gym|soccer|basketball|swimming|athletic", regex=True)]
    edu = edu[edu.within(pais)]
    edu.to_file(destino, layer="lugares_interes", driver="GPKG")

    for grupo in ("general", "women", "men", "youth_15_24"):
        subprocess.run(["gdal_translate", "-q", "-projwin", str(caja[0]), str(caja[3]), str(caja[2]), str(caja[1]), "-co", "COMPRESS=DEFLATE",
                        f"/vsicurl/{HRSL}/hrsl_{grupo}/hrsl_{grupo}-latest.vrt", str(a.salida / f"{a.pais.lower()}_poblacion_{grupo}.tif")], check=True)
    (a.salida / "FUENTES.json").write_text(json.dumps({"overture": VERSION_OVERTURE, "hrsl": "latest", "pais": a.pais}, indent=2))
    for n, d in (("límites", areas), ("lugares poblados", lugares), ("deportivos", dep), ("centros educativos", gpd.read_file(destino, layer="educacion")), ("lugares de interés", edu)):
        print(f"{n}: {len(d)}")


if __name__ == "__main__":
    main()
