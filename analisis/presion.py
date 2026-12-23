"""Presión de población sobre los espacios deportivos y oportunidad de práctica por lugar.

  python analisis/presion.py analisis/datos --salida datos/analisis

Nivel comunitario (cancha a la que se llega a pie), en línea recta. Escribe en datos/analisis/<pais>/:
  espacios.json  personas que dependen de cada espacio, por deporte y radio
  celdas.json    jugadores simultáneos disponibles por cada 10,000 habitantes, por deporte y radio
  resumen.json   cifras por departamento, sensibilidad y ajustes hechos

Método: 2SFCA con decaimiento gaussiano y su forma invertida (Wang, 2018). La gente se reparte entre
las opciones que tiene a su alcance, en proporción a la capacidad y la cercanía de cada una.
Las horas de uso no entran aquí: multiplican todo por igual, y la página deja cambiarlas.

SUPUESTOS, no mediciones: radios, jugadores por espacio y que un espacio sin etiqueta de acceso está abierto.
"""
import argparse
import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree
from scipy.stats import spearmanr

RADIOS = (1, 2, 3)  # km
GRUPOS = {"todos": None, "futbol": {"futbol", "futsal", "futbol_playa"}, "baloncesto": {"baloncesto"}}
# Jugadores a la vez, según reglamento. Los marcados (*) son supuestos: no hay un número reglamentario.
JUGADORES = {"futsal": 10, "futbol_playa": 10, "baloncesto": 10, "voleibol": 12, "tenis": 4, "beisbol": 18,
             "atletismo": 20, "patinaje": 15, "otros": 10, "sin_dato": 10}  # (*) atletismo, patinaje, otros, sin_dato
CERRADOS = {"private", "customers", "no"}


def jugadores_futbol(area):
    """Fútbol 11, 7 o 5 según el tamaño del polígono."""
    return 22 if area >= 4000 else 14 if area >= 1500 else 10


def decaimiento(d, r):
    """Gaussiano de la familia 2SFCA: 1 junto al espacio, 0 en el borde del radio."""
    return np.where(d <= r, (np.exp(-0.5 * (d / r) ** 2) - np.exp(-0.5)) / (1 - np.exp(-0.5)), 0)


def modelo(xy_pob, hab, xy_esp, cap, r_m):
    """Devuelve (personas que dependen de cada espacio, jugadores simultáneos por habitante en cada punto)."""
    cerca = cKDTree(xy_pob).query_ball_point(xy_esp, r_m)
    j = np.repeat(np.arange(len(xy_esp)), [len(c) for c in cerca])
    i = np.concatenate([np.asarray(c, dtype=int) for c in cerca]) if len(j) else np.array([], int)
    w = decaimiento(np.linalg.norm(xy_pob[i] - xy_esp[j], axis=1), r_m)
    f = csr_matrix((w, (i, j)), shape=(len(xy_pob), len(xy_esp)))
    oferta = f @ cap                       # capacidad al alcance de cada punto
    demanda = f.T @ hab                    # población al alcance de cada espacio
    con = np.divide(hab, oferta, out=np.zeros_like(hab), where=oferta > 0)
    dependen = cap * (f.T @ con)           # cada punto reparte a su gente entre sus opciones
    por_hab = f @ np.divide(cap, demanda, out=np.zeros_like(cap), where=demanda > 0)
    # Lo que se reparte tiene que sumar lo que había
    assert np.isclose(dependen.sum(), hab[oferta > 0].sum()), "se perdió población en el reparto"
    assert np.isclose((por_hab * hab).sum(), cap[demanda > 0].sum()), "se perdió capacidad en el reparto"
    return dependen, por_hab


def caso_a_mano():
    """100 personas junto a dos canchas iguales y 50 fuera de alcance: 50 y 50, y nadie cuenta de más."""
    pob, hab = np.array([[0., 0.], [9000., 0.]]), np.array([100., 50.])
    dep, por = modelo(pob, hab, np.array([[0., 0.], [0., 0.]]), np.array([10., 10.]), 1000)
    assert np.allclose(dep, [50, 50]) and np.allclose(por, [0.2, 0])


def escribir(ruta, dato):
    ruta.write_text(json.dumps(dato, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--capas", type=Path, default=Path("public/datos"))
    ap.add_argument("--censo", type=Path, default=Path("lib/censos.ts"))
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    a = ap.parse_args()
    caso_a_mano()
    pais = a.pais.lower()
    destino = a.salida / pais
    destino.mkdir(parents=True, exist_ok=True)

    lim = gpd.read_file(a.datos / f"{pais}_overture.gpkg", layer="limites")
    utm = lim.estimate_utm_crs()
    dep = lim[lim["subtype"] == "region"][["nombre", "geometry"]].reset_index(drop=True)
    dep["nombre"] = dep["nombre"].str.replace("Departamento de ", "", regex=False)

    # ── Población, ajustada al censo por departamento ───────────────────────
    with rasterio.open(a.datos / f"{pais}_poblacion_general.tif") as r:
        z = np.nan_to_num(r.read(1))
        fc = np.argwhere(z > 0)
        x, y = rasterio.transform.xy(r.transform, fc[:, 0], fc[:, 1])
    p = gpd.GeoDataFrame({"hab": z[z > 0]}, geometry=gpd.points_from_xy(x, y), crs=4326)
    p = gpd.sjoin(p, dep, predicate="within")
    p = p[~p.index.duplicated()]
    ts = a.censo.read_text(encoding="utf-8")
    censo = {k: v["poblacion"] for k, v in json.loads(ts[ts.index("= {", ts.index("const CENSOS_2024")) + 2: ts.rindex("}") + 1]).items()}
    assert set(censo) == set(dep["nombre"]), "los departamentos del censo y del mapa no coinciden"
    factor = {d: censo[d] / h for d, h in p.groupby("nombre")["hab"].sum().items()}
    p["hab"] *= p["nombre"].map(factor)
    m = p.to_crs(utm)
    t = pd.DataFrame({"x": m.geometry.x, "y": m.geometry.y, "hab": p["hab"], "dep": p["nombre"]})
    # Celdas de 100 m con su centro de población: mismo resultado, diez veces menos puntos
    t["cx"], t["cy"], t["mx"], t["my"] = t.x // 100, t.y // 100, t.x * t.hab, t.y * t.hab
    c = t.groupby(["cx", "cy", "dep"], as_index=False)[["mx", "my", "hab"]].sum()
    xy, hab = np.c_[c.mx / c.hab, c.my / c.hab], c.hab.to_numpy()

    # ── Oferta ──────────────────────────────────────────────────────────────
    e = gpd.read_file(a.capas / pais / "espacios.geojson")
    e["deportes"] = [f["properties"]["deportes"] for f in json.loads((a.capas / pais / "espacios.geojson").read_text())["features"]]
    e = e[e["clase"].isin(["pitch", "stadium", "track"])].reset_index(drop=True).to_crs(utm)
    total = len(e)
    # Un estadio o un predio que ya tiene sus canchas dibujadas adentro no se cuenta otra vez
    forma = e[e.geom_type == "Polygon"].copy()
    forma["geometry"] = forma.make_valid()
    dentro = forma.copy()
    dentro["geometry"] = forma.representative_point()
    par = gpd.sjoin(dentro[["area_m2", "geometry"]], forma.loc[forma["clase"] != "track", ["area_m2", "geometry"]], predicate="within")
    fuera = set(par[(par.index != par["index_right"]) & (par["area_m2_right"] > par["area_m2_left"])]["index_right"])
    cerrado = e["acceso"].isin(CERRADOS)
    e = e[~e.index.isin(fuera) & ~cerrado].reset_index(drop=True)
    centro = e.representative_point()
    xy_e = np.c_[centro.x, centro.y]

    def capacidad(f, grupo):
        ds = set(f["deportes"]) or {"sin_dato"}
        if grupo is not None:
            ds &= grupo
        # Una cancha de usos múltiples no se juega a dos deportes a la vez: vale el mayor
        return max((jugadores_futbol(f["area_m2"] or 0) if d == "futbol" else JUGADORES[d] for d in ds), default=0)

    # Celdas de 500 m para el mapa, partidas donde cambia el departamento
    nombres = sorted(censo)
    c500 = [c.cx * 100 // 500, c.cy * 100 // 500, c.dep.map(nombres.index)]
    base = pd.DataFrame({"hab": hab}).groupby(c500)["hab"].sum()
    esquina = base.index.to_frame().to_numpy()[:, :2]
    ll = gpd.GeoSeries(gpd.points_from_xy(*((esquina + 0.5) * 500).T), crs=utm).to_crs(4326)

    filas = {f["id"]: {"departamento": f["departamento"], "jugadores": {}, "dependen": {}} for _, f in e.iterrows()}
    columnas = {}
    resumen, por_dep = {}, {}
    for g, grupo in GRUPOS.items():
        cap = np.array([capacidad(f, grupo) for _, f in e.iterrows()], float)
        ok = cap > 0
        for f, k in zip(e.loc[ok, "id"], cap[ok]):
            filas[f]["jugadores"][g] = int(k)
        for r in RADIOS:
            dependen, por_hab = modelo(xy, hab, xy_e[ok], cap[ok], r * 1000)
            for f, n in zip(e.loc[ok, "id"], dependen):
                filas[f]["dependen"].setdefault(g, []).append(int(round(n)))
            celda = (pd.DataFrame({"v": por_hab * hab}).groupby(c500)["v"].sum() / base * 1e4).to_numpy()
            # Lo muy bajo no se redondea a cero: cero significa «no tiene ninguno»
            columnas[f"{g}-{r}"] = np.where(celda > 0, np.maximum(celda.round(1), 0.1), 0)

            def medir(sel, sel_e):
                h, v = hab[sel], por_hab[sel]
                return {"habitantes": int(round(h.sum())), "sin_espacio": int(round(h[v == 0].sum())), "pct_sin_espacio": round(100 * h[v == 0].sum() / h.sum(), 1),
                        "espacios": int(sel_e.sum()), "jugadores": int(cap[ok][sel_e].sum()), "dependen_por_espacio": int(round(dependen[sel_e].mean())) if sel_e.any() else None}
            resumen.setdefault(g, {})[str(r)] = medir(np.ones(len(hab), bool), np.ones(int(ok.sum()), bool))
            for d in censo:
                por_dep.setdefault(d, {}).setdefault(g, {})[str(r)] = medir((c.dep == d).to_numpy(), (e.loc[ok, "departamento"] == d).to_numpy())

    # ¿El orden de los departamentos se sostiene al cambiar el radio?
    orden = {g: {f"{x} y {y} km": round(float(spearmanr([por_dep[d][g][str(x)]["pct_sin_espacio"] for d in censo],
                                                       [por_dep[d][g][str(y)]["pct_sin_espacio"] for d in censo])[0]), 2) for x, y in ((1, 2), (2, 3), (1, 3))} for g in GRUPOS}
    escribir(destino / "espacios.json", filas)
    escribir(destino / "celdas.json", {
        "columnas": ["lat", "lng", "hab", "departamento", *columnas], "departamentos": nombres, "lado_m": 500,
        "filas": [[round(q.y, 4), round(q.x, 4), int(round(h)), int(d), *(float(v) for v in vs)]
                  for q, h, d, vs in zip(ll, base, base.index.get_level_values(2), np.c_[tuple(columnas.values())]) if h >= 0.5]})
    escribir(destino / "resumen.json", {
        "pais": a.pais, "radios_km": RADIOS, "poblacion": sum(censo.values()), "ajuste_censo": {d: round(v, 3) for d, v in factor.items()},
        "espacios_mapeados": total, "descartados_por_doble_dibujo": len(fuera), "descartados_por_acceso_cerrado": int(cerrado.sum()),
        "sin_dato_de_acceso": int(e["acceso"].isna().sum()), "espacios_usados": len(e), "total": resumen, "departamentos": por_dep, "concordancia_entre_radios": orden})
    print(f"Población {hab.sum():,.0f} · espacios {total} − {len(fuera)} dobles − {int(cerrado.sum())} cerrados = {len(e)}")
    for g in GRUPOS:
        for r in RADIOS:
            s = resumen[g][str(r)]
            print(f"{g:<11}{r} km · sin ninguno {s['pct_sin_espacio']:>5} % · {s['espacios']} espacios · {s['dependen_por_espacio']:,} personas por espacio")
    print("Concordancia del orden de departamentos:", orden)
    print("KB:", {f.name: f.stat().st_size // 1024 for f in sorted(destino.iterdir())})


if __name__ == "__main__":
    main()
