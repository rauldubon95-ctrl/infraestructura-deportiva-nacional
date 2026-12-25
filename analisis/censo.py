"""Resume por distrito las bases públicas del Censo 2024 (BCR), sin sacar datos de personas.

  python analisis/censo.py Bases-Finales-CPV2024SV-CSV.zip TAB_POB_1.xlsx --salida datos/censo

Escribe en datos/censo/:
  sv_distritos.csv   población por edad y sexo, área, hogares sin vehículo, limitación para caminar y lugar de trabajo
  sv_trabajo.csv     personas que trabajan en otro distrito, por origen y destino

Las bases traen un registro por persona. NO se versionan ni se copian al repositorio: de aquí solo sale el
conteo por distrito. Los flujos de menos de MINIMO personas se juntan en «otros» para no señalar a nadie.
Cada distrito se compara con el tabulado oficial; si uno no coincide, el programa se detiene.
"""
import argparse
import zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pandas as pd
import pyarrow as pa
import pyarrow.csv as pv

MINIMO = 10
EDADES = [(0, 4), (5, 14), (15, 24), (25, 44), (45, 64), (65, 200)]
CLAVE = ["DEPTO", "MUNIC", "DISTO"]


def leer(zip_, contiene, columnas):
    """Lee por bloques solo las columnas pedidas. Los blancos del archivo son «sin dato»."""
    with zipfile.ZipFile(zip_) as z:
        nombre = next(n for n in z.namelist() if contiene in n and n.endswith(".csv"))
        with z.open(nombre) as f:
            lector = pv.open_csv(f, read_options=pv.ReadOptions(block_size=1 << 25),
                                 convert_options=pv.ConvertOptions(include_columns=columnas, column_types={c: pa.string() for c in columnas}))
            for bloque in lector:
                d = bloque.to_pandas()
                yield d.apply(lambda s: pd.to_numeric(s.str.strip(), errors="coerce"))


def codigo(d):
    return (d["DEPTO"] * 10000 + d["MUNIC"] * 100 + d["DISTO"]).astype(int)


def personas(zip_):
    suma, flujo = [], []
    for d in leer(zip_, "Población", [*CLAVE, "P02_2_SEXO", "P02_3_EDAD", "P13_1_DISCAP_CAMINAR", "PEA_OCUP", "P22_ACTIV_UBI_NEGOCIO",
                                      "P22_1_2_ACTIV_TRAB_OTRO_DISTRITO", "HOGAR_TIPO", "AREA"]):
        d["cod"] = codigo(d)
        t = pd.DataFrame({"cod": d["cod"], "habitantes": 1, "hombres": d["P02_2_SEXO"] == 1, "mujeres": d["P02_2_SEXO"] == 2})
        for a, b in EDADES:
            t[f"edad_{a}_{b}" if b < 200 else f"edad_{a}_mas"] = d["P02_3_EDAD"].between(a, b)
        t["urbana"], t["rural"] = d["AREA"] == 1, d["AREA"] == 2
        t["camina_con_mucha_dificultad"] = d["P13_1_DISCAP_CAMINAR"].isin([3, 4])
        t["ocupados"] = d["PEA_OCUP"] == 1
        destino = d["P22_1_2_ACTIV_TRAB_OTRO_DISTRITO"]
        sale = (d["PEA_OCUP"] == 1) & destino.between(10101, 149998) & (destino != d["cod"])
        t["trabaja_en_otro_distrito"] = sale
        suma.append(t.groupby("cod").sum())
        flujo.append(d[sale].groupby(["cod", "P22_1_2_ACTIV_TRAB_OTRO_DISTRITO"]).size())
    f = pd.concat(flujo).groupby(level=[0, 1]).sum().rename_axis(["origen", "destino"]).rename("personas").reset_index()
    f["destino"] = f["destino"].astype(int)
    return pd.concat(suma).groupby(level=0).sum().astype(int), f


def hogares(zip_):
    suma = []
    for d in leer(zip_, "Hogares", [*CLAVE, "H02_13_HOG_AUTO", "H02_14_HOG_BICICLETA", "H02_15_HOG_MOTOCICLETA", "P01_PERSONAS"]):
        auto, bici, moto = (d[f"H02_{n}"] for n in ("13_HOG_AUTO", "14_HOG_BICICLETA", "15_HOG_MOTOCICLETA"))
        responde = auto.isin([1, 2]) & moto.isin([1, 2])
        sin = responde & (auto == 2) & (moto == 2)
        p = d["P01_PERSONAS"].fillna(0)
        suma.append(pd.DataFrame({"cod": codigo(d), "hogares": 1, "hogares_responden_vehiculo": responde, "hogares_con_auto": responde & (auto == 1),
                                  "hogares_con_moto": responde & (moto == 1), "hogares_con_bicicleta": bici == 1, "hogares_sin_auto_ni_moto": sin,
                                  "personas_responden_vehiculo": p * responde, "personas_sin_auto_ni_moto": p * sin}).groupby("cod").sum())
    return pd.concat(suma).groupby(level=0).sum().astype(int)


def tabulado(xlsx):
    t = pd.read_excel(xlsx, header=None, skiprows=6).iloc[:, 1:8]
    t.columns = ["departamento", "municipio", "distrito", "edad", "total", "hombres", "mujeres"]
    t = t[(t["edad"].astype(str) == "TOTAL") & (t["distrito"] != "TOTAL")].copy()
    n = lambda s: pd.to_numeric(s.astype(str).str.extract(r"^\s*(\d+)")[0], errors="coerce").fillna(0).astype(int)
    t["cod"] = n(t["departamento"]) * 10000 + n(t["municipio"]) * 100 + n(t["distrito"])
    for c in ("departamento", "municipio", "distrito"):
        t[c] = t[c].str.replace(r"^\s*\d+\s*-\s*", "", regex=True).str.strip()
    return t.drop(columns="edad").set_index("cod").astype({"total": int, "hombres": int, "mujeres": int})


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("zip", type=Path)
    ap.add_argument("tabulado", type=Path)
    ap.add_argument("--pais", default="sv")
    ap.add_argument("--salida", type=Path, default=Path("datos/censo"))
    a = ap.parse_args()
    a.salida.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(2) as ex:
        h = ex.submit(hogares, a.zip)
        p, f = ex.submit(personas, a.zip).result()
        h = h.result()
    t = tabulado(a.tabulado)
    # El grupo «No especificado» no tiene distrito: se compara aparte y no entra a la tabla
    con, sin = t[t.index < 150000], t[t.index >= 150000]
    dentro = p[p.index.isin(con.index)]
    difs = {k: int((dentro[v].reindex(con.index) - con[k]).abs().sum()) for k, v in (("total", "habitantes"), ("hombres", "hombres"), ("mujeres", "mujeres"))}
    assert len(con) == 262 and not any(difs.values()), f"no coincide con el tabulado: {len(con)} distritos, {difs}"
    resto = p[~p.index.isin(con.index)]
    assert int(resto["habitantes"].sum()) == int(sin["total"].sum())
    salida = con[["departamento", "municipio", "distrito"]].join(dentro).join(h[h.index.isin(con.index)]).rename_axis("codigo")
    salida.index = salida.index.map("{:06d}".format)
    salida.sort_index().to_csv(a.salida / f"{a.pais}_distritos.csv")

    f = f[f["origen"].isin(con.index)]
    f.loc[~f["destino"].isin(con.index) | (f["personas"] < MINIMO), "destino"] = 0
    f = f.groupby(["origen", "destino"], as_index=False)["personas"].sum()
    f = f[(f["destino"] > 0) | (f["personas"] >= MINIMO)]
    for c in ("origen", "destino"):
        f[c] = f[c].map(lambda x: f"{x:06d}" if x else "otros")
    f.to_csv(a.salida / f"{a.pais}_trabajo.csv", index=False)
    s = salida.select_dtypes("number").sum()
    print(f"262 distritos coinciden con el tabulado · {s.habitantes:,} habitantes + {int(sin['total'].sum()):,} sin distrito = {s.habitantes + int(sin['total'].sum()):,}")
    print("sin distrito:", resto.sum().to_dict())
    print(s.to_dict())
    print(f"hogares sin auto ni moto: {100 * s.hogares_sin_auto_ni_moto / s.hogares_responden_vehiculo:.1f} % · flujos publicados {len(f)}, {f['personas'].sum():,} personas")


if __name__ == "__main__":
    main()
