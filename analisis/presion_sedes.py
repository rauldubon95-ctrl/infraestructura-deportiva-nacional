"""Presión de población en los niveles municipal y nacional, por la red de calles y en carro.

  python analisis/presion_sedes.py analisis/datos --salida datos/analisis

Escribe en datos/analisis/<pais>/:
  presion_sedes.json  personas por sede y por territorio, con tres radios, y qué conclusión resiste
  celdas_sedes.json   sedes por cada 100,000 habitantes al alcance de cada celda; cero es «ninguna a su alcance»

Es el mismo modelo de presion.py. Cambia la oferta: aquí cada lugar es una sede entera y no una cancha. «Municipal» incluye las
sedes de nivel mayor, igual que en las distancias.

SUPUESTOS, no mediciones: los radios (METODOLOGIA.md) y que cada sede cuenta igual, porque ninguna fuente dice el aforo, las horas
ni si presta la cancha. Por eso todo se calcula de 32 formas: cuatro alcances (los tres radios y uno variable, donde quien no tiene nada
cerca viaja más), con y sin decaimiento por distancia, dos maneras de contar lo que ofrece una sede (igual, o según los jugadores que caben
en lo que está dibujado) y dos criterios de qué es una sede (la regla, y la contraria de otra_clasificacion()).
El alcance variable y la curva se agregaron al leer completos a McGrail (2012) y a Chen y Jia (2019): eran decisiones sin probar.
Un territorio se señala solo si en todas se aparta del promedio del país hacia el mismo lado, y más de 5 % (MARGEN en presion.py, también supuesto).
"""
import argparse
from itertools import product
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.stats import spearmanr

from comun import cuadricula, departamentos, escribir, escribir_celdas, leer_censo, oferta, otra_clasificacion, poblacion, sedes_por_nivel
from presion import caso_a_mano, decaimiento, en_recta, firme, modelo, radio_variable, sin_decaimiento
from red import CLASES, IDA, VUELTA, Red, cargar

RADIOS_SEDE = {"municipal": (5, 10, 15), "nacional": (25, 50, 75)}  # km por calle
CURVAS = {"gauss": decaimiento, "plana": sin_decaimiento}
VARIABLE = "variable"


def caben(sedes):
    """Jugadores a la vez en cada sede. Las que no están dibujadas toman la mediana de las demás: es un supuesto."""
    j = pd.to_numeric(sedes["jugadores"])
    assert (j.dropna() > 0).all() and j.nunique() > 3, "hay sedes dibujadas sin capacidad"
    return j.fillna(j.median()).to_numpy(float)


def una_sola_via():
    """De la casa a la sede hay 1 km en una sola vía; de regreso son 3. Lo que cuenta es la ida."""
    xy = np.array([[0., 0.], [1000., 0.], [500., 1400.]])
    r = Red(xy, np.array([0, 1, 2]), np.array([1, 2, 0]), np.array([1000., 1500., 1500.]), np.full(3, CLASES.index("primary"), np.uint8), np.array([IDA, IDA | VUELTA, IDA | VUELTA], np.uint8))
    sede = lambda nodo: (np.array([0]), np.array([nodo]), np.array([0.]))
    casa = lambda nodo: (np.array([nodo]), np.array([0.]))
    assert np.allclose(r.pares(casa(0), sede(1), 9000, "carro_m")[2], 1000) and np.allclose(r.pares(casa(1), sede(0), 9000, "carro_m")[2], 3000)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--capas", type=Path, default=Path("public/datos"))
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    a = ap.parse_args()
    caso_a_mano()
    una_sola_via()
    pais = a.pais.lower()
    destino = a.salida / pais

    dep, utm = departamentos(a.datos, pais)
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    c, _ = poblacion(a.datos, pais, dep, utm, censo)
    hab, xy = c.hab.to_numpy(), c[["x", "y"]].to_numpy()
    nombres = sorted(censo["departamento"].unique())
    claves, base, ll = cuadricula(c, utm, nombres)
    red = cargar(a.datos, pais)
    casa = red.enganchar(xy, "carro")
    e, mayores = oferta(a.capas, pais, utm)[0], sedes_por_nivel(a.capas, pais, utm)
    criterios = {"regla": {"municipal": mayores, "nacional": mayores[mayores["nivel"] == 3].reset_index(drop=True)}, "contrario": otra_clasificacion(mayores, e)}

    d_, m_ = c.dep.to_numpy(), c.muni.to_numpy()
    ficha = censo.groupby("muni").agg(nombre=("municipio", "first"), departamento=("departamento", "first"))
    zonas = {"departamentos": pd.Categorical(d_, nombres), "municipios": pd.Categorical(m_, list(ficha.index))}
    gente = {t: np.bincount(z.codes, hab, len(z.categories)) for t, z in zonas.items()}

    salida, columnas = {}, {}
    for nivel, radios in RADIOS_SEDE.items():
        if not all(len(x[nivel]) for x in criterios.values()):
            print(f"── {nivel}: el país no tiene lista de sedes de este nivel; no se calcula")
            continue
        tope, por_hab, dependen, comparar = max(radios) * 1000, {}, {}, {}
        for criterio, sedes in ((k, x[nivel]) for k, x in criterios.items()):
            entrada = red.entradas(sedes.geometry, "carro")
            pares = red.pares(casa, entrada, tope, "carro_m")
            # La más cercana de estas parejas tiene que ser la misma distancia que publica traslado.py
            cerca = red.al_mas_cercano(entrada, "carro_m")[casa[0]] + casa[1]
            minimo = np.full(len(hab), np.inf)
            np.minimum.at(minimo, pares[0], pares[2])
            assert np.allclose(minimo[cerca <= tope], cerca[cerca <= tope]) and np.isinf(minimo[cerca > tope]).all(), "las parejas no cuadran con la distancia al más cercano"
            alcances = {**{r: r * 1000 for r in radios}, VARIABLE: radio_variable(pares, len(hab), [r * 1000 for r in radios])}
            for (capacidad, cap), (r, metros), (curva, peso) in product((("igual", np.ones(len(sedes))), ("tamano", caben(sedes))), alcances.items(), CURVAS.items()):
                k = criterio, capacidad, r, curva
                dependen[k], v = modelo(pares, hab, cap, metros, peso)
                por_hab[k] = v * len(sedes) / cap.sum()  # en sedes equivalentes: las dos maneras de contar suman lo mismo
            if criterio == "regla":
                punto = sedes["punto"]
                recta = en_recta(xy, np.array([[p.x, p.y] for p in punto]), tope)
                uno = np.ones(len(sedes))
                comparar = {"en línea recta": {r: modelo(recta, hab, uno, r * 1000)[1] for r in radios}, "según el tamaño de la sede": {r: por_hab["regla", "tamano", r, "gauss"] for r in radios}}

        formas, base_ = list(por_hab), {r: por_hab["regla", "igual", r, "gauss"] for r in (*radios, VARIABLE)}
        assert len(formas) == 32
        toca = lambda v, t: np.bincount(zonas[t].codes, v * hab, len(gente[t]))         # sedes equivalentes que le tocan a cada territorio
        todos = {k: float((por_hab[k] * hab).sum() / hab.sum()) for k in formas}
        posicion = {t: np.array([toca(por_hab[k], t) / gente[t] / todos[k] for k in formas]) for t in zonas}  # sedes por persona, entre las del país

        def medir(sel):
            """`toca` son sedes equivalentes; `personas_por_sede` es None si nadie del territorio tiene una a su alcance."""
            m = {"habitantes": int(round(hab[sel].sum())), "km": {}}
            for r in radios:
                v = base_[r]
                t = float((v * hab)[sel].sum())
                m["km"][str(r)] = {"sin_sede": int(round(hab[sel & (v == 0)].sum())), "pct_sin_sede": round(100 * float(hab[sel & (v == 0)].sum() / hab[sel].sum()), 1), "toca": round(t, 2), "personas_por_sede": int(round(hab[sel].sum() / t)) if t > 0.005 else None}
            return m
        sedes = criterios["regla"][nivel]
        serie = lambda v: toca(v, "departamentos") / gente["departamentos"]
        rho = lambda x, y: round(float(spearmanr(serie(x), serie(y))[0]), 2)
        def gente_por_sede(t, k):
            """Personas por sede, entre las del país. Sin ninguna a su alcance no tiene límite."""
            with np.errstate(divide="ignore"):
                return firme(1 / posicion[t][:, k])
        p_ll = sedes.set_geometry("punto", crs=utm)["punto"].to_crs(4326)
        salida[nivel] = {
            "radios_km": radios, "formas": len(formas), "sedes": len(sedes), "sin_tamano": int(pd.to_numeric(sedes["jugadores"]).isna().sum()), "sedes_contrario": len(criterios["contrario"][nivel]),
            "total": medir(np.ones(len(hab), bool)),
            "departamentos": {n: {**medir(d_ == n), **gente_por_sede("departamentos", k)} for k, n in enumerate(nombres)},
            "municipios": {q: {**f.to_dict(), **medir(m_ == q), **gente_por_sede("municipios", k)} for k, (q, f) in enumerate(ficha.iterrows())},
            "lista": [{"id": s["id"], "nombre": s["nombre"], "departamento": s["departamento"], "nivel": int(s["nivel"]), "indes": bool(s["indes"]), "lat": round(q.y, 5), "lng": round(q.x, 5),
                       "jugadores": None if pd.isna(s["jugadores"]) else int(s["jugadores"]), "dependen": [int(round(dependen["regla", "igual", r, "gauss"][k])) for r in radios]} for k, ((_, s), q) in enumerate(zip(sedes.iterrows(), p_ll))],
            "concordancia": {**{f"{x} y {y} km": rho(base_[x], base_[y]) for x, y in ((radios[0], radios[1]), (radios[1], radios[2]), (radios[0], radios[2]))},
                             "criterio contrario": {str(r): rho(base_[r], por_hab["contrario", "igual", r, "gauss"]) for r in radios},
                             "alcance variable": {str(r): rho(base_[r], base_[VARIABLE]) for r in radios},
                             "sin decaimiento": {str(r): rho(base_[r], por_hab["regla", "igual", r, "plana"]) for r in radios},
                             **{n: {str(r): rho(base_[r], x[r]) for r in radios} for n, x in comparar.items()}}}
        for r in radios:
            celda = ((base_[r] * c["hab"]).groupby(claves).sum() / base * 1e5).to_numpy()
            columnas[f"{nivel}-{r}"] = np.where(celda > 0, np.maximum(celda.round(2), 0.01), 0)  # lo muy bajo no se redondea a cero: cero es «ninguna»

        s = salida[nivel]
        print(f"── {nivel}: {s['sedes']} sedes ({s["sin_tamano"]} sin tamaño conocido) · criterio contrario {s['sedes_contrario']}")
        for r in radios:
            t = s["total"]["km"][str(r)]
            q = sorted(x["dependen"][radios.index(r)] for x in s["lista"])
            print(f"{r} km: sin ninguna {t['pct_sin_sede']} % ({t['sin_sede']:,}) · {t['personas_por_sede']:,} personas por sede · por sede, de {q[0]:,} a {q[-1]:,}, mediana {q[len(q) // 2]:,}")
        print("concordancia entre departamentos:", s["concordancia"])
        for t in zonas:
            print(t, {n: [x.get("nombre", k) for k, x in s[t].items() if x["lado"] == v] for v, n in ((1, "más gente por sede en todas"), (-1, "menos en todas"))}, "· depende:", sum(x["lado"] == 0 for x in s[t].values()))
        print({n: ([x["km"][str(r)]["personas_por_sede"] for r in radios], x["mas"], x["menos"]) for n, x in s["departamentos"].items()})
        print("con más gente a cargo:", [(x["nombre"], x["departamento"], x["dependen"]) for x in sorted(s["lista"], key=lambda x: -x["dependen"][1])[:6]])

    escribir(destino / "presion_sedes.json", salida)
    escribir_celdas(destino / "celdas_sedes.json", base, ll, nombres, columnas)
    print("KB:", {n: (destino / n).stat().st_size // 1024 for n in ("presion_sedes.json", "celdas_sedes.json")})


if __name__ == "__main__":
    main()
