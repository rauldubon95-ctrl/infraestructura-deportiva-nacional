"""Población oficial de un país sin censo propio en el repositorio: su proyección, por territorio y edad, tomada de HDX.

  python analisis/poblacion_oficial.py analisis/datos --pais HN

Escribe <datos>/<pais>_distritos.csv con las columnas que usa todo lo demás (las del censo de El Salvador que la proyección trae).
No se versiona: se vuelve a bajar. Es una PROYECCIÓN, no un conteo. Hogares, vehículos, zona rural y lugar de trabajo no vienen: quedan sin dato.

El código se arma con los oficiales de cada nivel, dos cifras por nivel: los dos primeros dígitos son el nivel 1 y los cuatro primeros el nivel 2.
"""
import argparse
from pathlib import Path

import pandas as pd

from comun import COLUMNAS, cargar_pais, hdx, norma, territorios

EDADES = {"edad_0_4": (0, 4), "edad_5_14": (5, 14), "edad_15_24": (15, 24), "edad_25_44": (25, 44), "edad_45_64": (45, 64), "edad_65_mas": (65, 200)}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", required=True)
    a = ap.parse_args()
    p = cargar_pais(a.pais)
    ultimo, cfg = len(p["niveles"]), p["proyeccion"]
    t = pd.read_csv(hdx(a.datos, cfg["conjunto"], cfg["hojas"]))
    t = t[t["T_TL"] > 0].reset_index(drop=True)
    # El nombre, como está escrito en el catálogo; lo que no esté ahí es un error, no se adivina
    hojas = {tuple(c.split(".")[1:]): c for c, nivel, _, _ in territorios(p) if nivel == ultimo}
    propio = {c: n for c, _, _, n in territorios(p)}
    filas = []
    for _, f in t.iterrows():
        clave = tuple(norma(f[f"ADM{k + 1}_ES"]).replace(" ", "-") for k in range(ultimo))
        assert clave in hojas, f"«{' › '.join(clave)}» no está en el catálogo de {p['nombre']}"
        codigo, antes = "", f["ADM0_PCODE"]
        for k in range(ultimo):
            parte = f[f"ADM{k + 1}_PCODE"].removeprefix(antes)
            assert parte.isdigit() and len(parte) <= 2, f"código oficial inesperado: {f[f'ADM{k + 1}_PCODE']}"
            codigo, antes = codigo + parte.zfill(2), f[f"ADM{k + 1}_PCODE"]
        partes = hojas[clave].split(".")
        nombres = [propio[".".join(partes[:k + 2])] for k in range(ultimo)]
        filas.append({"codigo": codigo, **dict(zip(COLUMNAS, nombres + nombres[-1:] * (len(COLUMNAS) - ultimo))), "habitantes": f["T_TL"], "hombres": f["M_TL"], "mujeres": f["F_TL"],
                      **{k: sum(int(f[c]) for c in t.columns if c.startswith("T_") and c[2:4].isdigit() and de <= int(c[2:4]) <= a_) for k, (de, a_) in EDADES.items()}})
    d = pd.DataFrame(filas).sort_values("codigo")
    assert d["codigo"].is_unique and len(d) == len(hojas), "faltan o sobran territorios"
    assert (d[list(EDADES)].sum(axis=1) == d["habitantes"]).all() and (d["hombres"] + d["mujeres"] == d["habitantes"]).all(), "las edades o los sexos no suman el total"
    d.to_csv(a.datos / f"{p['codigo']}_distritos.csv", index=False)
    print(f"{p['nombre']}: {d['habitantes'].sum():,} personas en {len(d)} territorios de nivel {ultimo} · {cfg['fuente']}")


if __name__ == "__main__":
    main()
