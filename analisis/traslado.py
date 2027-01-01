"""Cuánto hay que recorrer para llegar a practicar, y dónde ayudaría más una cancha nueva.

  python analisis/traslado.py analisis/datos --salida datos/analisis

Escribe en datos/analisis/<pais>/:
  traslado.json          por celda: metros a pie por calle al espacio más cercano, metros y minutos en carro a la sede
                         municipal o mayor, a la nacional o departamental y a la instalación del INDES más cercanas,
                         y porcentaje de hogares sin carro ni moto del municipio (censo)
  accesos.json           por dónde se entra a cada espacio desde la red, para que el servidor trace rutas
  gente.json             personas que entran a la red por cada nodo, para contar a quién alcanza un punto
  paradas.json           paradas de bus que alguien mapeó en OpenStreetMap (incompleto; no dice qué rutas pasan)
  traslado_resumen.json  promedios, mediana y percentil 90 por departamento y municipio; zonas propuestas

SUPUESTOS: velocidades por tipo de vía y sin tráfico (red.py). El tráfico y los buses van aparte, en movilidad.py.
"""
import argparse
import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree

from comun import GRUPOS, RADIOS, capacidad, cerrados, cuadricula, cuantil, departamentos, escribir, escribir_celdas, instalaciones, leer_censo, oferta, otra_clasificacion, poblacion, sedes_por_nivel
from red import A_PIE_KMH, cargar

ZONAS, ZONAS_DEP, CANDIDATAS, CANDIDATAS_DEP = 15, 8, 500, 20
GENTE_DUDOSA = 3  # con más del triple de personas por edificio que el promedio del país, la página pide confirmar cuánta gente vive en una zona
MISMA_ZONA_M = 2000  # dos formas de calcular coinciden si sus zonas quedan a esta distancia o menos


def elegir_zonas(alcance, sin, n):
    """Cobertura máxima, paso a paso: cada zona suma solo a quienes las anteriores no cubrieron."""
    faltan, elegidas = sin.copy(), []
    for _ in range(n):
        gana = alcance @ faltan
        k = int(np.argmax(gana))
        if gana[k] < 1:
            break
        elegidas.append((k, float(gana[k])))
        faltan[alcance[k].indices] = 0
    return elegidas


def caso_a_mano():
    """Tres zonas: la segunda se solapa con la primera, así que la tercera, más chica, va antes."""
    alcance = csr_matrix(np.array([[1, 1, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]], float))
    assert elegir_zonas(alcance, np.array([50., 60., 40., 9.]), 3) == [(0, 110.0), (2, 40.0)]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--capas", type=Path, default=Path("public/datos"))
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    a = ap.parse_args()
    caso_a_mano()
    pais = a.pais.lower()
    destino = a.salida / pais

    dep, utm = departamentos(a.datos, pais)
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    c, _ = poblacion(a.datos, pais, dep, utm, censo)
    hab, xy = c.hab.to_numpy(), c[["x", "y"]].to_numpy()
    nombres = sorted(censo["departamento"].unique())
    claves, base, ll = cuadricula(c, utm, nombres)
    red = cargar(a.datos, pais)
    e, mayores, indes = oferta(a.capas, pais, utm)[0], sedes_por_nivel(a.capas, pais, utm), instalaciones(pais, utm)
    dibujos = dict(zip(mayores["id"], mayores.geometry))
    indes["punto"], indes["geometry"] = indes.geometry, [dibujos.get(n, p) for n, p in zip(indes["numero"], indes.geometry)]  # se entra por la orilla del predio, si está dibujado
    # «Municipal» incluye las de nivel mayor: a quien le queda más cerca una sede nacional no le falta una municipal
    lejos = {"municipal": mayores, "nacional": mayores[mayores["nivel"] == 3], "indes": indes}
    nacionales, lejos = lejos["nacional"]["id"], {k: x for k, x in lejos.items() if len(x)}  # sin lista nacional no hay esa distancia

    # ── Distancias por celda de 100 m ───────────────────────────────────────
    casa, casa_c = red.enganchar(xy, "pie"), red.enganchar(xy, "carro")
    v, recta = {}, {}
    for g, grupo in GRUPOS.items():
        s = np.array([capacidad(f, grupo) > 0 for _, f in e.iterrows()])
        v[f"pie-{g}"] = red.al_mas_cercano(red.entradas(e.geometry[s], "pie"), "pie")[casa[0]] + casa[1]
        centro = e.geometry[s].representative_point()
        recta[f"pie-{g}"] = cKDTree(np.c_[centro.x, centro.y]).query(xy)[0]

    def en_carro(lugares):
        entrada = red.entradas(lugares.geometry, "carro")
        return (red.al_mas_cercano(entrada, "carro_m")[casa_c[0]] + casa_c[1], red.al_mas_cercano(entrada, "carro")[casa_c[0]] + casa_c[1] / (A_PIE_KMH * 1000 / 60))
    for k, lugares in lejos.items():
        v[f"{k}-m"], v[f"{k}-min"] = en_carro(lugares)
        centro = gpd.GeoSeries(lugares["punto"], crs=utm)
        recta[f"{k}-m"] = cKDTree(np.c_[centro.x, centro.y]).query(xy)[0]
    v = {k: np.where(np.isfinite(x), x, np.nan) for k, x in v.items()}  # islas sin espacio propio: no hay ruta, no es cero

    veh = censo.groupby("muni")[["hogares_responden_vehiculo", "hogares_sin_auto_ni_moto"]].sum(min_count=1)
    sin_veh = 100 * veh.iloc[:, 1] / veh.iloc[:, 0]

    def por_celda(x):
        ok = np.isfinite(x)
        h = pd.Series(np.where(ok, hab, 0)).groupby(claves).sum()
        return (pd.Series(np.where(ok, x, 0) * hab).groupby(claves).sum() / h.where(h > 0)).to_numpy()
    columnas = {k: por_celda(x).round(1 if k.endswith("-min") else -1) for k, x in v.items()}
    columnas["sin-vehiculo"] = por_celda(c.muni.map(sin_veh).to_numpy()).round(1)
    escribir_celdas(destino / "traslado.json", base, ll, nombres, columnas)

    todos = {**dict(zip(e["id"], e.geometry)), **dict(zip(indes["numero"], indes.geometry)), **dict(zip(mayores["id"], mayores.geometry))}
    def accesos(modo):
        lista = [[] for _ in todos]
        for p, n, m in zip(*red.entradas(list(todos.values()), modo)):
            lista[p] += [int(n), round(m)]
        return lista
    # A cuántas personas les toca cada nodo de la red y a cuántos metros viven de él, en promedio
    nodo = pd.DataFrame({"n": casa[0], "h": hab, "m": casa[1] * hab}).groupby("n").sum()
    nodo = nodo[nodo.h >= 0.05]
    escribir(destino / "gente.json", {"nodos": np.diff(nodo.index.to_numpy(), prepend=0).tolist(), "decimas": np.round(nodo.h * 10).astype(int).tolist(), "metros": np.round(nodo.m / nodo.h).astype(int).tolist()})
    # Para qué destinos sirve cada lugar, sumados: 1 municipal o mayor, 2 nacional o departamental, 4 instalación del INDES
    tipo = {k: sum(b for b, l in ((1, mayores["id"]), (2, nacionales), (4, indes["numero"])) if k in set(l)) for k in {*mayores["id"], *indes["numero"]}}
    escribir(destino / "accesos.json", {k: [p, q, tipo.get(k, 0)] for k, p, q in zip(todos, accesos("pie"), accesos("carro"))})
    par = gpd.read_file(a.datos / f"{pais}_overture.gpkg", layer="paradas_bus")
    p = par.representative_point()
    escribir(destino / "paradas.json", [[round(q.y, 5), round(q.x, 5), int(k == "bus_station"), n if isinstance(n, str) else None] for q, k, n in zip(p, par["class"], par["nombre"])])

    # ── Promedios por territorio ────────────────────────────────────────────
    def medir(sel, filas):
        m = {"habitantes": int(round(hab[sel].sum()))}
        for k, x in v.items():
            ok = sel & np.isfinite(x)
            d = 1 if k.endswith("-min") else None
            if not ok.any():  # una isla entera sin ninguno: no hay distancia que promediar
                m[k] = {"media": None, "mediana": None, "p90": None, "sin_ruta": m["habitantes"]}
                continue
            m[k] = {"media": round(float(np.average(x[ok], weights=hab[ok])), d), "mediana": round(cuantil(x[ok], hab[ok], .5), d),
                    "p90": round(cuantil(x[ok], hab[ok], .9), d), "sin_ruta": int(round(hab[sel & ~np.isfinite(x)].sum()))}
            if k in recta:
                m[k]["recta_media"] = round(float(np.average(recta[k][ok], weights=hab[ok])))
                for km in (1, 2, 5) if k.startswith("pie") else (5, 10, 20):
                    m[k][f"pct_mas_{km}km"] = round(100 * float(hab[ok & (x > km * 1000)].sum() / hab[ok].sum()), 1)
        f = filas.sum(numeric_only=True, min_count=1)
        hay = lambda x, d=None: None if pd.isna(x) else round(float(x), d)  # lo que la fuente del país no trae es «sin dato»
        return m | {"pct_hogares_sin_vehiculo": hay(100 * f.hogares_sin_auto_ni_moto / f.hogares_responden_vehiculo, 1), "pct_rural": hay(100 * f.rural / f.habitantes, 1),
                    "camina_con_mucha_dificultad": hay(f.camina_con_mucha_dificultad), "edad_5_24": int(f.edad_5_14 + f.edad_15_24), "ocupados": hay(f.ocupados),
                    "pct_trabaja_en_otro_distrito": hay(100 * f.trabaja_en_otro_distrito / f.ocupados, 1)}
    d_, m_ = c.dep.to_numpy(), c.muni.to_numpy()
    ficha = censo.groupby("muni").agg(nombre=("municipio", "first"), departamento=("departamento", "first"))
    salida = {"municipales": int((mayores["nivel"] == 2).sum()), "nacionales": len(nacionales), "indes": len(indes), "vias_km": round(float(red.largo.sum()) / 1000), "total": medir(np.ones(len(hab), bool), censo),
              "departamentos": {n: medir(d_ == n, censo[censo["departamento"] == n]) for n in nombres},
              "municipios": {k: {**f.to_dict(), **medir(m_ == k, censo[censo["muni"] == k])} for k, f in ficha.iterrows()}}

    # ── ¿Cuánto depende la distancia de cómo se clasificó? ──────────────────
    salida["variantes"] = {}
    for k, lugares in otra_clasificacion(mayores, e).items():
        if k not in lejos:
            continue
        x = dict(zip(("m", "min"), en_carro(lugares)))
        salida["variantes"][k] = {"lugares": len(lugares), "regla_m": salida["total"][f"{k}-m"]["media"], **{u: {"media": round(float(np.average(q[ok], weights=hab[ok])), 1 if u == "min" else None), "mediana": round(cuantil(q[ok], hab[ok], .5), 1 if u == "min" else None)}
                                                              for u, q in x.items() for ok in [np.isfinite(q)]}}

    # ── Zonas donde más gente dejaría de estar sin espacio ──────────────────
    pt, arbol = pd.DataFrame({"kx": c.cx // 5, "ky": c.cy // 5, "x": c.x * hab, "y": c.y * hab, "hab": hab}), cKDTree(xy)
    q = pt.groupby(["kx", "ky"]).sum()
    q = q[q.hab >= 20]
    cxy = np.c_[q.x / q.hab, q.y / q.hab]
    dep_c = d_[arbol.query(cxy)[1]]
    vecinos = {r: arbol.query_ball_point(cxy, r * 1000) for r in RADIOS}
    propuesta = {}
    for g in GRUPOS:
        for r in RADIOS:
            sin = np.where(v[f"pie-{g}"] <= r * 1000, 0, hab)
            cerca = np.array([sin[n].sum() for n in vecinos[r]])
            # Una candidata por kilómetro cuadrado: vecinas casi iguales no aportan
            km = pd.Series(cerca).groupby([cxy[:, 0] // 1000, cxy[:, 1] // 1000]).idxmax().to_numpy()
            km = km[np.argsort(-cerca[km])]
            propuesta[g, r] = (sin, np.unique(np.concatenate([km[:CANDIDATAS], *(km[dep_c[km] == n][:CANDIDATAS_DEP] for n in nombres)])))
    todas = np.unique(np.concatenate([k for _, k in propuesta.values()]))
    lugar = {k: n for n, k in enumerate(todas)}
    i, j, m = red.pares(casa, (np.arange(len(todas)), *red.enganchar(cxy[todas], "pie")), max(RADIOS) * 1000)
    grados = pd.DataFrame(cxy[todas], columns=["x", "y"])
    g_ll = gpd.GeoSeries(gpd.points_from_xy(grados.x, grados.y), crs=utm).to_crs(4326)
    cercana = arbol.query(cxy[todas])[1]
    ce = cerrados(a.capas, pais, utm)
    # ¿Salen las mismas zonas si se cuenta a otra gente? Total, jóvenes de 15 a 24 y personas en hogares sin carro ni moto
    joven, _ = poblacion(a.datos, pais, dep, utm, censo, "youth_15_24", "edad_15_24")
    jovenes = c[["cx", "cy", "muni", "dep"]].merge(joven[["cx", "cy", "muni", "dep", "hab"]], how="left", on=["cx", "cy", "muni", "dep"])["hab"].fillna(0).to_numpy()
    assert jovenes.sum() > 0.99 * censo["edad_15_24"].sum(), "se perdieron jóvenes al cruzar las cuadrículas"
    publicos = {"todos": hab, "jovenes": jovenes, "sin_vehiculo": hab * c.muni.map(sin_veh).to_numpy() / 100}
    publicos = {k: h for k, h in publicos.items() if not np.isnan(h).any()}
    alcances = {r: csr_matrix((np.ones((m <= r * 1000).sum()), (j[m <= r * 1000], i[m <= r * 1000])), shape=(len(todas), len(hab))) for r in RADIOS}
    por_verificar = json.loads((destino / "candidatos.json").read_text(encoding="utf-8"))
    pv = gpd.GeoSeries(gpd.points_from_xy([x["lng"] for x in por_verificar], [x["lat"] for x in por_verificar]), crs=4326).to_crs(utm)
    pv = cKDTree(np.c_[pv.x, pv.y])
    casas = pd.read_parquet(a.datos / f"{pais}_edificios.parquet")
    arbol_casas, arbol_gente = cKDTree(np.c_[casas.cx, casas.cy] * 100 + 50), cKDTree(xy)

    def por_casa(q):
        return hab[arbol_gente.query_ball_point(cxy[todas[q]], 1000)].sum() / max(casas["edificios"].to_numpy()[arbol_casas.query_ball_point(cxy[todas[q]], 1000)].sum(), 1)
    normal = hab.sum() / casas["edificios"].sum()
    versiones = {}  # (deporte, territorio) → para cada forma de calcular, dónde caen sus zonas

    def formas(g, terr):
        if (g, terr) not in versiones:
            versiones[g, terr] = []
            for r in RADIOS:
                sin, cand = propuesta[g, r]
                propias = np.array([lugar[k] for k in cand if terr is None or dep_c[k] == terr], int)
                versiones[g, terr] += [cxy[todas[propias[[k for k, _ in elegir_zonas(alcances[r][propias], np.where(sin > 0, h, 0), ZONAS if terr is None else ZONAS_DEP)]]]] for h in publicos.values()] if len(propias) else []
        return versiones[g, terr]
    salida["zonas"] = {}
    for (g, r), (sin, cand) in propuesta.items():
        alcance = alcances[r]
        c_ = ce.representative_point()[np.array([capacidad(f, GRUPOS[g]) > 0 for _, f in ce.iterrows()])]
        privados = cKDTree(np.c_[c_.x, c_.y])

        def lista(propias, n, terr=None):
            elegidas = elegir_zonas(alcance[propias], sin, n)
            return [{"lat": round(g_ll[q].y, 4), "lng": round(g_ll[q].x, 4), "gana": int(round(x)), "pct": round(100 * x / sin.sum(), 2),
                     "municipio": ficha.loc[m_[cercana[q]], "nombre"], "departamento": d_[cercana[q]],
                     "privados_cerca": len(privados.query_ball_point(cxy[todas[q]], r * 1000)), "por_verificar_cerca": len(pv.query_ball_point(cxy[todas[q]], r * 1000)),
                     "gente_dudosa": bool(por_casa(q) > GENTE_DUDOSA * normal), "coinciden": sum(bool(len(v) and np.hypot(*(v - cxy[todas[q]]).T).min() <= MISMA_ZONA_M) for v in formas(g, terr))}
                    for k, x in elegidas for q in [propias[k]]]
        indices = np.array([lugar[k] for k in cand])
        salida["zonas"].setdefault(g, {})[str(r)] = {"pais": lista(indices, ZONAS), **{n: lista(indices[dep_c[cand] == n], ZONAS_DEP, n) for n in nombres if (dep_c[cand] == n).any()}}

    escribir(destino / "traslado_resumen.json", salida)

    t = salida["total"]
    for k in v:
        print(k, t[k])
    print("sin vehículo", t["pct_hogares_sin_vehiculo"], "· municipales", salida["municipales"], "· nacionales", salida["nacionales"])
    print("con la otra forma de clasificar:", salida["variantes"])
    print("por calle contra línea recta:", {n: {k: round(x[f"{k}-m"]["media"] / x[f"{k}-m"]["recta_media"], 2) for k in lejos if x[f"{k}-m"]["media"]} for n, x in [("país", t), *salida["departamentos"].items()]})
    print("municipios, metros a pie (media):", sorted(((x["pie-todos"]["media"], x["nombre"]) for x in salida["municipios"].values() if x["pie-todos"]["media"]))[::6])
    dudosas = {(z["municipio"], z["lat"], z["lng"]) for x in salida["zonas"].values() for y in x.values() for l in y.values() for z in l if z["gente_dudosa"]}
    print("zonas con muchas personas por edificio:", sorted(dudosas))
    print("zonas todos 2 km:", [(z["municipio"], z["gana"], z["privados_cerca"], z["por_verificar_cerca"], f"{z['coinciden']} de {len(publicos) * len(RADIOS)}") for z in salida["zonas"]["todos"]["2"]["pais"]])
    print("KB:", {x.name: x.stat().st_size // 1024 for x in sorted(destino.iterdir())})


if __name__ == "__main__":
    main()
