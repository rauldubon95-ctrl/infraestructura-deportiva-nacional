"""Arma el catálogo de territorios de un país nuevo y dice qué nombres hay que revisar a mano.

  python analisis/nuevo_pais.py analisis/datos --pais HN

Antes: escribir analisis/paises/<codigo>.json con `codigo`, `nombre`, `niveles`, `caja` y `proyeccion`, y bajar los datos con obtener_datos.py.
Toma los territorios de la tabla oficial de población y los escribe en `territorio`. Las tildes, que esa tabla suele omitir, salen del mapa
cuando el nombre es el mismo. Los polígonos que no coinciden con ningún nombre se listan: su equivalencia va en `limites.alias`, puesta por una persona.
"""
import argparse
import json
from pathlib import Path

import geopandas as gpd
import pandas as pd

from comun import PAISES, cargar_pais, hdx, norma, ruta


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", required=True)
    a = ap.parse_args()
    p = cargar_pais(a.pais)
    cfg = p.setdefault("limites", {"fuente": "Overture Maps, derivado de OpenStreetMap", "licencia": "ODbL 1.0", "prefijo_nivel_1": "", "subtipo_nivel_1": "region", "subtipo_hoja": "county", "alias": {}})
    t = pd.read_csv(hdx(a.datos, p["proyeccion"]["conjunto"], p["proyeccion"]["hojas"]))
    t = t[t["T_TL"] > 0]
    lim = gpd.read_file(a.datos / f"{p['codigo']}_overture.gpkg", layer="limites")
    uno, hoja = (lim[lim["subtype"] == cfg[k]].reset_index(drop=True) for k in ("subtipo_nivel_1", "subtipo_hoja"))
    uno["nombre"] = uno["nombre"].str.replace(cfg["prefijo_nivel_1"], "", regex=False)
    en = gpd.sjoin(hoja[["geometry"]].set_geometry(hoja.representative_point()), uno[["nombre", "geometry"]], predicate="within")
    hoja["n1"] = en[~en.index.duplicated()]["nombre"]
    con_tilde = {norma(n): n for n in uno["nombre"]}, {(norma(d), norma(n)): n for d, n in zip(hoja["n1"], hoja["nombre"])}

    ultimo, arbol = len(p["niveles"]), {}
    for _, f in t.sort_values([f"ADM{k + 1}_PCODE" for k in range(ultimo)]).iterrows():
        nombres = [f[f"ADM{k + 1}_ES"].strip() for k in range(ultimo)]
        nombres[0] = con_tilde[0].get(norma(nombres[0]), nombres[0])
        nombres[-1] = con_tilde[1].get((norma(nombres[0]), norma(nombres[-1])), nombres[-1])
        rama = arbol
        for n in nombres[:-2]:
            rama = rama.setdefault(n, {})
        rama.setdefault(nombres[-2], []).append(nombres[-1])
    p["territorio"] = arbol

    oficiales = {(norma(d), norma(n)): (d, n) for d, n in zip(t["ADM1_ES"], t[f"ADM{ultimo}_ES"])}
    resueltos = {tuple(norma(x) for x in k.split("|")): v for k, v in cfg["alias"].items()}
    sueltos = [(d if isinstance(d, str) else "", n) for d, n in zip(hoja["n1"], hoja["nombre"]) if (norma(d), norma(n)) not in oficiales and (norma(d), norma(n)) not in resueltos]
    mapa = {(norma(d), norma(n)) for d, n in zip(hoja["n1"], hoja["nombre"])}
    sin_poligono = [v for k, v in oficiales.items() if k not in mapa and ruta(p["codigo"], *v) not in resueltos.values()]
    (PAISES / f"{p['codigo']}.json").write_text(json.dumps(p, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{p['nombre']}: {len(arbol)} territorios de nivel 1 y {len(oficiales)} del último nivel; {len(hoja)} polígonos en el mapa")
    print("Polígonos por revisar («nivel 1 donde cae|nombre en el mapa»):", [f"{d}|{n}" for d, n in sueltos] or "ninguno")
    print("Territorios oficiales sin polígono:", [" › ".join(v) for v in sin_poligono] or "ninguno")


if __name__ == "__main__":
    main()
