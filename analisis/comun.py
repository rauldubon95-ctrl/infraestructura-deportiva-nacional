"""Lo que comparten los cálculos: catálogo del país, población ajustada a la cifra oficial, oferta de espacios y capacidad supuesta.

Un cambio de fuente (por ejemplo, población censal por distrito) se hace aquí y llega a todos los cálculos.
"""
import json
import re
import unicodedata
import urllib.request
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio

PAISES = Path(__file__).parent / "paises"
COLUMNAS = ("departamento", "municipio", "distrito")  # niveles 1, 2 y 3 en las tablas de población, se llamen como se llamen en cada país
RADIOS = (1, 2, 3)  # km
GRUPOS = {"todos": None, "futbol": {"futbol", "futsal", "futbol_playa"}, "baloncesto": {"baloncesto"}}
# Jugadores a la vez, según reglamento. Los marcados (*) son supuestos: no hay un número reglamentario.
JUGADORES = {"futsal": 10, "futbol_playa": 10, "baloncesto": 10, "voleibol": 12, "tenis": 4, "beisbol": 18,
             "atletismo": 20, "patinaje": 15, "otros": 10, "sin_dato": 10}  # (*) atletismo, patinaje, otros, sin_dato
PESO_EDIFICIOS, BLOQUE_M = 0.5, 1000  # cuánto se le cree al conteo de edificios frente a la cuadrícula, por bloque de 1 km (contraste_poblacion.py)
CERRADOS = {"private", "customers", "no"}
USABLES = ["pitch", "stadium", "track"]  # donde se practica; parques, juegos infantiles y campos de golf se dibujan, no se cuentan
ESTADIO_MIN_M2 = 1000  # supuesto: lo etiquetado como estadio y más chico que esto es una cancha (hay de tenis, de 264 m²)
PIEZA_M2, PIEZA_M = 200, 150  # atletismo por debajo de esto, en área o en largo si es una línea, es una pieza (círculo de lanzamiento, foso, carril de salto) y no una pista
MISMO_TRAZO_M = 15  # supuesto: dos pistas del mismo deporte cuyos bordes de afuera no se separan más que esto son la misma, dibujada dos veces


def escribir(ruta, dato):
    ruta.write_text(json.dumps(dato, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def cuantil(valores, pesos, q):
    """Cuantil ponderado: con pesos de población, «la mitad de la gente está a menos de…»."""
    orden = np.argsort(valores)
    acum = np.cumsum(pesos[orden]) / pesos.sum()
    return float(valores[orden][min(np.searchsorted(acum, q), len(orden) - 1)])


def norma(s):
    """«Concepción de Ataco» → «concepcion de ataco», para comparar nombres entre fuentes. Un nombre que falta da texto vacío."""
    s = unicodedata.normalize("NFD", s if isinstance(s, str) else "").encode("ascii", "ignore").decode().lower()
    return re.sub("[^a-z0-9]+", " ", s).strip()


def cargar_pais(codigo):
    """Lee analisis/paises/<codigo>.json: niveles, territorio, censo y equivalencias de nombres."""
    ruta = PAISES / f"{codigo.lower()}.json"
    if not ruta.exists():
        raise SystemExit(f"Falta {ruta}. Hay: {', '.join(sorted(p.stem for p in PAISES.glob('*.json')))}")
    return json.loads(ruta.read_text(encoding="utf-8"))


def departamentos(datos: Path, pais: str):
    """Los territorios de nivel 1 del mapa, con el nombre que llevan en el catálogo del país. Devuelve (polígonos, proyección en metros)."""
    p = cargar_pais(pais)
    lim = gpd.read_file(datos / f"{pais}_overture.gpkg", layer="limites")
    dep = lim[lim["subtype"] == p["limites"]["subtipo_nivel_1"]][["nombre", "geometry"]].reset_index(drop=True)
    dep["nombre"] = [nivel_1(p, n) for n in dep["nombre"]]
    return dep, lim.estimate_utm_crs()


def nivel_1(p, nombre):
    """«Departamento de La Paz» → «La Paz», como está escrito en el catálogo."""
    propio = {norma(n): n for n in p["territorio"]}
    n = norma(nombre.replace(p["limites"]["prefijo_nivel_1"], ""))
    assert n in propio, f"«{nombre}» no está en el nivel 1 del catálogo de {p['nombre']}"
    return propio[n]


def ruta(*partes):
    """Código de un territorio: la ruta completa, «sv.la-paz.la-paz-centro.jerusalen»."""
    return ".".join([partes[0], *(norma(n).replace(" ", "-") for n in partes[1:])])


def territorios(pais):
    """Aplana el árbol del catálogo: [(código, nivel, código del padre, nombre)], de mayor a menor."""
    filas = []

    def bajar(rama, padre, nivel):
        for nombre in rama:
            codigo = ruta(padre, nombre)
            filas.append((codigo, nivel, padre if nivel > 1 else None, nombre))
            if isinstance(rama, dict):
                bajar(rama[nombre], codigo, nivel + 1)
    bajar(pais["territorio"], pais["codigo"], 1)
    codigos = [f[0] for f in filas]
    assert len(codigos) == len(set(codigos)), "hay códigos de territorio repetidos"
    assert max(f[1] for f in filas) == len(pais["niveles"]), "los niveles no coinciden con el árbol"
    return sorted(filas, key=lambda f: (f[1], f[0]))


def hdx(carpeta, conjunto, recurso):
    """Baja un archivo de HDX una sola vez."""
    destino = Path(carpeta) / recurso
    if not destino.exists():
        recursos = json.load(urllib.request.urlopen(f"https://data.humdata.org/api/3/action/package_show?id={conjunto}", timeout=60))["result"]["resources"]
        destino.write_bytes(urllib.request.urlopen(next(r["url"] for r in recursos if r["name"] == recurso), timeout=120).read())
    return destino


# Lo que trae el censo de El Salvador y no la proyección de otros países. Donde falta es «sin dato», nunca cero
SOLO_CENSO = ["urbana", "rural", "camina_con_mucha_dificultad", "ocupados", "trabaja_en_otro_distrito", "hogares_responden_vehiculo", "hogares_sin_auto_ni_moto"]


def leer_censo(ruta: Path):
    """Población oficial por territorio del último nivel: el conteo de un censo (censo.py) o una proyección (poblacion_oficial.py).

    El Censo 2024 de El Salvador no incluye a las 107,055 personas en centros penales, que no asigna a ningún distrito.
    """
    c = pd.read_csv(ruta, dtype={"codigo": str})
    for falta in set(SOLO_CENSO) - set(c.columns):
        c[falta] = np.nan
    c["muni"] = c["codigo"].str[:4]
    return c


def distritos(datos: Path, pais: str, dep, censo):
    """Polígonos del último nivel del mapa con su código del censo. Sirven para agrupar por municipio, no para dar cifras por distrito.

    Los que vienen escritos de otra manera se listan en `limites.alias` del país. Los que no traen nombre no se adivinan: su gente va al
    municipio más cercano del mismo departamento.
    """
    p = cargar_pais(pais)
    lim = gpd.read_file(datos / f"{pais}_overture.gpkg", layer="limites")
    d = lim[lim["subtype"] == p["limites"]["subtipo_hoja"]][["nombre", "geometry"]].reset_index(drop=True)
    en = gpd.sjoin(d.set_geometry(d.representative_point())[["geometry"]], dep, predicate="within")
    d["d"], d["k"] = en[~en.index.duplicated()]["nombre"].map(norma), d["nombre"].map(norma)
    de_catalogo = {ruta(pais, *(getattr(f, x) for x in COLUMNAS[:len(p["niveles"])])): f.codigo for f in censo.itertuples()}
    exacto = {(norma(f.departamento), norma(f.distrito)): f.codigo for f in censo.itertuples()}
    alias = {tuple(norma(x) for x in k.split("|")): de_catalogo[v] for k, v in p["limites"]["alias"].items()}
    d["codigo"] = [alias.get((a if isinstance(a, str) else "", b)) or exacto.get((a, b)) for a, b in zip(d["d"], d["k"])]
    return d


def poblacion(datos: Path, pais: str, dep, utm, censo, capa="general", dato="habitantes", peso=PESO_EDIFICIOS):
    """Celdas de 100 m con su centro de población (x, y, hab, muni, dep), ajustadas al censo por municipio.

    `capa` es la cuadrícula HRSL y `dato` la columna del censo con que se ajusta: así se obtiene también la población joven.

    La cuadrícula HRSL a veces pone a miles de personas donde casi no hay casas. Por eso cada bloque de 1 km se corrige con los edificios que se
    ven desde satélite: con peso 0.5 queda a medio camino (media geométrica) entre lo que dicen la cuadrícula y los edificios.
    Se ajusta por municipio y no por distrito porque los límites distritales abiertos no son confiables a esa escala.
    """
    with rasterio.open(datos / f"{pais}_poblacion_{capa}.tif") as r:
        z = np.nan_to_num(r.read(1))
        fc = np.argwhere(z > 0)
        x, y = rasterio.transform.xy(r.transform, fc[:, 0], fc[:, 1])
    p = gpd.GeoDataFrame({"hab": z[z > 0]}, geometry=gpd.points_from_xy(x, y), crs=4326)
    p = gpd.sjoin(p, dep.rename(columns={"nombre": "dep_mapa"}), predicate="within").drop(columns="index_right")
    p = p[~p.index.duplicated()].to_crs(utm)
    di = distritos(datos, pais, dep, censo)
    di = di[di["codigo"].notna()].to_crs(utm)
    di["muni"] = di["codigo"].str[:4]
    en = gpd.sjoin(p[["geometry"]], di[["muni", "geometry"]], predicate="within")
    p["muni"] = en[~en.index.duplicated()]["muni"]
    # Lo que cae en un polígono sin nombre o en una rendija: municipio más cercano del mismo departamento
    codigo_dep = censo.drop_duplicates("departamento").set_index("departamento")["codigo"].str[:2]
    sueltas = p["muni"].isna()
    for d, g in p[sueltas].groupby("dep_mapa"):
        propios = di[di["muni"].str[:2] == codigo_dep[d]]
        cerca = gpd.sjoin_nearest(g[["geometry"]], propios[["muni", "geometry"]])
        p.loc[g.index, "muni"] = cerca[~cerca.index.duplicated()]["muni"]
    oficial = censo.groupby("muni")[dato].sum()
    antes = p.groupby("muni")["hab"].sum()
    casas = pd.read_parquet(datos / f"{pais}_edificios.parquet")
    casas = casas.groupby([casas.cx * 100 // BLOQUE_M, casas.cy * 100 // BLOQUE_M])["edificios"].sum()
    bloque = pd.MultiIndex.from_arrays([(p.geometry.x // BLOQUE_M).astype(int), (p.geometry.y // BLOQUE_M).astype(int)])
    gente = p["hab"].groupby(bloque).sum()
    hay = casas.reindex(gente.index).fillna(0)
    corregido = gente * (hay * gente.sum() / hay.sum() / gente) ** peso
    p["hab"] *= (corregido / gente).reindex(bloque).to_numpy()
    p = p[p["hab"] > 0]
    assert set(antes.index) == set(oficial.index), "hay municipios del censo sin población en el mapa"
    p["hab"] *= p["muni"].map(oficial / p.groupby("muni")["hab"].sum())
    nombre_dep = {v: k for k, v in codigo_dep.items()}
    t = pd.DataFrame({"x": p.geometry.x, "y": p.geometry.y, "hab": p["hab"], "muni": p["muni"], "dep": p["muni"].str[:2].map(nombre_dep)})
    # Mismo resultado con diez veces menos puntos
    t["cx"], t["cy"], t["mx"], t["my"] = t.x // 100, t.y // 100, t.x * t.hab, t.y * t.hab
    c = t.groupby(["cx", "cy", "muni", "dep"], as_index=False)[["mx", "my", "hab"]].sum()
    c["x"], c["y"] = c.pop("mx") / c.hab, c.pop("my") / c.hab
    assert np.isclose(c.hab.sum(), oficial.sum())
    # El factor compara la cuadrícula original con el censo: reparto, no tamaño: la cuadrícula completa suma más que el censo
    factor = (oficial / antes) / (oficial.sum() / antes.sum())
    return c, {"factor_min": round(float(factor.min()), 2), "factor_max": round(float(factor.max()), 2),
               "personas_sin_distrito_en_el_mapa": int(p.loc[sueltas, "hab"].sum())}


def centros_distritales(datos: Path, pais: str, dep, utm, censo, c):
    """Un punto por distrito para medir viajes: el centro de su población. Devuelve (centros, códigos ubicados por la cabecera).

    Si dentro del límite abierto vive menos de la mitad o más del doble de la gente que contó el censo, ese límite no sirve
    para ubicarlo y se usa el punto de la cabecera. En los demás distritos los dos puntos están a 1 km de distancia mediana.
    """
    di = distritos(datos, pais, dep, censo)
    en = gpd.sjoin(gpd.GeoDataFrame(c[["hab", "x", "y"]], geometry=gpd.points_from_xy(c.x, c.y), crs=utm), di.loc[di["codigo"].notna(), ["codigo", "geometry"]].to_crs(utm), predicate="within")
    w = en.assign(x=en.x * en.hab, y=en.y * en.hab).groupby("codigo")[["x", "y", "hab"]].sum().reindex(sorted(censo["codigo"]))
    centros = w[["x", "y"]].div(w.hab, axis=0)
    malos = centros.index[~(w.hab / censo.set_index("codigo")["habitantes"]).reindex(centros.index).between(0.5, 2)]
    p = gpd.read_file(datos / f"{pais}_overture.gpkg", layer="lugares_poblados")
    p = gpd.sjoin(p[p["class"].isin(["city", "town", "village"])], dep.rename(columns={"nombre": "dep_mapa"}), predicate="within").to_crs(utm).sort_values(["class", "id"])
    for f in censo[censo["codigo"].isin(malos)].itertuples():
        q = p[(p["dep_mapa"].map(norma) == norma(f.departamento)) & (p["nombre"].map(norma) == norma(f.distrito))]
        assert len(q), f"no hay cabecera en el mapa para {f.distrito}, {f.departamento}"
        centros.loc[f.codigo] = q.geometry.iloc[0].x, q.geometry.iloc[0].y
    return centros, list(malos)


def cuadricula(c, utm, nombres):
    """Celdas de 500 m para el mapa, partidas donde cambia el departamento. Devuelve (claves para agrupar, base, coordenadas)."""
    claves = [c.cx * 100 // 500, c.cy * 100 // 500, c.dep.map(nombres.index)]
    base = c["hab"].groupby(claves).sum()
    esquina = base.index.to_frame().to_numpy()[:, :2]
    return claves, base, gpd.GeoSeries(gpd.points_from_xy(*((esquina + 0.5) * 500).T), crs=utm).to_crs(4326)


def escribir_celdas(ruta, base, ll, nombres, columnas):
    escribir(ruta, {"columnas": ["lat", "lng", "hab", "departamento", *columnas], "departamentos": nombres, "lado_m": 500,
                    "filas": [[round(q.y, 4), round(q.x, 4), int(round(h)), int(d), *(None if np.isnan(v) else float(v) for v in vs)]
                              for q, h, d, vs in zip(ll, base, base.index.get_level_values(2), np.c_[tuple(columnas.values())]) if h >= 0.5]})


def marcar(e):
    """La única regla de conteo del proyecto. `e`: espacios proyectados, con clase, nombre, deportes, area_m2, acceso y geometry.

    Devuelve `fuera` (por qué no se cuenta: «uso», «acceso», «pieza», «doble»; None si se cuenta), `estadio` y `nombre`.
    Un estadio que ya trae sus canchas dibujadas adentro cede el puesto, y el nombre si hace falta, a la principal: cada lugar cuenta una vez.
    La principal es la cancha más grande que se cuenta; si ninguna pasa de ESTADIO_MIN_M2, la pista.
    De dos dibujos idénticos del mismo deporte queda uno: la cancha antes que el estadio, y el que registra más deportes.
    De una pista dibujada como anillo y como relleno queda el anillo, que es la pista; el relleno abarca lo que hay en medio.
    Si además alguien la trazó como línea dentro del anillo, la línea no cuenta aparte.
    """
    e = e.reset_index(drop=True)
    nombre, area = e["nombre"].astype(object).where(e["nombre"].notna(), ""), e["area_m2"].fillna(0)
    llamado = nombre.str.strip().str.lower().str.startswith("estadio")
    usable, cerrado = e["clase"].isin(USABLES), e["acceso"].isin(CERRADOS)
    pieza = e["deportes"].map(lambda d: list(d) == ["atletismo"]) & np.where(e.geom_type == "Polygon", area < PIEZA_M2, e.length < PIEZA_M)
    estadio = usable & ~cerrado & (llamado | ((e["clase"] == "stadium") & (area >= ESTADIO_MIN_M2)))
    forma = e[usable & (e.geom_type == "Polygon")].copy()
    forma["geometry"] = forma.make_valid()
    dentro = forma.set_geometry(forma.representative_point())
    par = gpd.sjoin(dentro[["geometry"]], forma.loc[forma["clase"] != "track", ["geometry"]], predicate="within").reset_index(names="hijo").rename(columns={"index_right": "padre"})
    # El que cede es el más grande; si miden lo mismo, el estadio, y si no, el que registra menos deportes
    puesto = pd.DataFrame({"a": area, "b": e["clase"] == "stadium", "c": -e["deportes"].map(len)}).sort_values(["a", "b", "c"], kind="stable")
    puesto = pd.Series(range(len(e)), index=puesto.index)
    par = par[puesto[par["padre"]].to_numpy() > puesto[par["hijo"]].to_numpy()]
    # Con el mismo contorno, una cancha y una pista son dos usos: solo cede el dibujo que no agrega ningún deporte
    par = par[[area[p] > area[h] or set(e["deportes"][p]) <= set(e["deportes"][h]) for p, h in zip(par["padre"], par["hijo"])]]
    fuera = pd.Series(np.select([~usable, cerrado, pieza, e.index.isin(par["padre"])], ["uso", "acceso", "pieza", "doble"], ""), index=e.index)
    for padre, hijos in par.groupby("padre")["hijo"]:
        if not estadio[padre] or fuera[padre] != "doble":
            continue
        estadio[padre] = False
        hijos = [h for h in hijos if not fuera[h]]
        if hijos and not estadio[hijos].any():
            h = max(hijos, key=lambda h: (area[h] >= ESTADIO_MIN_M2, e["clase"][h] != "track", area[h]))
            estadio[h], nombre[h] = True, nombre[h] or nombre[padre]
    pista = e[(e["clase"] == "track") & (fuera == "")]
    borde = pista.geometry.map(lambda g: g.exterior if g.geom_type == "Polygon" else g)
    par = gpd.sjoin(pista[["geometry"]], pista[["geometry"]], predicate="intersects").reset_index(names="hijo").rename(columns={"index_right": "padre"})
    for hijo, padre in par[["hijo", "padre"]].itertuples(index=False):
        if puesto[padre] > puesto[hijo] and set(e["deportes"][padre]) == set(e["deportes"][hijo]) and borde[padre].hausdorff_distance(borde[hijo]) <= MISMO_TRAZO_M:
            fuera[padre], estadio[hijo], nombre[hijo] = "doble", estadio[hijo] | estadio[padre], nombre[hijo] or nombre[padre]
            estadio[padre] = False
    linea = pista[(pista.geom_type == "LineString") & (fuera[pista.index] == "")]
    anillo = pista[(pista.geom_type == "Polygon") & (fuera[pista.index] == "")]
    for i, g in linea.geometry.items():
        if any(set(e["deportes"][i]) <= set(e["deportes"][k]) and p.buffer(1).covers(g) for k, p in anillo.geometry.items()):
            fuera[i], estadio[i] = "doble", False
    assert not (estadio & (fuera != "")).any(), "un estadio quedó fuera del conteo"
    return pd.DataFrame({"fuera": fuera.where(fuera != "", None), "estadio": estadio, "nombre": nombre.where(nombre != "", None)})


def _espacios(capas, pais, utm):
    ruta = capas / pais / "espacios.geojson"
    e = gpd.read_file(ruta)
    for campo in ("deportes", "fuera", "estadio"):
        e[campo] = [f["properties"][campo] for f in json.loads(ruta.read_text(encoding="utf-8"))["features"]]
    return e[e["fuera"] != "uso"].reset_index(drop=True).to_crs(utm)


def cerrados(capas: Path, pais: str, utm):
    """Espacios que existen pero están marcados como privados, solo para clientes o sin acceso."""
    e = _espacios(capas, pais, utm)
    return e[e["fuera"] == "acceso"].reset_index(drop=True)


def oferta(capas: Path, pais: str, utm):
    """Espacios donde se practica, sin los cerrados ni los dibujados dos veces. La marca la pone `marcar` al publicar las capas."""
    e = _espacios(capas, pais, utm)
    usados = e[e["fuera"].isna()].reset_index(drop=True)
    return usados, {"espacios_mapeados": len(e), "descartados_por_doble_dibujo": int((e["fuera"] == "doble").sum()), "descartados_por_ser_pieza": int((e["fuera"] == "pieza").sum()), "descartados_por_acceso_cerrado": int((e["fuera"] == "acceso").sum()),
                    "sin_dato_de_acceso": int(usados["acceso"].isna().sum()), "espacios_usados": len(usados)}


def sedes_por_nivel(capas: Path, pais: str, utm):
    """Los lugares de nivel municipal (2) y nacional o departamental (3), una fila por lugar: id, nombre, departamento, nivel, por, indes,
    jugadores, punto y geometry. `jugadores`: los que caben a la vez en todos sus dibujos; None si no está dibujado.

    Un estadio con su cancha y su pista es un solo destino. Los de la lista de sedes van siempre, estén dibujados o no y aunque
    el mapa los marque como privados: lo que se mide es a qué distancia queda la sede, no si presta la cancha.
    """
    e = _espacios(capas, pais, utm)
    e["lugar"] = e["sede"].where(e["sede"].notna(), e["nombre"])
    e["jugadores"] = [capacidad(f, None) if pd.isna(f["fuera"]) or f["fuera"] == "acceso" else 0 for _, f in e.iterrows()]
    listados = e[e["fuente"].notna()].groupby("lugar")
    dibujos, caben = listados["geometry"].agg(lambda g: g.union_all()), listados["jugadores"].sum()
    e = e[(e["nivel"] == 2) & e["fuera"].isna() & e["fuente"].isna()]
    e["jugadores"] = e.groupby([e["lugar"].where(e["lugar"].notna(), e["id"]), "departamento"], dropna=False)["jugadores"].transform("sum")
    e = e.sort_values(["estadio", "area_m2"], ascending=False)
    e = e[e["lugar"].isna() | ~e.duplicated(["lugar", "departamento"])].sort_index()
    n = pd.DataFrame(json.loads((capas / pais / "sedes.json").read_text(encoding="utf-8")), columns=["id", "nombre", "departamento", "nivel", "por", "indes", "lat", "lng"])
    n = gpd.GeoDataFrame(n, geometry=gpd.points_from_xy(n["lng"], n["lat"]), crs=4326).to_crs(utm)
    n["punto"], n["geometry"] = n.geometry, [dibujos.get(k, p) for k, p in zip(n["nombre"], n.geometry)]
    n["jugadores"] = n["nombre"].map(caben).astype(object).where(n["nombre"].isin(caben.index), None)
    columnas = ["id", "nombre", "departamento", "nivel", "por", "indes", "jugadores", "punto", "geometry"]
    return pd.concat([e.assign(indes=False, por=e["nivel_por"], nombre=e["lugar"], punto=e.representative_point())[columnas], n.assign(indes=n["indes"].notna())[columnas]], ignore_index=True)


def otra_clasificacion(sedes, espacios):
    """Al revés de la regla, para saber cuánto pesa: los que quedaron sin clasificar cuentan como municipales, y lo que solo está
    en la lista del INDES no cuenta como nacional. `sedes`: sedes_por_nivel(); `espacios`: oferta(). Devuelve {nivel: lugares}."""
    dudosos = espacios[espacios["nivel_por"].isin(["estadio_dudoso", "nombre_y_tamano"])]
    dudosos = dudosos.assign(jugadores=[capacidad(f, None) for _, f in dudosos.iterrows()], punto=dudosos.representative_point())
    return {"municipal": pd.concat([sedes, dudosos], ignore_index=True), "nacional": sedes[(sedes["nivel"] == 3) & (sedes["por"] != "indes")].reset_index(drop=True)}


def metropolitana(pais):
    """Distritos del área metropolitana por departamento, si el país define una."""
    return {d: l for d, l in cargar_pais(pais).get("area_metropolitana", {}).items() if d != "fuente"}


def insumo(pais, cual, *partes):
    """Carpeta de un insumo propio del país (`insumos` de su archivo), o None si no lo tiene. Así nadie usa los de otro país."""
    carpeta = cargar_pais(pais).get("insumos", {}).get(cual)
    return Path(carpeta, *partes) if carpeta else None


def instalaciones(pais: str, utm):
    """Las de la lista nacional de instalaciones (en El Salvador, la del INDES) que se pudieron ubicar, como puntos. Sin lista, ninguna."""
    lista = insumo(pais, "indes", "instalaciones.csv")
    t = pd.read_csv(lista) if lista else pd.DataFrame({"numero": pd.Series(dtype=str), "lat": pd.Series(dtype=float), "lng": pd.Series(dtype=float)})
    t = t[t["lat"].notna()].reset_index(drop=True)
    return gpd.GeoDataFrame(t, geometry=gpd.points_from_xy(t["lng"], t["lat"]), crs=4326).to_crs(utm)


def jugadores_futbol(area):
    """Fútbol 11, 7 o 5 según el tamaño del polígono."""
    return 22 if area >= 4000 else 14 if area >= 1500 else 10


def capacidad(f, grupo):
    ds = set(f["deportes"]) or {"sin_dato"}
    if grupo is not None:
        ds &= grupo
    # Una cancha de usos múltiples no se juega a dos deportes a la vez: vale el mayor
    return max((jugadores_futbol(f["area_m2"] or 0) if d == "futbol" else JUGADORES[d] for d in ds), default=0)
