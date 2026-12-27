"""Dónde están las instituciones de educación superior del país y qué instalaciones deportivas tienen dibujadas en el mapa.

  python analisis/universidades.py analisis/datos --salida public/datos

Lee datos/universidades/ (la lista oficial del Ministerio de Educación, transcrita, con la ubicación de cada sede) y escribe
public/datos/<pais>/universidades.geojson: una entidad por sede, con el contorno del campus si alguien lo dibujó.

Las piscinas y los edificios con nombre deportivo (gimnasio, polideportivo, cancha) vienen de otras capas de Overture. Se
listan, pero no entran en las distancias a pie ni en el escenario: ahí solo hay canchas, estadios y pistas, como en el resto
del análisis.

Una instalación es del campus si su punto interior cae dentro del contorno: la misma regla de nivel.py. Cuenta aunque esté
marcada como privada, porque aquí la pregunta es qué hay, no quién puede entrar. Si la sede no tiene contorno no se puede
contar, y queda en null: no es un cero.

El escenario mide de cuánta gente son la única opción a pie las canchas universitarias que hoy se cuentan como abiertas
porque nadie registró su acceso, y a cuánta alcanzarían las que están marcadas como cerradas.
"""
import argparse
import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd

from comun import CERRADOS, GRUPOS, RADIOS, capacidad, departamentos, escribir, leer_censo, poblacion, _espacios
from red import cargar

JUNTO_M = 30  # supuesto: hasta aquí, una cancha de afuera puede ser del campus aunque el contorno no la abarque
PARTE_DE_OTRO = r"(?i)oficina|baño|anexo|cafeter"  # el edificio nombra al polideportivo, pero no es donde se practica
LISTA = "https://transparencia.gob.sv/descarga_archivo.php?id=Mzk2OTM1&inst=396935"
DENTRO_DEL_PAIS_M = 500  # el punto de una sede tiene que caer en su departamento, con esta holgura en el borde


def ubicar(sedes, campus, utm):
    """Contorno (o punto) de cada sede, en metros. Sin ubicar: geometría vacía."""
    formas = []
    for r in sedes.itertuples():
        if isinstance(r.campus, str):
            ids = r.campus.split(";")
            assert set(ids) <= set(campus.index), f"{r.id}: el contorno ya no está en los datos descargados"
            formas.append(campus.loc[ids].union_all())
        elif pd.notna(r.lat):
            formas.append(gpd.GeoSeries(gpd.points_from_xy([r.lng], [r.lat]), crs=4326).to_crs(utm).iloc[0])
        else:
            formas.append(None)
    return gpd.GeoSeries(formas, index=sedes.index, crs=utm)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    ap.add_argument("--lista", type=Path, default=Path("datos/universidades"))
    ap.add_argument("--salida", type=Path, default=Path("public/datos"))
    a = ap.parse_args()
    pais = a.pais.lower()

    sedes = pd.read_csv(a.lista / "sedes.csv")
    pistas = pd.read_csv(a.lista / "por_verificar.csv")
    assert sedes["id"].is_unique and set(pistas["sede"]) <= set(sedes["id"])
    dep, utm = departamentos(a.datos, pais)
    campus = gpd.read_file(a.datos / f"{pais}_overture.gpkg", layer="educacion").set_index("id").to_crs(utm).geometry
    sedes["forma"] = ubicar(sedes, campus, utm)
    dep = dep.to_crs(utm).set_index("nombre").geometry
    for r in sedes[sedes["forma"].notna()].itertuples():
        assert dep[r.departamento].distance(r.forma) <= DENTRO_DEL_PAIS_M, f"{r.id}: el mapa la pone fuera de {r.departamento}"

    e = _espacios(a.salida, pais, utm)
    e = e[~e["fuera"].isin(["pieza", "doble"])].reset_index(drop=True)
    centro = e.representative_point()
    con_contorno = sedes["campus"].notna()
    dentro = {r.id: np.flatnonzero(centro.within(r.forma)) for r in sedes[con_contorno].itertuples()}
    propias = np.unique(np.concatenate(list(dentro.values())))
    assert len(propias) == sum(map(len, dentro.values())), "una instalación quedó en dos campus"

    leer = lambda capa: gpd.read_file(a.datos / f"{pais}_overture.gpkg", layer=capa).to_crs(utm)
    agua, techo = leer("piscinas"), leer("techados").assign(acceso=None)
    techo = techo[~techo["nombre"].str.contains(PARTE_DE_OTRO)]
    otras = pd.concat([agua.assign(clase="piscina", deportes=[["natacion"]] * len(agua)), techo.assign(clase="edificio", deportes=[[]] * len(techo))], ignore_index=True)
    otras["area_m2"], en = otras.area.round(), otras.representative_point()
    otras["sede"] = [next((r.id for r in sedes[con_contorno].itertuples() if q.within(r.forma)), None) for q in en]
    otras = otras[otras["sede"].notna()]

    # ── A pie ───────────────────────────────────────────────────────────────
    red = cargar(a.datos, pais)
    abierta = e["fuera"].isna().to_numpy()
    ajena = ~np.isin(np.arange(len(e)), propias)
    sirve = {g: np.array([capacidad(f, grupo) > 0 for _, f in e.iterrows()]) for g, grupo in GRUPOS.items()}
    hasta = lambda cuales: red.al_mas_cercano(red.entradas(e.geometry[cuales], "pie"), "pie")
    afuera = {g: hasta(abierta & ajena & s) for g, s in sirve.items()}
    ubicadas = sedes[sedes["forma"].notna()].reset_index(drop=True)
    puerta = pd.DataFrame(dict(zip(("sede", "nodo", "m"), red.entradas(ubicadas["forma"], "pie"))))
    pie = {g: (puerta["m"] + v[puerta["nodo"]]).groupby(puerta["sede"]).min() for g, v in afuera.items()}
    pie = {k: {g: int(round(v[i], -1)) if np.isfinite(v[i]) else None for g, v in pie.items()} for i, k in enumerate(ubicadas["id"])}

    departamental, _ = departamentos(a.datos, pais)
    c, _ = poblacion(a.datos, pais, departamental, utm, leer_censo(a.censo / f"{pais}_distritos.csv"))
    hab, casa = c.hab.to_numpy(), red.enganchar(c[["x", "y"]].to_numpy(), "pie")
    metros = lambda cuales: hasta(cuales)[casa[0]] + casa[1]
    t = sirve["todos"]
    hoy, sin, con = metros(abierta & t), metros(abierta & ajena & t), metros((abierta | ~ajena) & t)
    faltan = lambda d, km: int(round(hab[~(d <= km * 1000)].sum()))
    escenario = {str(k): {"sin_espacio_hoy": faltan(hoy, k), "si_las_universitarias_cierran": faltan(sin, k), "si_abren_las_privadas": faltan(con, k)} for k in RADIOS}
    uni = metros(~ajena & t)

    # ── Una entidad por sede ────────────────────────────────────────────────
    limpio = lambda v: None if v is None or (isinstance(v, float) and np.isnan(v)) else v
    # Estas no están en espacios.geojson, así que la página necesita su forma para dibujarlas
    contorno = lambda g: [[round(x, 6), round(y, 6)] for x, y in gpd.GeoSeries([g], crs=utm).to_crs(4326).iloc[0].exterior.coords] if g.geom_type == "Polygon" else None
    entidades = []
    mundo = gpd.GeoSeries([None if g is None else g.simplify(1) for g in sedes["forma"]], crs=utm).to_crs(4326)
    puntos = gpd.GeoSeries([None if g is None else g.representative_point() for g in sedes["forma"]], crs=utm).to_crs(4326)
    for i, r in sedes.iterrows():
        suyas = None
        if r["id"] in dentro:
            suyas = [{"id": f["id"], "nombre": limpio(f["nombre"]), "clase": f["clase"], "estadio": bool(f["estadio"]), "deportes": list(f["deportes"]),
                      "area_m2": limpio(f["area_m2"]) and int(f["area_m2"]), "cerrada": f["fuera"] == "acceso"} for _, f in e.iloc[dentro[r["id"]]].sort_values("area_m2", ascending=False).iterrows()]
            suyas += [{"id": f["id"], "nombre": limpio(f["nombre"]), "clase": f["clase"], "estadio": False, "deportes": f["deportes"], "area_m2": int(f["area_m2"]) or None, "cerrada": f["acceso"] in CERRADOS, "forma": contorno(f.geometry)}
                      for _, f in otras[otras["sede"] == r["id"]].sort_values("area_m2", ascending=False).iterrows()]
        junto = 0 if r["forma"] is None or r["id"] not in dentro else int(((e.distance(r["forma"]) <= JUNTO_M) & ~centro.within(r["forma"]) & ajena).sum())
        dudas = pistas[pistas["sede"] == r["id"]]
        q = puntos[i]
        props = {**{k: limpio(r[k]) for k in ("id", "institucion", "siglas", "tipo", "departamento", "ubicacion", "como")}, "publica": r["publica"] == "si",
                 "matricula_2018": None if pd.isna(r["matricula_2018"]) else int(r["matricula_2018"]), "lat": q and round(q.y, 5), "lng": q and round(q.x, 5),
                 "campus_m2": int(round(r["forma"].area)) if r["id"] in dentro else None, "instalaciones": suyas, "junto": junto,
                 "por_verificar": [{k: limpio(v) for k, v in d.items()} for d in dudas[["que", "fuente", "enlace"]].to_dict("records")], "pie": pie.get(r["id"])}
        geo = None
        if mundo[i] is not None:
            geo = json.loads(gpd.GeoSeries([mundo[i]]).to_json(drop_id=True))["features"][0]["geometry"]
            redondear = lambda x: [redondear(k) for k in x] if isinstance(x, (list, tuple)) else round(x, 5)
            geo["coordinates"] = redondear(geo["coordinates"])
        entidades.append({"type": "Feature", "geometry": geo, "properties": props})

    p = pd.DataFrame([f["properties"] for f in entidades])
    alumnos, n = p["matricula_2018"].fillna(0), p["instalaciones"].map(lambda x: -1 if x is None else len(x))
    grupo = np.select([p["ubicacion"].isna(), n < 0, n == 0], ["sin_ubicar", "sin_contorno", "ninguna_dibujada"], "con_instalaciones")
    todas = pd.DataFrame([x for f in entidades for x in f["properties"]["instalaciones"] or []])
    resumen = {"instituciones": int(p["institucion"].str.split(" · ").str[0].nunique()), "sedes": len(p), "sedes_en_la_lista": int(p["matricula_2018"].notna().sum()),
               "estudiantes_2018": int(alumnos.sum()), "por_situacion": {k: {"sedes": int((grupo == k).sum()), "estudiantes": int(alumnos[grupo == k].sum())} for k in ("con_instalaciones", "ninguna_dibujada", "sin_contorno", "sin_ubicar")},
               "instalaciones": len(todas), "cerradas": int(todas["cerrada"].sum()), "por_clase": {k: int(v) for k, v in todas["clase"].value_counts().items()}, "area_m2": int(todas["area_m2"].fillna(0).sum()),
               "por_deporte": {k: int(v) for k, v in todas["deportes"].map(lambda d: list(d) or ["sin_dato"]).explode().value_counts().items()},
               "por_verificar": len(pistas), "poblacion": int(round(hab.sum())), "viven_cerca": {str(k): int(round(hab[uni <= k * 1000].sum())) for k in RADIOS}, "escenario": escenario}
    destino = a.salida / pais / "universidades.geojson"
    escribir(destino, {"type": "FeatureCollection", "licencia": "Contornos: ODbL 1.0 · © colaboradores de OpenStreetMap, Overture Maps Foundation", "fuente": "Ministerio de Educación, matrícula por institución y sede, 2018", "enlace": LISTA,
                       "resumen": resumen, "features": entidades})
    print(f"{destino.name}: {destino.stat().st_size / 1024:,.0f} KB")
    print(json.dumps(resumen, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
