"""¿La falta de espacios es un patrón o es azar? ¿Y cuánto de esa falta es que nadie los ha dibujado?

  python analisis/patrones.py analisis/datos --salida datos/analisis

Escribe en datos/analisis/<pais>/:
  patrones.json    reparto real contra reparto al azar, por país, departamento y municipio; y cuánto le falta al mapa
  patron.json      por celda: 1 si a su municipio le falta más de lo que daría el azar, -1 si menos, 0 si no se distingue
  candidatos.json  lugares deportivos que conoce otra fuente y no tienen ningún espacio dibujado cerca: por verificar

Azar: los mismos sitios se reparten 1,998 veces en proporción a la gente que vive en cada lugar, y se mide lo mismo
que en la realidad. No se usa el índice de Moran sobre las distancias: dos vecinos comparten la cancha más cercana, así
que «sale» agrupado aunque el reparto sea casual. Se compara por municipio y departamento: antes se probó por bloques de
5 km y no salió ninguno: son 867 comparaciones a la vez y muy pocos sitios en cada una.

Qué es «un sitio» cambia el resultado: seis canchas en un polideportivo son una sola decisión de ubicación, pero no se sabe a qué
distancia deja de serlo. Por eso se simula juntando lo que está a 50, 100 y 250 m, y solo se señala lo que sale igual en los tres casos.

Cuánto le falta al mapa: se compara con Overture Places, que no toma datos de OpenStreetMap. Se probó antes otro
indicador, la proporción de edificios dibujados a mano, y se descartó: no predice si las canchas están dibujadas.
"""
import argparse
import re
from multiprocessing import Pool
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
from scipy.cluster.hierarchy import fcluster, linkage
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from scipy.stats import fisher_exact

from comun import GRUPOS, RADIOS, _espacios, capacidad, cuadricula, departamentos, escribir, escribir_celdas, leer_censo, norma, oferta, poblacion
from red import cargar

VECES, FDR = 666, 0.05  # repeticiones por cada forma de contar sitios
REF_MIN = 8  # con menos lugares de contraste no se juzga qué tan dibujado está un departamento
SITIO_M = (50, 100, 250)  # espacios a menos de esto forman un solo sitio
CERCA_M = (150, 300)  # a qué distancia se da por dibujado un lugar de la otra fuente; los puntos de esa fuente no son exactos
ES_INSTALACION = re.compile(r"\b(canchas?|canchitas?|estadio|polideportivo|poliderpotivo|complejo deportivo|campo de futbol|court|minicancha)\b")
CATEGORIAS = {"soccer_field", "stadium_arena", "basketball_court", "soccer_stadium", "football_stadium", "track_stadium", "tennis_stadium",
              "sports_and_recreation", "sport_or_fitness_facility", "swimming_pool"}
T = {}  # lo que comparten los procesos


def lejos(nodo, acceso):
    """Metros por calle desde cada celda habitada hasta el sitio más cercano; infinito si pasa del radio mayor."""
    m, n = T["red"], T["n"]
    x = pd.DataFrame({"n": nodo, "c": np.maximum(acceso, 1e-6)}).groupby("n", as_index=False)["c"].min()
    g = csr_matrix((np.r_[m.data, x.c], (np.r_[m.row, np.full(len(x), n)], np.r_[m.col, x.n])), shape=(n + 1, n + 1))
    return dijkstra(g, indices=n, limit=max(RADIOS) * 1000)[:n][T["casa"][0]] + T["casa"][1]


def sin_espacio(d):
    """Personas sin ningún sitio a su alcance, por radio y zona. Las zonas van una tras otra: municipios, departamentos, país."""
    return np.stack([np.concatenate([np.bincount(z, T["hab"] * (d > r * 1000), k) for z, k in T["zonas"]]) for r in RADIOS]).astype("f4")


def al_azar(semilla_y_sitios):
    semilla, sitios = semilla_y_sitios
    k = np.searchsorted(T["acum"], np.random.default_rng(semilla).random(sitios))
    return sin_espacio(lejos(T["casa"][0][k], T["casa"][1][k]))


def corregir(p, q=FDR):
    """Benjamini-Hochberg: de lo que se señala, a lo sumo el 5 % esperado es casualidad."""
    orden = np.argsort(p)
    pasa = np.flatnonzero(p[orden] <= q * np.arange(1, len(p) + 1) / len(p))
    si = np.zeros(len(p), bool)
    si[orden[: pasa[-1] + 1 if len(pasa) else 0]] = True
    return si


def veredicto(real, sims):
    """1: falta más de lo que daría el azar; -1: menos; 0: no se distingue, o depende de cómo se cuenten los sitios."""
    v = np.stack([tanda(real, x) for x in sims])
    return np.where((v == v[0]).all(0), v[0], 0)


def tanda(real, sim):
    mas, menos = (1 + (sim >= real).sum(0)) / (len(sim) + 1), (1 + (sim <= real).sum(0)) / (len(sim) + 1)
    return np.where(corregir(np.minimum(1, 2 * np.minimum(mas, menos))), np.where(mas < menos, 1, -1), 0)


def caso_a_mano():
    assert corregir(np.array([.001, .02, .04, .9])).tolist() == [True, True, False, False]  # umbrales .0125, .025, .0375, .05
    sim = np.tile(np.arange(100.), (2, 1)).T
    assert veredicto(np.array([500., 50.]), [sim, sim]).tolist() == [1, 0]
    assert veredicto(np.array([500., 50.]), [sim, sim + 450]).tolist() == [0, 0]  # si cambia con la forma de contar, no se señala


def candidatos(datos, capas, pais, utm, dep):
    """Instalaciones de Overture Places, una por lugar, con los metros al espacio dibujado más cercano."""
    p = gpd.read_file(datos / f"{pais}_overture.gpkg", layer="lugares_interes")
    p = p[p["categoria"].isin(CATEGORIAS) & (p["confidence"] >= 0.5) & p["nombre"].fillna("").map(lambda s: bool(ES_INSTALACION.search(norma(s))))]
    en = gpd.sjoin(p[["geometry"]], dep.to_crs(p.crs), predicate="within")
    p = p.assign(departamento=en[~en.index.duplicated()]["nombre"]).dropna(subset="departamento").to_crs(utm).sort_values("confidence", ascending=False)
    xy, clave, quedan = np.c_[p.geometry.x, p.geometry.y], p["nombre"].map(norma).to_numpy(), []
    for i in range(len(p)):
        d = np.hypot(*(xy[quedan] - xy[i]).T) if quedan else np.array([])
        if not ((d < SITIO_M[1]) | ((d < 1000) & (clave[quedan] == clave[i]))).any():
            quedan.append(i)
    p = p.iloc[quedan].reset_index(drop=True)
    e = _espacios(capas, pais, utm)
    d = gpd.sjoin_nearest(p[["geometry"]], e.set_geometry(e.make_valid())[["geometry"]], distance_col="d")["d"]
    return p.assign(d=d[~d.index.duplicated()]), e


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--capas", type=Path, default=Path("public/datos"))
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    ap.add_argument("--veces", type=int, default=VECES)
    a = ap.parse_args()
    caso_a_mano()
    pais = a.pais.lower()
    destino = a.salida / pais

    dep, utm = departamentos(a.datos, pais)
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    c, _ = poblacion(a.datos, pais, dep, utm, censo)
    hab, xy = c.hab.to_numpy(), c[["x", "y"]].to_numpy()
    nombres = sorted(censo["departamento"].unique())
    red, e = cargar(a.datos, pais), oferta(a.capas, pais, utm)[0]
    muni, codigos = pd.factorize(c.muni, sort=True)
    zonas = [(muni, len(codigos)), (c.dep.map(nombres.index).to_numpy(), len(nombres)), (np.zeros(len(c), int), 1)]
    matriz = red.matriz("pie").tocoo()
    T.update(red=matriz, n=matriz.shape[0], casa=red.enganchar(xy, "pie"), hab=hab, zonas=zonas, acum=np.cumsum(hab) / hab.sum())
    corte = np.cumsum([k for _, k in zonas])[:-1]
    gente = np.concatenate([np.bincount(z, hab, k) for z, k in zonas])

    ficha = censo.groupby("muni").agg(nombre=("municipio", "first"), departamento=("departamento", "first"))
    azar, columnas, hallados = {}, {}, {}
    por = {"departamentos": {n: {} for n in nombres}, "municipios": {k: ficha.loc[k].to_dict() for k in codigos}}
    claves, base, ll = cuadricula(c, utm, nombres)
    with Pool() as grupo_de_procesos:
        for g, grupo in GRUPOS.items():
            s = e[[capacidad(f, grupo) > 0 for _, f in e.iterrows()]]
            p = s.representative_point()
            arbol = linkage(np.c_[p.x, p.y], "single")
            sitios = [int(fcluster(arbol, m, "distance").max()) for m in SITIO_M]
            _, nodo, acceso = red.entradas(s.geometry, "pie")
            real = sin_espacio(lejos(nodo, acceso))
            sims = [np.stack(grupo_de_procesos.map(al_azar, [(k + a.veces * q, x) for k in range(a.veces)], chunksize=20)) for q, x in enumerate(sitios)]
            for n, r in enumerate(RADIOS):
                x, ys = real[n], [y[:, n] for y in sims]
                (mx, dx, tx), (hm, hd, _) = np.split(x, corte), np.split(gente, corte)
                mys, dys, tys = zip(*(np.split(y, corte, axis=1) for y in ys))
                my, dy = np.concatenate(mys), np.concatenate(dys)
                vm, vd = veredicto(mx, mys), veredicto(dx, dys)
                # Calibración: si la realidad fuera uno de los repartos al azar, casi nada debería salir señalado
                falsos = [np.count_nonzero(tanda(mys[1][k], np.delete(mys[1], k, 0))) for k in range(100)]
                assert np.mean(falsos) < 0.5, f"el método señala municipios en un reparto al azar: {np.mean(falsos)}"
                pct = lambda v, h: round(100 * float(v / h), 1)
                extremos = [np.quantile(t, q) for t in tys for q in (.025, .975)]
                azar.setdefault(g, {})[str(r)] = {"sitios": sitios, "real": pct(tx[0], hab.sum()), "azar": pct(np.mean(tys), hab.sum()), "azar_rango": [pct(min(extremos), hab.sum()), pct(max(extremos), hab.sum())]}
                hallados[f"{g} {r} km"] = {"municipios": [int((vm == 1).sum()), int((vm == -1).sum())], "departamentos": [int((vd == 1).sum()), int((vd == -1).sum())], "falsos_por_tanda": round(float(np.mean(falsos)), 2),
                                           "segun_el_sitio": [[pct(np.quantile(t, q), hab.sum()) for q in (.025, .975)] for t in tys]}
                for lista, vx, vy, v, h in ((codigos, mx, my, vm, hm), (nombres, dx, dy, vd, hd)):
                    destino_ = por["municipios" if lista is codigos else "departamentos"]
                    for q, k in enumerate(lista):
                        destino_[k].setdefault(g, {})[str(r)] = [pct(vx[q], h[q]), pct(vy[:, q].mean(), h[q]), int(v[q])]
                columnas[f"patron-{g}-{r}"] = pd.Series(vm[muni] * hab).groupby(claves).sum().to_numpy() / base.to_numpy()

    # ── Cuánto le falta al mapa ─────────────────────────────────────────────
    ref, dibujados = candidatos(a.datos, a.capas, pais, utm, dep)
    k = np.random.default_rng(0).choice(len(xy), 5000, p=hab / hab.sum())
    casual = gpd.sjoin_nearest(gpd.GeoDataFrame(geometry=gpd.points_from_xy(*xy[k].T), crs=utm), dibujados.set_geometry(dibujados.make_valid())[["geometry"]], distance_col="d")["d"]
    casual = casual[~casual.index.duplicated()]
    def coincide(m):
        n, x = len(ref), float((ref["d"] <= m).mean())
        z = 1.96  # intervalo de Wilson
        mitad, centro = z * np.sqrt(x * (1 - x) / n + z * z / (4 * n * n)) / (1 + z * z / n), (x + z * z / (2 * n)) / (1 + z * z / n)
        return {"pct": round(100 * x, 1), "intervalo": [round(float(100 * (centro - mitad)), 1), round(float(100 * (centro + mitad)), 1)], "por_casualidad": round(100 * float((casual <= m).mean()), 1)}
    contraste = {str(m): coincide(m) for m in CERCA_M}
    # ¿Hay departamentos donde el mapa está claramente menos completo que en el resto? Ahí la falta puede ser de dibujo
    cuenta = ref.assign(si=ref["d"] <= CERCA_M[0]).groupby("departamento")["si"].agg(["sum", "size"])
    suficientes = cuenta[cuenta["size"] >= REF_MIN]
    p_dep = np.array([fisher_exact([[x, n - x], [cuenta["sum"].sum() - x, cuenta["size"].sum() - n - cuenta["sum"].sum() + x]], alternative="less")[1] for x, n in suficientes.to_numpy()])
    poco = set(suficientes.index[corregir(p_dep)])
    por_dep = {n: {"dibujados": int(cuenta["sum"].get(n, 0)), "de": int(cuenta["size"].get(n, 0)), "poco_dibujado": n in poco} for n in nombres}
    faltan = ref[ref["d"] > CERCA_M[0]].reset_index(drop=True)
    # Con los candidatos dentro; y con tantos sitios más como sugiere el contraste, puestos donde vive la gente. Es un supuesto, no un tope:
    # si lo que falta por dibujar está justo donde hoy no aparece nada, la falta real sería menor
    _, nodo, acceso = red.entradas(e.geometry, "pie")
    nf, af = red.enganchar(np.c_[faltan.geometry.x, faltan.geometry.y], "pie")
    actual = lejos(nodo, acceso)
    con = sin_espacio(lejos(np.r_[nodo, nf], np.r_[acceso, af]))[:, -1]
    extra = round(azar["todos"]["1"]["sitios"][1] * (100 / contraste[str(CERCA_M[0])]["pct"] - 1))
    completo = []
    for s in range(20):
        k = np.searchsorted(T["acum"], np.random.default_rng(10_000 + s).random(extra))
        completo.append(sin_espacio(lejos(np.r_[nodo, T["casa"][0][k]], np.r_[acceso, T["casa"][1][k]]))[:, -1])
    total = hab.sum()
    mapeo = {"referencia": len(ref), "por_verificar": len(faltan), "coinciden": contraste, "departamentos": por_dep, "sitios_que_faltarian": extra,
             "sin_espacio": {str(r): {"mapa": round(100 * float(sin_espacio(actual)[n, -1] / total), 1), "con_candidatos": round(100 * float(con[n] / total), 1),
                                      "si_el_mapa_estuviera_completo": round(100 * float(np.mean(completo, 0)[n] / total), 1)} for n, r in enumerate(RADIOS)}}

    print(f"Sitios {azar['todos']['1']['sitios']} · {a.veces} repartos al azar por cada forma de contar")
    for g in GRUPOS:
        for r in RADIOS:
            print(f"{g:<11}{r} km · {azar[g][str(r)]} · {hallados[f'{g} {r} km']}")
    print("mapeo", mapeo)
    arbol, sin = cKDTree(xy), np.where(actual > 2000, hab, 0)
    pf = faltan.to_crs(4326)
    lista = [{"lat": round(q.y, 5), "lng": round(q.x, 5), "nombre": n, "departamento": d, "sin_espacio_cerca": int(round(sin[v].sum()))}
             for q, n, d, v in zip(pf.geometry, pf["nombre"], pf["departamento"], arbol.query_ball_point(np.c_[faltan.geometry.x, faltan.geometry.y], 2000))]
    escribir(destino / "candidatos.json", sorted(lista, key=lambda x: -x["sin_espacio_cerca"]))
    escribir_celdas(destino / "patron.json", base, ll, nombres, {k: v.round(2) + 0.0 for k, v in columnas.items()})
    escribir(destino / "patrones.json", {"repeticiones": a.veces * len(SITIO_M), "azar": azar, **por, "mapeo": mapeo})
    print("KB:", {f.name: f.stat().st_size // 1024 for f in sorted(destino.iterdir())})


if __name__ == "__main__":
    main()
