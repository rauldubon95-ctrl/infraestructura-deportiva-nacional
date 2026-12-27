"""Nivel de cada espacio deportivo: comunitario, municipal o nacional, y por qué.

  python analisis/nivel.py --detalle     (solo informa lo ya publicado; publicar_capas.py usa clasificar())

Qué se cuenta lo decide `marcar`, en comun.py. Aquí solo se le pone nivel a lo que ya está marcado: nada entra ni sale del conteo.
OpenStreetMap no trae nivel ni aforo, y su etiqueta «stadium» falla en los dos sentidos: hay canchas de tenis marcadas así y
estadios marcados como cancha. El nivel sale de reglas escritas, y cada espacio guarda cuál se le aplicó.

  3 Nacional o departamental  está en analisis/paises/<pais>_sedes.csv: instalación del instituto nacional de deportes («indes»)
                              sede documentada de competencia nacional («competencia») o incluida en un programa nacional de obras («programa»).
                              Esa lista manda sobre las reglas: ahí se corrige a mano cualquier espacio
  2 Municipal                 su nombre dice estadio, polideportivo, complejo deportivo, parque de pelota o municipal;
                              o es una cancha suelta del INDES, que también está en la lista
  1 Comunitario               las demás canchas: nada indica que sean de un nivel mayor
  –  Sin clasificar           las señales se contradicen o no alcanzan

SUPUESTOS: que el nombre refleja la función, que lo administrado por el INDES sirve a más de un municipio, y el umbral de tamaño.
Las palabras clave son para países de habla hispana.
"""
import argparse
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

from comun import PAISES, instalaciones, marcar, norma

FUTBOL_11_M2 = 4000   # la cancha reglamentaria más pequeña mide 90 × 45 m
JUNTO_M = 15          # una sede es el dibujo que está a esta distancia de su punto, salvo que la lista diga otro radio
MUNICIPAL = r"\b(?:estadio|polideportivo|complejo deportivo|centro deportivo|parque de pelota|municipal)\b"
DE_BARRIO = r"\b(?:canton|caserio|comunidad|colonia|col|lotificacion|barrio|urbanizacion|residencial|reparto|mini estadio|papi)\b"


def lleno(g):
    """La silueta completa: una pista dibujada como anillo o como línea cerrada también encierra su cancha."""
    if g.geom_type == "Polygon":
        return shapely.make_valid(shapely.Polygon(g.exterior))
    if g.geom_type == "LineString" and g.is_ring:
        return shapely.make_valid(shapely.Polygon(g))
    return g


def leer_sedes(pais, ruta_indes, utm):
    """La lista de sedes con su punto. Las del INDES toman las coordenadas de datos/indes/; las que no tienen ubicación se omiten."""
    ruta = PAISES / f"{pais.lower()}_sedes.csv"
    if not ruta.exists():
        return gpd.GeoDataFrame({k: [] for k in ("nivel", "por", "nombre", "indes", "radio_m", "motivo", "fuente")}, geometry=[], crs=utm)
    t = pd.read_csv(ruta)
    propias = gpd.GeoSeries(gpd.points_from_xy(t["lng"], t["lat"]), crs=4326).to_crs(utm)
    lista = instalaciones(ruta_indes, utm).set_index("numero").geometry
    assert set(t["indes"].dropna()) <= set(lista.index), f"instalaciones del INDES sin ubicar o inexistentes: {set(t['indes'].dropna()) - set(lista.index)}"
    t["geometry"] = [lista[i] if isinstance(i, str) else p for i, p in zip(t["indes"], propias)]
    t["indes"] = t["indes"].astype(object).where(t["indes"].notna(), None)
    t["radio_m"] = t["radio_m"].fillna(JUNTO_M)
    return gpd.GeoDataFrame(t.drop(columns=["lat", "lng"]), crs=utm)


def clasificar(e, sedes, campus=None):
    """`e`: espacios proyectados y ya marcados. Devuelve (nivel, nivel_por, sede, fuente y entorno por espacio; sedes con `dibujada`)."""
    s = pd.DataFrame({"clase": e["clase"], "nombre": e["nombre"].astype(object), "m2": e.area, "fuera": e["fuera"]}).reset_index(drop=True)
    forma = gpd.GeoSeries([lleno(g) for g in e.geometry], crs=e.crs)
    s["silueta"], s["n"] = forma.area, s["nombre"].map(norma)
    vacia = lambda: pd.Series(None, index=s.index, dtype=object)
    nivel, por, sede, fuente, entorno = (vacia() for _ in range(5))
    vivos = np.flatnonzero(~s["fuera"].isin(["uso", "pieza"]).to_numpy())  # los cerrados y los predios también llevan nivel: se ven en el mapa

    # ── Sitio: lo que se traslapa es una sola sede ──────────────────────────
    f = forma.to_numpy()
    a, b = shapely.STRtree(f[vivos]).query(f[vivos], predicate="intersects")
    a, b = vivos[a[a < b]], vivos[b[a < b]]
    menor = np.minimum(s["silueta"].to_numpy()[a], s["silueta"].to_numpy()[b])
    toca = (menor > 0) & (shapely.area(shapely.intersection(f[a], f[b])) > 0.5 * menor)
    _, sitio = connected_components(coo_matrix((np.ones(toca.sum()), (a[toca], b[toca])), shape=(len(s),) * 2), directed=False)
    s["sitio"] = sitio

    # ── Nivel por lo que dice cada dibujo ───────────────────────────────────
    clave, barrio = s["n"].str.contains(MUNICIPAL), s["n"].str.contains(DE_BARRIO)
    for k in vivos:
        estadio, chico = s["clase"][k] == "stadium", s["silueta"][k] < FUTBOL_11_M2
        if clave[k] and not barrio[k]:
            # Un «estadio» donde no cabe la cancha reglamentaria: nombre y tamaño no concuerdan
            nivel[k], por[k] = (None, "nombre_y_tamano") if chico and (estadio or "futbol" in e["deportes"].iloc[k]) else (2, "nombre")
        elif estadio:
            nivel[k], por[k] = (1, "estadio_pequeno") if chico else (None, "estadio_dudoso")
        elif s["clase"][k] == "track":
            nivel[k], por[k] = None, "pista"
        else:
            nivel[k], por[k] = 1, "cancha"

    # ── Sedes documentadas: mandan sobre lo anterior ────────────────────────
    sedes, dibujada = sedes.reset_index(drop=True), []
    for r in sedes.itertuples():
        junto = vivos[shapely.dwithin(f[vivos], r.geometry, r.radio_m)]
        assert len(junto) or r.indes, f"no hay ningún espacio dibujado en la sede «{r.nombre}»"
        m = s["sitio"].isin(s["sitio"].iloc[junto]).to_numpy() & ~por.isin(["competencia", "programa"]).to_numpy()
        m[np.setdiff1d(np.arange(len(s)), vivos)] = False
        dibujada.append(bool(m.any()))  # lo que está junto puede ser de otra sede
        nivel[m], por[m], sede[m], fuente[m] = int(r.nivel), r.por, r.nombre, r.fuente

    # ── Cada sitio toma el nivel municipal si alguna de sus partes lo tiene ─
    for _, g in s.iloc[vivos].groupby("sitio"):
        k = g.index
        if len(k) < 2 or sede[k].notna().any():
            continue
        if (nivel[k] == 2).any():
            hereda = [x for x in k if nivel[x] != 2]
            nivel[hereda], por[hereda] = 2, "sitio"
        con = g[g["nombre"].notna()]
        if len(con):
            sede[k] = con.loc[con["silueta"].idxmax(), "nombre"]
    # Lo que está adentro de un parque o club con nombre
    centro = gpd.GeoDataFrame(geometry=e.representative_point().to_numpy(), crs=e.crs)
    parque = np.flatnonzero((s["clase"] == "recreation_ground").to_numpy() & s["nombre"].notna().to_numpy())
    en = gpd.sjoin(centro.iloc[vivos], gpd.GeoDataFrame({"p": s["nombre"].iloc[parque].to_numpy()}, geometry=e.geometry.iloc[parque].to_numpy(), crs=e.crs), predicate="within")
    en = en[~en.index.duplicated()]
    sede[en.index] = sede[en.index].where(sede[en.index].notna(), en["p"])

    # ── Centros educativos: el uso puede estar restringido ──────────────────
    if campus is not None and len(campus):
        en = gpd.sjoin(centro, campus.to_crs(e.crs)[["tipo", "nombre", "geometry"]], predicate="within").sort_values("tipo", ascending=False)  # «universidad» antes que «escuela»
        en = en[~en.index.duplicated()]
        entorno[en.index] = en["tipo"]
        falta = en.index[sede[en.index].isna() & en["nombre"].notna()]
        sede[falta] = en.loc[falta, "nombre"]
    sede[[x == y for x, y in zip(sede, s["nombre"])]] = None

    assert (nivel.notna() | por.notna() | s["fuera"].isin(["uso", "pieza"])).all(), "hay espacios sin nivel ni explicación"
    return pd.DataFrame({"nivel": nivel, "nivel_por": por, "sede": sede, "fuente": fuente, "entorno": entorno}), sedes.assign(dibujada=dibujada)


def leer_campus(gpkg):
    c = gpd.read_file(gpkg, layer="educacion")
    c = c[c.geom_type.str.contains("Polygon")].copy()
    c["tipo"] = np.where(c["class"] == "university", "universidad", "escuela")
    return c


def casos_a_mano():
    """Dibujos inventados, en metros, con la respuesta que tienen que dar."""
    caja = lambda x, y, w, h: shapely.box(x, y, x + w, y + h)
    casos = [  # clase, nombre, deportes, forma, fuera, nivel, por
        ("stadium", "Estadio de Prueba", [], caja(0, 0, 200, 150), "doble", 2, "nombre"),                 # predio con su cancha adentro
        ("pitch", None, ["futbol"], caja(50, 40, 100, 70), None, 2, "nombre"),                            # `marcar` le pasa el nombre del estadio
        ("pitch", None, ["baloncesto"], caja(5, 5, 28, 15), None, 2, "sitio"),                            # otra cancha del mismo predio
        ("pitch", None, ["atletismo"], caja(170, 10, 3, 3), "pieza", None, None),                         # círculo de lanzamiento
        ("pitch", "Cancha A", ["futbol"], caja(0, 9000, 90, 50), None, 1, "cancha"),
        ("stadium", None, ["tenis"], caja(3000, 0, 24, 11), None, 1, "estadio_pequeno"),                  # «estadio» del tamaño de una cancha de tenis
        ("stadium", None, ["futbol"], caja(6000, 0, 100, 60), None, None, "estadio_dudoso"),              # «estadio» sin nombre: no se sabe
        ("pitch", "Estadio Municipal", ["futbol"], caja(9000, 0, 100, 60), None, 2, "nombre"),            # estadio marcado como cancha
        ("pitch", "Estadio Chico", ["futbol"], caja(12000, 0, 60, 40), None, None, "nombre_y_tamano"),    # el nombre dice una cosa y el tamaño otra
        ("pitch", "Cancha Comunidad Estadio", ["futbol"], caja(15000, 0, 100, 60), None, 1, "cancha"),
        ("playground", "Juegos", [], caja(18000, 0, 100, 60), "uso", None, None),
        ("pitch", None, ["tenis"], caja(21000, 0, 24, 11), None, 3, "indes"),                             # instalación de la lista, sin nombre en el mapa
        ("pitch", None, ["tenis"], caja(21060, 0, 24, 11), None, 3, "indes"),                             # su otra cancha, dentro del radio que dice la lista
        ("pitch", None, ["tenis"], caja(21200, 0, 24, 11), None, 1, "cancha"),
        ("stadium", "Estadio Repetido", ["futbol"], caja(24000, 0, 100, 60), "doble", 2, "nombre"),       # el mismo dibujo, dos veces
        ("pitch", None, ["futbol"], caja(24000, 0, 100, 60), None, 2, "nombre"),
        ("pitch", "Cancha B", ["futbol"], caja(27000, 0, 100, 60), "doble", 1, "cancha"),
        ("pitch", "Cancha B", ["futbol", "baloncesto"], caja(27000, 0, 100, 60), None, 1, "cancha"),
        ("track", None, ["atletismo"], caja(36000, 0, 170, 90), "doble", None, "pista"),                  # una pista como relleno…
        ("track", None, ["atletismo"], caja(36003, 3, 164, 84) - caja(36013, 13, 144, 64), None, None, "pista"),  # …y como anillo
        ("track", None, [], shapely.LineString(shapely.box(36010, 10, 36160, 80).exterior), "doble", None, "pista"),          # …y otra vez como línea, dentro del anillo
        ("track", None, ["patinaje"], caja(36040, 30, 60, 30), None, None, "pista"),                      # otra pista, adentro: no es repetida
        ("track", None, ["atletismo"], caja(39000, 0, 100, 60), None, None, "pista"),                     # pista y cancha con el mismo contorno: dos usos
        ("pitch", None, ["futbol"], caja(39000, 0, 100, 60), None, 1, "cancha"),
        ("pitch", None, ["baloncesto"], caja(33000, 0, 28, 15), None, 1, "cancha"),                       # dos canchas vecinas son dos
        ("pitch", None, ["baloncesto"], caja(33000, 16, 28, 15), None, 1, "cancha"),
    ]
    e = gpd.GeoDataFrame({"clase": [c[0] for c in casos], "nombre": [c[1] for c in casos], "deportes": [c[2] for c in casos], "acceso": None},
                         geometry=[shapely.transform(c[3], lambda q: q + [300000, 1500000]) for c in casos], crs=32616)
    e["area_m2"] = e.area
    e[["fuera", "estadio", "nombre"]] = marcar(e)
    sedes = gpd.GeoDataFrame({"nivel": [3, 3], "por": "indes", "nombre": ["Complejo", "Gimnasio sin dibujar"], "indes": ["X-1", "X-2"], "radio_m": [80, 15], "motivo": "", "fuente": "https://ejemplo"},
                             geometry=gpd.points_from_xy([321010, 330000], [1500005, 1500000]), crs=32616)
    r, s = clasificar(e, sedes)
    limpio = lambda x: None if pd.isna(x) else x
    for k, c in enumerate(casos):
        salio = (limpio(e["fuera"][k]), limpio(r["nivel"][k]), limpio(r["nivel_por"][k]))
        assert salio == c[4:], f"caso {k} {c[:3]}: salió {salio}, debía ser {c[4:]}"
    assert s["dibujada"].tolist() == [True, False] and r["sede"][2] == "Estadio de Prueba"


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--capas", type=Path, default=Path("public/datos"))
    ap.add_argument("--detalle", action="store_true")
    a = ap.parse_args()
    casos_a_mano()
    u = gpd.read_file(a.capas / a.pais.lower() / "espacios.geojson")
    u = u[u["fuera"] != "uso"]
    c = u[u["fuera"].isna()]
    por_nivel = lambda t: {"sin clasificar" if pd.isna(k) else int(k): n for k, n in t["nivel"].value_counts(dropna=False).items()}
    print(f"Se cuentan {len(c)}: nivel {por_nivel(c)}")
    print("Por qué:", c["nivel_por"].value_counts().to_dict(), "· en centros educativos:", c["entorno"].value_counts().to_dict())
    e = c[c["estadio"]]
    print(f"Los {len(e)} estadios: nivel {por_nivel(e)}")
    if a.detalle:
        pd.set_option("display.width", 230, "display.max_rows", 999, "display.max_colwidth", 48)
        for x in (3, 2):
            print(u[u["nivel"] == x][["nombre", "clase", "deportes", "area_m2", "fuera", "nivel_por", "sede", "entorno"]].to_string())
        print(c[c["nivel"].isna()][["nombre", "clase", "deportes", "area_m2", "nivel_por", "sede"]].to_string())


if __name__ == "__main__":
    main()
