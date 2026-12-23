"""Tráfico y buses con dato oficial: demora en hora pico, cercanía a los ejes de bus y buses inscritos.

  python analisis/movilidad.py analisis/datos --salida datos/analisis

Escribe en datos/analisis/<pais>/:
  pico.json       por celda del área metropolitana: minutos de más, en carro y en hora pico, hasta el estadio
  movilidad.json  promedios del área metropolitana y sus municipios, viajes al trabajo dentro de ella, sus rutas de bus, y
                  buses inscritos y con permiso por departamento

De la OPAMSS (obtener_opamss.py) sale qué calles van a 20 km/h en hora pico y por dónde pasan buses. Son mapas de la red
principal y no llegan a toda el área metropolitana: la demora se calcula solo para quien vive a menos de 1 km de una calle
del mapa, y lo demás queda sin dato. SUPUESTOS: las otras calles se dejan a su velocidad sin tráfico, así que la demora
real es probablemente mayor; y se puede tomar el bus en cualquier punto del eje, porque no hay paradas publicadas.
"""
import argparse
import copy
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from scipy.sparse.csgraph import dijkstra

from comun import cuadricula, cuantil, departamentos, distritos, escribir, escribir_celdas, estadios, leer_censo, oferta, poblacion
from red import A_PIE_KMH, CLASES, IDA, VUELTA, cargar

PICO_KMH = 20
AMSS = {"San Salvador": ["San Salvador", "Mejicanos", "Ayutuxtepeque", "Cuscatancingo", "Ciudad Delgado", "Apopa", "Nejapa", "Soyapango", "Ilopango", "San Martín", "Tonacatepeque", "San Marcos"],
        "La Libertad": ["Santa Tecla", "Antiguo Cuscatlán"]}
JUNTO_M, ANGULO = 20, 30  # un tramo es la misma calle que la del mapa de la OPAMSS si está pegado a ella y lleva su rumbo
EJE_M = 60                # los ejes vienen dibujados a grandes trazos
CAMINATA_M = 500
CUBRE_M, CUBRE_PCT = 1000, 25  # sin una calle del mapa a 1 km no hay dato; con menos de la cuarta parte de su gente, un municipio no lleva cifra
UNIDADES_2026 = 3481  # las que circulan en el área metropolitana según el VMT, 17 de marzo de 2026 (datos/vmt/LEAME.md)
CORTES = {"cualquiera": 0, "20 rutas o más": 20}


def rumbo(lineas):
    p = shapely.get_coordinates(lineas).reshape(-1, 2, 2)
    return np.degrees(np.arctan2(p[:, 1, 1] - p[:, 0, 1], p[:, 1, 0] - p[:, 0, 0]))


def segmentos(formas):
    p, de = shapely.get_coordinates(shapely.get_parts(np.asarray(formas)), return_index=True)
    k = np.flatnonzero(np.diff(de) == 0)
    s = shapely.linestrings(np.stack([p[k], p[k + 1]], axis=1))
    return s[shapely.length(s) > 0.5]


def misma_calle(red, formas, junto=JUNTO_M):
    """Tramos de la red por donde pasa alguna de las líneas. Deja fuera pasajes y accesos que corren paralelos."""
    s = np.flatnonzero(((red.permiso & (IDA | VUELTA)) > 0) & ~np.isin(red.clase, [CLASES.index(c) for c in ("service", "living_street", "track")]))
    tramos, lineas = shapely.linestrings(np.stack([red.xy[red.a[s]], red.xy[red.b[s]]], axis=1)), segmentos(formas)
    q, j = shapely.STRtree(lineas).query(shapely.line_interpolate_point(tramos, 0.5, normalized=True), predicate="dwithin", distance=junto)
    ok = np.abs((rumbo(tramos)[q] - rumbo(lineas)[j] + 90) % 180 - 90) <= ANGULO
    return np.unique(s[q[ok]])


def en_pico(red, tramos):
    r = copy.copy(red)
    r.minutos = red.minutos.copy()
    r.minutos[tramos] = np.maximum(r.minutos[tramos], red.largo[tramos] / (PICO_KMH * 1000 / 60))
    return r


def caso_a_mano():
    """Avenida de 1 km a 50 km/h con una calle paralela al otro lado y una que la cruza: solo la avenida baja a 20."""
    from red import PIE, Red
    xy = np.array([[0., 0.], [1000., 0.], [0., 100.], [1000., 100.]])
    r = Red(xy, np.array([0, 2, 1]), np.array([1, 3, 3]), np.array([1000., 1000., 100.]), np.array([CLASES.index(c) for c in ("primary", "residential", "residential")], np.uint8), np.full(3, IDA | VUELTA | PIE, np.uint8))
    t = misma_calle(r, [shapely.LineString([(-50, 8), (1050, 8)])])
    assert t.tolist() == [0]
    destino = (np.array([0]), np.array([1]), np.array([0.]))
    assert np.allclose([x.al_mas_cercano(destino, "carro")[0] for x in (r, en_pico(r, t))], [1.2, 3.0], atol=1e-3)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--capas", type=Path, default=Path("public/datos"))
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--vmt", type=Path, default=Path("datos/vmt"))
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    a = ap.parse_args()
    caso_a_mano()
    pais = a.pais.lower()
    destino = a.salida / pais

    dep, utm = departamentos(a.datos, pais)
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    c, _ = poblacion(a.datos, pais, dep, utm, censo)
    di = distritos(a.datos, pais, dep, censo)
    codigos = {f.codigo: f for f in censo.itertuples() if f.distrito in AMSS.get(f.departamento, [])}
    assert len(codigos) == 14 and set(codigos) <= set(di["codigo"].dropna()), "faltan distritos metropolitanos en el mapa"
    di = di[di["codigo"].isin(codigos)].to_crs(utm)
    zona = di.union_all()
    dentro = shapely.contains_xy(zona, c.x, c.y)
    c = c[dentro].reset_index(drop=True)
    hab, xy, muni = c.hab.to_numpy(), c[["x", "y"]].to_numpy(), c.muni.to_numpy()
    red = cargar(a.datos, pais)
    calles, ejes = (gpd.read_file(a.datos / f"{pais}_opamss_{n}.geojson").to_crs(utm) for n in ("pico", "ejes"))

    # ── Demora en hora pico ─────────────────────────────────────────────────
    tramos = misma_calle(red, calles.geometry)
    pico = en_pico(red, tramos)
    est = estadios(a.capas, pais, utm)
    casa, entrada = red.enganchar(xy, "carro"), red.entradas(est.geometry, "carro")
    a_pie = casa[1] / (A_PIE_KMH * 1000 / 60)
    libre, lleno = (r.al_mas_cercano(entrada, "carro")[casa[0]] + a_pie for r in (red, pico))
    # Cubierto por el mapa y con entrada en carro: a algunas colonias cerradas la red no deja llegar
    cubierto = shapely.dwithin(shapely.points(xy), calles.union_all(), CUBRE_M)
    con_ruta = cubierto & np.isfinite(libre) & np.isfinite(lleno)
    demora = np.where(con_ruta, lleno, np.nan) - np.where(con_ruta, libre, np.nan)
    assert np.nanmin(demora) > -1e-9

    # ── Cercanía a los ejes por donde pasan buses ───────────────────────────
    e = oferta(a.capas, pais, utm)[0]
    e = e[e.representative_point().within(zona)].reset_index(drop=True)
    pie, (predio, nodo, metros) = red.enganchar(xy, "pie"), red.entradas(e.geometry, "pie")
    al_eje, espacio_al_eje = {}, {}
    for n, corte in CORTES.items():
        g = ejes[ejes["desde"] >= corte].union_all()
        cerca = red.nodos_pie[shapely.dwithin(shapely.points(red.xy[red.nodos_pie]), g, EJE_M)]
        d = red.al_mas_cercano((np.arange(len(cerca)), cerca, np.zeros(len(cerca))), "pie")
        al_eje[n] = d[pie[0]] + pie[1]
        espacio_al_eje[n] = pd.Series(d[nodo] + metros).groupby(predio).min().to_numpy()
    predio_muni = gpd.sjoin(e.set_geometry(e.representative_point())[["geometry"]], di[["codigo", "geometry"]], predicate="within")["codigo"].str[:4]
    predio_muni = predio_muni[~predio_muni.index.duplicated()].reindex(e.index).to_numpy()

    def medir(s, p):
        k = s & con_ruta
        t = lambda x: {"media": round(float(np.average(x[k], weights=hab[k])), 1), "p90": round(cuantil(x[k], hab[k], .9), 1)}
        pct = lambda x, de=s: round(100 * float(hab[de & x].sum() / hab[de].sum()), 1)
        cubre = 100 * hab[k].sum() / hab[s].sum()
        trafico = {"libre": t(libre), "pico": t(lleno), "demora": t(demora), "pct_mas_5": pct(demora > 5, k)} if cubre >= CUBRE_PCT else None
        return {"habitantes": int(round(hab[s].sum())), "pct_con_dato": round(float(cubre), 1), "estadio": trafico, "espacios": int(p.sum()),
                "pct_cerca_eje": {n: pct(x <= CAMINATA_M) for n, x in al_eje.items()},
                "espacios_cerca_eje": {n: int((p & (x <= CAMINATA_M)).sum()) for n, x in espacio_al_eje.items()}}
    todo, todos = np.ones(len(hab), bool), np.ones(len(e), bool)
    ficha = censo.groupby("muni").agg(nombre=("municipio", "first"), departamento=("departamento", "first"))
    deptos = sorted(AMSS)
    codigo_dep = {f.departamento: f.codigo[:2] for f in codigos.values()}
    de_dep = lambda x, d: np.array([str(m)[:2] == codigo_dep[d] for m in x])
    amss = {"distritos": sorted(f.distrito for f in codigos.values()), "km_a_20": round(float(red.largo[tramos].sum()) / 1000), "km_mapa_pico": round(float(calles.length.sum()) / 1000), "km_ejes": round(float(ejes.length.sum()) / 1000),
            "total": medir(todo, todos), "departamentos": {d: medir(de_dep(muni, d), de_dep(predio_muni, d)) for d in deptos},
            "municipios": {m: {**ficha.loc[m].to_dict(), **medir(muni == m, predio_muni == m)} for m in sorted(set(muni)) if hab[muni == m].sum() >= 1000}}

    # ── Viajes al trabajo entre los distritos metropolitanos ────────────────
    f = pd.read_csv(a.censo / f"{pais}_trabajo.csv", dtype={"origen": str, "destino": str})
    f = f[f["origen"].isin(codigos) & f["destino"].isin(codigos)]
    en = gpd.sjoin(gpd.GeoDataFrame(c[["hab", "x", "y"]], geometry=gpd.points_from_xy(c.x, c.y), crs=utm), di[["codigo", "geometry"]], predicate="within")
    w = en.assign(x=en.x * en.hab, y=en.y * en.hab).groupby("codigo")[["x", "y", "hab"]].sum()
    centro = np.c_[w.x / w.hab, w.y / w.hab]
    llega = shapely.dwithin(shapely.points(centro), calles.union_all(), CUBRE_M)
    amss["trabajo_sin_dato"] = sorted(codigos[k].distrito for k in w.index[~llega])
    w, centros = w[llega], red.enganchar(centro[llega], "carro")[0]
    f = f[f["origen"].isin(w.index) & f["destino"].isin(w.index)]
    en_tabla = [pd.DataFrame(dijkstra(r.matriz("carro"), indices=centros)[:, centros], index=w.index, columns=w.index) for r in (red, pico)]
    amss["trabajo"] = [{"origen": codigos[o].distrito, "destino": codigos[d].distrito, "dep_origen": codigos[o].departamento, "dep_destino": codigos[d].departamento, "personas": int(n),
                        "libre": round(float(en_tabla[0].at[o, d]), 1), "pico": round(float(en_tabla[1].at[o, d]), 1)} for o, d, n in f.sort_values("personas", ascending=False)[["origen", "destino", "personas"]].itertuples(index=False)]

    # ── Rutas de bus: unidades de 2019 y frecuencia de 2026 ─────────────────
    r = pd.read_csv(a.vmt / f"{pais}_rutas_amss.csv")
    antes, ahora = r["unidades_2019"].notna(), r["frecuencia_min_2026"].notna()
    assert r["codigo"].is_unique and (antes.sum(), int(r["unidades_2019"].sum()), ahora.sum()) == (217, 3967, 193), "las rutas no cuadran con los listados del VMT"
    amss["rutas"] = {"unidades": [int(r["unidades_2019"].sum()), UNIDADES_2026], "cada_min": float(r["frecuencia_min_2026"].median()), "fuera_de_lista": int((antes & ~ahora).sum()),
                     "lista": [[c, None if pd.isna(d) else d, None if pd.isna(u) else int(u), None if pd.isna(m) else m] for c, d, u, m in r.itertuples(index=False)]}

    # ── Buses y microbuses por departamento ─────────────────────────────────
    v = pd.read_csv(a.vmt / f"{pais}_padron.csv").set_index("departamento")
    assert v.sum().tolist() == [7016, 3498, 6334, 3176, 6008, 3084] and set(v.index) == set(censo["departamento"]), "el padrón no cuadra con los totales del VMT"
    gente = censo.groupby("departamento")["habitantes"].sum()
    padron = {d: {"antes": int(x.autobuses_2015 + x.microbuses_2015), "ahora": int(x.autobuses_2026 + x.microbuses_2026), "buses": [int(x.autobuses_2015), int(x.autobuses_2026)],
                  "microbuses": [int(x.microbuses_2015), int(x.microbuses_2026)], "permisos": int(x.permisos_autobus_2026 + x.permisos_microbus_2026),
                  "por_10000": round(float(1e4 * (x.permisos_autobus_2026 + x.permisos_microbus_2026) / gente[d]), 1)} for d, x in v.iterrows()}

    escribir(destino / "movilidad.json", {"amss": amss, "padron": padron})
    nombres = sorted(censo["departamento"].unique())
    claves, base, ll = cuadricula(c, utm, nombres)
    escribir_celdas(destino / "pico.json", base, ll, nombres, {"demora": (pd.Series(np.where(con_ruta, demora, 0) * hab).groupby(claves).sum() / pd.Series(hab * con_ruta).groupby(claves).sum().replace(0, np.nan)).to_numpy().round(1)})

    m = pd.Series({k: red.largo[misma_calle(red, calles.geometry, k)].sum() / 1000 for k in (10, 20, 30)}).round()
    print("AMSS", {k: x for k, x in amss.items() if k not in ("municipios", "trabajo", "departamentos", "rutas")})
    print("km a 20 km/h según la tolerancia:", m.to_dict())
    for k in (10, 30):
        x = en_pico(red, misma_calle(red, calles.geometry, k)).al_mas_cercano(entrada, "carro")[casa[0]][con_ruta] + (a_pie - libre)[con_ruta]
        print(f"  demora media con {k} m: {np.average(x, weights=hab[con_ruta]):.2f} min")
    print("municipios", [(x["nombre"], x["habitantes"], x["pct_con_dato"], x["estadio"], x["pct_cerca_eje"], x["espacios"], x["espacios_cerca_eje"]) for x in amss["municipios"].values()])
    t = pd.DataFrame(amss["trabajo"])
    print("trabajo", int(t.personas.sum()), {k: round(float(np.average(t[k], weights=t.personas)), 1) for k in ("libre", "pico")}, amss["trabajo"][:4])
    print("rutas", {k: x for k, x in amss["rutas"].items() if k != "lista"})
    print("padrón", sorted(((round(100 * (x["ahora"] / x["antes"] - 1), 1), d, x["antes"], x["ahora"], x["por_10000"]) for d, x in padron.items())))


if __name__ == "__main__":
    main()
