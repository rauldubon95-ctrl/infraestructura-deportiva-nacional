"""Clasifica los espacios deportivos mapeados: qué cuenta, de qué nivel es y por qué.

  python analisis/oferta.py analisis/datos --pais SV     (solo informa; publicar_capas.py usa clasificar())

OpenStreetMap no trae nivel ni aforo, y su etiqueta «stadium» falla en los dos sentidos: hay canchas de tenis
marcadas así y estadios marcados como cancha. Aquí el nivel sale de reglas escritas, y cada espacio guarda cuál se le aplicó.

  3 Nacional o departamental  está en analisis/paises/<pais>_sedes.csv, con la fuente que lo documenta.
                              Esa lista manda sobre las reglas: ahí se corrige a mano cualquier espacio
  2 Municipal                 su nombre dice estadio, polideportivo, complejo deportivo, parque de pelota o municipal
  1 Comunitario               las demás canchas: nada indica que sean de un nivel mayor
  –  Sin clasificar           las señales se contradicen o no alcanzan

SUPUESTOS: que el nombre refleja la función, y los umbrales de tamaño de abajo.
Las palabras clave son para países de habla hispana.
"""
import argparse
import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

from comun import PAISES, norma

USABLES = ["pitch", "stadium", "track"]  # donde se practica; parques y campos de recreo se muestran, no se cuentan
FUTBOL_11_M2 = 4000   # la cancha reglamentaria más pequeña mide 90 × 45 m
PIEZA_M2 = 100        # menos que media cancha de baloncesto: fosos de salto, círculos de lanzamiento
LUGAR = r"\b(?:canchas?|estadio|stadium|polideportivo|complejo deportivo|campo|court)\b"  # nombres de lugar deportivo en la otra fuente
CERCA_M = 50          # margen para dar por dibujado un lugar de la otra fuente: a 50 m casi nada coincide por azar
LEJOS_M = 200         # sin ningún dibujo a esta distancia, el lugar pasa a la lista por verificar
PISTA_M = 200         # una línea más corta es carril de salto o calentamiento, no una pista
MUNICIPAL = r"\b(?:estadio|polideportivo|complejo deportivo|centro deportivo|parque de pelota|municipal)\b"
DE_BARRIO = r"\b(?:canton|caserio|comunidad|colonia|col|lotificacion|barrio|urbanizacion|residencial|reparto|mini estadio|papi)\b"


def lleno(g):
    """La silueta completa: una pista dibujada como anillo o como línea cerrada también encierra su cancha."""
    if g.geom_type == "Polygon":
        return shapely.make_valid(shapely.Polygon(g.exterior))
    if g.geom_type == "LineString" and g.is_ring:
        return shapely.make_valid(shapely.Polygon(g))
    return g


def leer_sedes(pais):
    ruta = PAISES / f"{pais.lower()}_sedes.csv"
    return pd.read_csv(ruta) if ruta.exists() else pd.DataFrame(columns=["nivel", "nombre", "lat", "lng", "dibujada", "motivo", "fuente"])


def clasificar(esp, pais, campus=None):
    """Agrega: cuenta, motivo_no_cuenta, nivel, nivel_por, sede, fuente y entorno. No quita filas."""
    utm = esp.estimate_utm_crs()
    e = esp.to_crs(utm)
    s = pd.DataFrame({"clase": e["class"], "m2": e.area, "largo": e.length, "nombre": e["nombre"]})
    s["n"] = s["nombre"].map(norma)
    usable = s["clase"].isin(USABLES).to_numpy()
    linea = ~e.geom_type.str.contains("Polygon").to_numpy()
    silueta = gpd.GeoSeries([lleno(g) for g in e.geometry], crs=utm)
    pista = (s["clase"] == "track").to_numpy()
    no = pd.Series(None, index=s.index, dtype=object)
    no[~usable] = "no_es_cancha"
    no[usable & np.where(linea, s["largo"] < PISTA_M, s["m2"] < PIEZA_M2)] = "pieza"

    # ── Qué está dentro de qué ──────────────────────────────────────────────
    vivos = np.flatnonzero(no.isna().to_numpy())
    arbol = shapely.STRtree(silueta.iloc[vivos].to_numpy())
    a, b = arbol.query(silueta.iloc[vivos].to_numpy(), predicate="intersects")
    a, b = vivos[a[a < b]], vivos[b[a < b]]
    inter = shapely.area(shapely.intersection(silueta.to_numpy()[a], silueta.to_numpy()[b]))
    sil_m2 = silueta.area.to_numpy()
    menor = np.minimum(sil_m2[a], sil_m2[b])
    toca = (inter > 0.5 * menor) & (menor > 0)
    a, b, inter = a[toca], b[toca], inter[toca]
    iou = inter / (sil_m2[a] + sil_m2[b] - inter)
    for i, j, u in zip(a, b, iou):
        if u > 0.9 and pista[i] == pista[j]:
            # El mismo lugar dibujado dos veces: queda el que tiene nombre; en pistas, el anillo, que sí mide la superficie
            peso = (lambda k: (-s["m2"][k] if pista[k] and not linea[k] else 0, pd.notna(s["nombre"][k]), len(e["etiquetas"][k]), -k))
            no[min((i, j), key=peso)] = "repetido"
    for i, j, u in zip(a, b, iou):
        if u <= 0.9:
            g, c = (i, j) if sil_m2[i] > sil_m2[j] else (j, i)
            # Un estadio o predio con sus canchas dibujadas adentro. Una pista con su cancha adentro son dos espacios;
            # una pista con otra pista adentro es la misma, dibujada por el borde de afuera.
            if pd.isna(no[g]) and no[c] != "repetido" and (not pista[g] or pista[c]):
                no[g] = "predio"

    # ── Sitio: todo lo que se traslapa es una sola sede ─────────────────────
    _, sitio = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(len(s), len(s))), directed=False)
    s["sitio"] = sitio

    # ── Nivel de cada dibujo, por su propia evidencia ───────────────────────
    nivel, por = pd.Series(None, index=s.index, dtype=object), pd.Series(None, index=s.index, dtype=object)
    for k in vivos:
        n, m2, estadio = s["n"][k], sil_m2[k], s["clase"][k] == "stadium"
        futbol = "soccer" in (e["deporte_osm"][k] or "") if isinstance(e["deporte_osm"][k], str) else False
        clave, barrio = bool(pd.Series([n]).str.contains(MUNICIPAL)[0]), bool(pd.Series([n]).str.contains(DE_BARRIO)[0])
        if clave and not barrio:
            # Un «estadio» de fútbol donde no cabe la cancha reglamentaria: nombre y tamaño no concuerdan
            nivel[k], por[k] = (None, "nombre_y_tamano") if m2 < FUTBOL_11_M2 and (futbol or estadio) else (2, "nombre")
        elif estadio:
            nivel[k], por[k] = (1, "estadio_pequeno") if m2 < FUTBOL_11_M2 else (None, "estadio_dudoso")
        elif pista[k]:
            nivel[k], por[k] = None, "pista"
        else:
            nivel[k], por[k] = 1, "cancha"

    # ── Sedes documentadas ──────────────────────────────────────────────────
    fuente, sede = pd.Series(None, index=s.index, dtype=object), pd.Series(None, index=s.index, dtype=object)
    sedes = leer_sedes(pais)
    dib = sedes[sedes["dibujada"] == "si"]
    for r, p in zip(dib.itertuples(), gpd.GeoSeries(gpd.points_from_xy(dib["lng"], dib["lat"]), crs=4326).to_crs(utm)):
        toca = vivos[silueta.iloc[vivos].distance(p).to_numpy() < 15]
        assert len(toca), f"no hay ningún espacio dibujado en la sede «{r.nombre}»"
        m = s["sitio"].isin(s["sitio"].iloc[toca]).to_numpy() & no.ne("no_es_cancha").to_numpy()
        nivel[m] = None if pd.isna(r.nivel) else int(r.nivel)
        por[m], sede[m] = "lista", r.nombre
        fuente[m] = None if pd.isna(r.fuente) else r.fuente

    # ── Cada sitio toma el nivel más alto de lo que lo compone ──────────────
    for _, g in s.iloc[vivos].groupby("sitio"):
        if len(g) < 2:
            continue
        k = g.index
        if (nivel[k] == 2).any() and not (por[k] == "lista").any():
            hereda = [x for x in k if nivel[x] != 2]
            nivel[hereda], por[hereda] = 2, "sitio"
        if sede[k].isna().all():
            # Nombre del sitio: el del dibujo más grande que tenga nombre
            con = g[g["nombre"].notna()]
            if len(con):
                sede[k] = con.loc[con["m2"].idxmax(), "nombre"]
    # Lo que está adentro de un parque o club con nombre
    parque = np.flatnonzero((s["clase"] == "recreation_ground").to_numpy() & s["nombre"].notna().to_numpy())
    dentro = gpd.sjoin(gpd.GeoDataFrame(geometry=e.representative_point()).iloc[vivos], gpd.GeoDataFrame({"p": s["nombre"].iloc[parque]}, geometry=e.geometry.iloc[parque]), predicate="within")
    dentro = dentro[~dentro.index.duplicated()]
    sede.loc[dentro.index] = sede.loc[dentro.index].where(sede.loc[dentro.index].notna(), dentro["p"])
    # Las piezas pertenecen al sitio que las contiene
    pieza = np.flatnonzero((no == "pieza").to_numpy())
    nivel.iloc[pieza], por.iloc[pieza] = None, "pieza"
    sede[[x == y for x, y in zip(sede, s["nombre"])]] = None

    # ── Centros educativos: el uso puede estar restringido ──────────────────
    entorno = pd.Series(None, index=s.index, dtype=object)
    if campus is not None and len(campus):
        c = campus.to_crs(utm)
        q = gpd.sjoin(gpd.GeoDataFrame(geometry=e.representative_point()), c[["tipo", "nombre", "geometry"]], predicate="within")
        q = q.sort_values("tipo", ascending=False)  # «universidad» antes que «escuela» si se traslapan
        q = q[~q.index.duplicated()]
        entorno[q.index] = q["tipo"]
        falta = q.index[sede[q.index].isna() & q["nombre"].notna()]
        sede[falta] = q.loc[falta, "nombre"]

    r = esp.copy()
    r["cuenta"], r["no_cuenta_por"] = no.isna(), no
    r["nivel"], r["nivel_por"] = nivel, por
    r["sede"], r["fuente"], r["entorno"] = sede, fuente, entorno
    # Una pista dibujada como óvalo lleno mide también lo que hay adentro: su área no se usa
    r["area_vale"] = ~linea & ~(pista & (s["m2"] > 0.8 * silueta.convex_hull.area).to_numpy())
    assert (r["nivel"].notna() | r["nivel_por"].notna() | ~r["cuenta"]).all(), "hay espacios sin nivel ni explicación"
    return r


def casos_a_mano():
    """Dibujos inventados, en metros, con la respuesta que tienen que dar."""
    caja = lambda x, y, w, h: shapely.box(x, y, x + w, y + h)
    ovalo = shapely.Point(0, 5000).buffer(60)
    casos = [  # clase, nombre, deporte, forma, cuenta, nivel
        ("stadium", "Estadio de Prueba", None, caja(0, 0, 200, 150), False, 2),      # predio con su cancha dibujada adentro
        ("pitch", None, "soccer", caja(50, 40, 100, 70), True, 2),                   # hereda el nivel del estadio
        ("pitch", None, "athletics", caja(10, 10, 3, 3), False, None),               # foso de salto
        ("track", None, "running", ovalo, False, None),                              # óvalo lleno…
        ("track", None, "running", ovalo.difference(shapely.Point(0, 5000).buffer(52)), True, None),  # …y su anillo: queda uno
        ("pitch", "Cancha A", "soccer", caja(0, 9000, 90, 50), True, 1),
        ("pitch", None, "basketball", caja(0, 9000, 90, 50), False, 1),              # calco de la anterior
        ("stadium", None, "tennis", caja(3000, 0, 24, 11), True, 1),                 # «estadio» del tamaño de una cancha de tenis
        ("stadium", None, "soccer", caja(6000, 0, 100, 60), True, None),             # «estadio» sin nombre: no se sabe
        ("pitch", "Estadio Municipal", "soccer", caja(9000, 0, 100, 60), True, 2),   # estadio marcado como cancha
        ("pitch", "Estadio Chico", "soccer", caja(12000, 0, 60, 40), True, None),    # el nombre dice una cosa y el tamaño otra
        ("pitch", "Cancha Comunidad Estadio", "soccer", caja(15000, 0, 100, 60), True, 1),
        ("playground", "Juegos", None, caja(18000, 0, 100, 60), False, None),
    ]
    g = gpd.GeoDataFrame({"class": [c[0] for c in casos], "nombre": [c[1] for c in casos], "deporte_osm": [c[2] for c in casos], "etiquetas": "{}"},
                         geometry=[shapely.transform(c[3], lambda q: q + [300000, 1500000]) for c in casos], crs=32616).to_crs(4326)
    r = clasificar(g, "prueba")
    for k, c in enumerate(casos):
        nivel = None if pd.isna(r["nivel"][k]) else r["nivel"][k]
        assert (bool(r["cuenta"][k]), nivel) == (c[4], c[5]), f"caso {k} {c[:3]}: salió {r['cuenta'][k], nivel, r['nivel_por'][k], r['no_cuenta_por'][k]}"
    assert r["sede"][1] == "Estadio de Prueba"


def cobertura(esp, lugares, poblacion):
    """Qué parte de las canchas que conoce otra fuente también está dibujada en OpenStreetMap.

    La otra fuente son lugares con categoría deportiva publicados por Meta, que no se copian de OpenStreetMap. No es un conteo de
    lo que falta: sobrerrepresenta lugares con página en redes y su ubicación puede fallar. Devuelve (resumen, lugares sin dibujo cerca).
    """
    utm = esp.estimate_utm_crs()
    n = lugares["nombre"].map(norma)
    q = lugares[lugares["categoria"].fillna("").str.contains("soccer_field|basketball_court|stadium") & n.str.contains(LUGAR)
                & (lugares["confidence"] >= 0.5) & (lugares["origen"] != "OpenStreetMap")].to_crs(utm)
    q = q.assign(n=n).sort_values("confidence", ascending=False)
    xy = np.c_[q.geometry.x, q.geometry.y]
    # El mismo lugar publicado dos veces
    repite = [any(q["n"].iloc[j] == q["n"].iloc[i] and np.hypot(*(xy[j] - xy[i])) < 300 for j in range(i)) for i in range(len(q))]
    q = q[~np.array(repite)].reset_index(drop=True)
    u = esp[esp["class"].isin(USABLES)].to_crs(utm)
    q["distancia_m"] = gpd.sjoin_nearest(q[["geometry"]], u[["geometry"]], distance_col="d").groupby(level=0)["d"].first()
    # Cuántos coincidirían por casualidad: los mismos lugares, corridos de 400 a 1000 m en cualquier dirección
    azar, px, py = np.random.default_rng(1), np.tile(q.geometry.x, 30), np.tile(q.geometry.y, 30)
    giro, paso = azar.uniform(0, 2 * np.pi, len(px)), azar.uniform(400, 1000, len(px))
    movidos = gpd.GeoDataFrame(geometry=gpd.points_from_xy(px + paso * np.cos(giro), py + paso * np.sin(giro)), crs=utm)
    d_azar = gpd.sjoin_nearest(movidos, u[["geometry"]], distance_col="d").groupby(level=0)["d"].first()
    xp, hab = poblacion
    vecinos = cKDTree(xp).query_ball_point(np.c_[q.geometry.x, q.geometry.y], 1000)
    q["hab_1km"] = [hab[v].sum() for v in vecinos]
    q["zona"] = pd.qcut(q["hab_1km"], 3, labels=["menos_poblada", "intermedia", "mas_poblada"])

    def medir(d):
        k, t = int((d["distancia_m"] <= CERCA_M).sum()), len(d)
        c, z = k / t, 1.96  # intervalo de Wilson al 95 %
        medio, ancho = (c + z * z / (2 * t)) / (1 + z * z / t), z * np.sqrt(c * (1 - c) / t + z * z / (4 * t * t)) / (1 + z * z / t)
        return {"lugares": t, "dibujados": k, "pct": round(100 * c), "desde": round(100 * (medio - ancho)), "hasta": round(100 * (medio + ancho))}

    r = {"distancia_m": CERCA_M, **medir(q), "pct_por_azar": round(100 * float((d_azar <= CERCA_M).mean())), "por_zona": {z: {**medir(d), "hab_1km_max": int(d["hab_1km"].max())} for z, d in q.groupby("zona", observed=True)},
         "a_otra_distancia": {str(m): round(100 * float((q["distancia_m"] <= m).mean())) for m in (100, 200, 400)}}
    return r, q[q["distancia_m"] > LEJOS_M].to_crs(4326)


def leer_campus(gpkg):
    c = gpd.read_file(gpkg, layer="educacion")
    c = c[c.geom_type.str.contains("Polygon")].copy()
    c["tipo"] = np.where(c["class"] == "university", "universidad", "escuela")
    return c


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--detalle", action="store_true")
    a = ap.parse_args()
    casos_a_mano()
    gpkg = a.datos / f"{a.pais.lower()}_overture.gpkg"
    r = clasificar(gpd.read_file(gpkg, layer="deportivos").reset_index(drop=True), a.pais, leer_campus(gpkg))
    u = r[r["class"].isin(USABLES)]
    print(f"Dibujos de cancha, estadio o pista: {len(u)} · cuentan: {int(u['cuenta'].sum())} · no cuentan: {u['no_cuenta_por'].value_counts().to_dict()}")
    c = u[u["cuenta"]]
    print("Nivel:", c["nivel"].fillna("sin clasificar").value_counts().to_dict())
    print("Regla:", c["nivel_por"].value_counts().to_dict())
    print("Entorno:", c["entorno"].value_counts().to_dict())
    n = u["nombre"].map(norma)
    est = u[n.str.contains(r"\bestadio\b") & (u["class"] != "stadium")]
    print(f"Llamados «Estadio» y marcados como otra cosa: {len(est)} · quedan en nivel {est['nivel'].fillna('sin clasificar').value_counts().to_dict()}")
    if a.detalle:
        pd.set_option("display.width", 230, "display.max_rows", 999, "display.max_colwidth", 48)
        for x in (3, 2):
            print(u[u["nivel"] == x][["nombre", "class", "deporte_osm", "cuenta", "no_cuenta_por", "nivel_por", "sede", "entorno"]].to_string())
        print(u[u["nivel"].isna() & u["cuenta"]][["nombre", "class", "deporte_osm", "nivel_por", "sede"]].to_string())


if __name__ == "__main__":
    main()
