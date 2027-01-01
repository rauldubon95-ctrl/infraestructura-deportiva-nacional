"""Catálogo territorial de un país: población por territorio y límites provisionales.

  python analisis/territorio.py analisis/datos --pais SV

Escribe:
  supabase/migrations/0004_territorio.sql   catálogo con población de El Salvador (se versiona)
  <datos>/<pais>_territorio.sql             lo mismo para un país sin `migracion` en su archivo (no se versiona)
  <datos>/<pais>_limites.sql                límites provisionales, para cargar con psql (no se versiona)

Población. Si existe datos/censo/<pais>_distritos.csv (analisis/censo.py) se usa ese conteo y se marca «censo».
Si el país no tiene censo en su archivo, se usa su proyección oficial tal cual (poblacion_oficial.py) y se marca «estimada».
Si tiene solo los totales del censo por nivel 1, se ESTIMA: la proyección oficial da el peso de cada territorio dentro de su nivel 1 y el censo da el total.
Supone que los pesos de la proyección siguen vigentes.
"""
import argparse
from itertools import permutations, product
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely

from comun import COLUMNAS, cargar_pais, hdx, leer_censo, norma, territorios

MIGRACIONES = Path(__file__).parent.parent / "supabase/migrations"
raiz = lambda codigo: ".".join(codigo.split(".")[:2])  # territorio de nivel 1 que lo contiene


def proyeccion(pais, filas, datos):
    """Proyección por territorio del último nivel, con los homónimos devueltos a su lugar.

    La tabla de HDX trae territorios con nombre repetido asignados todos al mismo sitio. La misma publicación da el
    total correcto por nivel 1, así que se prueban todas las ubicaciones posibles y se exige que solo una cuadre.
    """
    cfg, ultimo = pais["proyeccion"], len(pais["niveles"])
    t = pd.read_csv(hdx(datos, cfg["conjunto"], cfg["hojas"]))
    t = t[t["T_TL"] > 0]  # los lagos vienen con cero
    uno = pd.read_csv(hdx(datos, cfg["conjunto"], cfg["nivel_1"]))
    cod1 = {norma(n): c for c, nivel, _, n in filas if nivel == 1}
    meta = {cod1[norma(n)]: int(v) for n, v in zip(uno["ADM1_ES"], uno["T_TL"])}
    assert set(meta) == set(cod1.values()) and sum(meta.values()) == t["T_TL"].sum(), "la proyección no cuadra consigo misma"

    hojas = {c: norma(n) for c, nivel, _, n in filas if nivel == ultimo}
    alias = {norma(k): norma(v) for k, v in cfg["alias"].items()}
    por_clave = {(raiz(c), n): c for c, n in hojas.items()}
    assert len(por_clave) == len(hojas), "dos territorios con el mismo nombre en el mismo nivel 1"
    grupos = {}
    for d, n, v in zip(t["ADM1_ES"], t["ADM3_ES"], t["T_TL"]):
        clave = (cod1[norma(d)], alias.get(norma(n), norma(n)))
        assert clave in por_clave, f"«{n}» de {d} no está en el catálogo: agréguelo en alias"
        grupos.setdefault(por_clave[clave], []).append(int(v))
    pob = {c: v[0] for c, v in grupos.items() if len(v) == 1}
    libres = [c for c in hojas if c not in grupos]
    opciones = []
    for c, valores in grupos.items():
        if len(valores) > 1:
            lugares = [c] + [x for x in libres if (hojas[x] + " ").startswith(hojas[c] + " ")]
            assert len(lugares) == len(valores), f"no se sabe adónde van los homónimos de {c}: {lugares}"
            opciones.append([dict(zip(lugares, p)) for p in permutations(valores)])
    soluciones = []
    for combinacion in product(*opciones):
        prueba = pob | {k: v for d in combinacion for k, v in d.items()}
        suma = dict.fromkeys(meta, 0)
        for c, v in prueba.items():
            suma[raiz(c)] += v
        if suma == meta:
            soluciones.append(prueba)
    assert len(soluciones) == 1, f"{len(soluciones)} maneras de ubicar los homónimos; debe haber una"
    assert set(soluciones[0]) == set(hojas), "quedaron territorios sin población"
    print(f"Homónimos reubicados: {len(libres)} · combinaciones probadas: {np.prod([len(o) for o in opciones], dtype=int)} · que cuadran: 1")
    return soluciones[0]


def repartir(pesos, total):
    """Reparte un entero en proporción a los pesos sin perder ni una persona (mayor residuo)."""
    p = pd.Series(pesos, dtype=float)
    ideal = p * total / p.sum()
    base = np.floor(ideal).astype(int)
    faltan = int(total - base.sum())
    base[(ideal - base).sort_values(ascending=False, kind="stable").index[:faltan]] += 1
    return base.to_dict()


def por_hoja(ruta, filas, ultimo):
    """Población por territorio del último nivel. Se exige que la tabla y el catálogo tengan los mismos, en el mismo lugar."""
    ascendencia = {c: (norma(n),) if nivel == 1 else (norma(n), padre) for c, nivel, padre, n in filas}

    def clave(c):
        return () if c is None else (*clave(ascendencia[c][1] if len(ascendencia[c]) > 1 else None), ascendencia[c][0])
    codigo = {clave(c): c for c, nivel, *_ in filas if nivel == ultimo}
    t = leer_censo(ruta)
    hojas = {codigo.get(tuple(norma(getattr(f, x)) for x in COLUMNAS[:ultimo]), f.codigo): int(f.habitantes) for f in t.itertuples()}
    assert set(hojas) == set(codigo.values()), f"la población y el catálogo no coinciden: {set(hojas) ^ set(codigo.values())}"
    return hojas


def poblacion(pais, filas, datos, propio):
    ultimo = len(pais["niveles"])
    cod1 = {n: c for c, nivel, _, n in filas if nivel == 1}
    censo = {cod1[n]: v for n, v in pais["censo"]["nivel_1"].items()} if "censo" in pais else {}
    assert not censo or set(censo) == set(cod1.values())
    if not censo:
        hojas = por_hoja(datos / f"{pais['codigo']}_distritos.csv", filas, ultimo)
        tipo, fuente = "estimada", pais["proyeccion"]["fuente"]
    elif propio.exists():
        hojas = por_hoja(propio, filas, ultimo)
        tipo, fuente = "censo", pais["censo"]["fuente"]
    else:
        pesos = proyeccion(pais, filas, datos)
        hojas = {}
        for c1, total in censo.items():
            hojas |= repartir({c: v for c, v in pesos.items() if raiz(c) == c1}, total)
        tipo, fuente = "estimada", f"{pais['proyeccion']['fuente']}, ajustada a {pais['censo']['fuente']}"
    total = {}
    for c, v in hojas.items():
        partes = c.split(".")
        for i in range(2, len(partes) + 1):
            total[".".join(partes[:i])] = total.get(".".join(partes[:i]), 0) + v
    assert all(total[c] == v for c, v in censo.items()), "la suma no coincide con el censo por nivel 1"
    return total, tipo, fuente


def limites(pais, filas, datos):
    """Empareja los polígonos abiertos con el catálogo. Lo que no se reconoce se informa; no se asigna a ojo."""
    cfg, ultimo = pais["limites"], len(pais["niveles"])
    lim = gpd.read_file(datos / f"{pais['codigo']}_overture.gpkg", layer="limites")
    uno = lim[lim["subtype"] == cfg["subtipo_nivel_1"]]
    cod1 = {norma(n): c for c, nivel, _, n in filas if nivel == 1}
    uno = gpd.GeoDataFrame({"n1": [cod1[norma(n.replace(cfg["prefijo_nivel_1"], ""))] for n in uno["nombre"]]}, geometry=uno.geometry.values, crs=4326)
    h = lim[lim["subtype"] == cfg["subtipo_hoja"]].reset_index(drop=True)
    dentro = gpd.sjoin(h[["geometry"]].set_geometry(h.representative_point()), uno, predicate="within")
    h["n1"] = dentro[~dentro.index.duplicated()]["n1"]
    por_clave = {(raiz(c), norma(n)): c for c, nivel, _, n in filas if nivel == ultimo}
    # alias: «nivel 1 donde cae|nombre en la fuente» → código. Se revisaron uno por uno.
    alias = {tuple(norma(x) for x in k.split("|")): v for k, v in cfg["alias"].items()}
    nombre1 = {c: norma(n) for c, nivel, _, n in filas if nivel == 1}
    h["codigo"] = [alias.get((nombre1.get(a, ""), norma(b)), por_clave.get((a, norma(b)))) for a, b in zip(h["n1"], h["nombre"])]
    todos = set(por_clave.values())
    assert set(alias.values()) <= todos, f"alias con código inexistente: {set(alias.values()) - todos}"
    sin_nombre = h[h["codigo"].isna()]
    raros = [n for n in sin_nombre["nombre"].map(norma) if n not in ("", "null")]
    assert not raros, f"nombres sin reconocer: {raros}"
    h = h[h["codigo"].notna()].copy()
    h["geometry"] = h.make_valid()
    u = h.dissolve("codigo")[["geometry"]]
    u["geometry"] = [shapely.multipolygons([p for p in shapely.get_parts(g) if p.geom_type == "Polygon"]) for g in u.make_valid()]
    assert u.is_valid.all() and set(u.index) <= todos
    km2 = sin_nombre.to_crs(lim.estimate_utm_crs()).area.sum() / 1e6
    print(f"Límites provisionales: {len(u)} de {len(todos)} · sin límite: {', '.join(sorted(todos - set(u.index))) or 'ninguno'} · "
          f"polígonos de la fuente sin nombre, no asignados: {len(sin_nombre)} ({km2:,.0f} km²)")
    return u.sort_index()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--censo", type=Path, default=Path("datos/censo"))
    a = ap.parse_args()
    pais = cargar_pais(a.pais)
    filas = territorios(pais)
    pob, tipo, fuente = poblacion(pais, filas, a.datos, a.censo / f"{pais['codigo']}_distritos.csv")
    q = lambda s: "null" if s is None else "'" + str(s).replace("'", "''") + "'"
    x0, y0, x1, y1 = pais["caja"]
    cuantos = [sum(f[1] == i + 1 for f in filas) for i in range(len(pais["niveles"]))]
    uno = ("censo", pais["censo"]["fuente"]) if "censo" in pais else (tipo, fuente)
    lineas = ",\n".join(f"({q(c)}, {nivel}, {q(padre)}, {q(n)}, {pob[c]})" for c, nivel, padre, n in filas)
    elegir = lambda primero, resto: primero if primero == resto else f"case v.nivel when 1 then {primero} else {resto} end"
    salida = MIGRACIONES / pais["migracion"] if "migracion" in pais else a.datos / f"{pais['codigo']}_territorio.sql"
    salida.write_text(f"""-- {'0004' if 'migracion' in pais else 'Demostración'} · {pais['nombre']}: {', '.join(f'{k} de nivel {i + 1} ({n})' for i, (k, n) in enumerate(zip(cuantos, pais['niveles'])))}
-- GENERADO por analisis/territorio.py desde analisis/paises/{pais['codigo']}.json. No editar a mano.
-- Población de nivel 1: {'del censo' if uno[0] == 'censo' else uno[0]}. De los demás niveles: {'del censo' if tipo == 'censo' else tipo}. Los límites se cargan aparte.
insert into public.paises (codigo, nombre, niveles, caja) values
({q(pais['codigo'])}, {q(pais['nombre'])}, array[{', '.join(map(q, pais['niveles']))}], extensions.st_makeenvelope({x0}, {y0}, {x1}, {y1}, 4326));
insert into public.territorios (codigo, pais, nivel, padre, nombre, poblacion, poblacion_tipo, poblacion_fuente)
select v.codigo, {q(pais['codigo'])}, v.nivel, v.padre, v.nombre, v.poblacion,
       {elegir(q(uno[0]), q(tipo))},
       {elegir(q(uno[1]), q(fuente))}
from (values
{lineas}
) as v (codigo, nivel, padre, nombre, poblacion);
""", encoding="utf-8")
    print(f"Población {tipo}: {sum(v for c, v in pob.items() if c.count('.') == 1):,} en {cuantos[-1]} de {cuantos[-1]} territorios del último nivel")
    u = limites(pais, filas, a.datos)
    destino = a.datos / f"{pais['codigo']}_limites.sql"
    # OpenStreetMap obliga a atribuir y compartir igual: van en su propia tabla y no se mezclan con el inventario
    destino.write_text("begin;\n" + "".join(
        f"insert into public.limites (territorio, geom, fuente, licencia) values ({q(c)}, '{shapely.to_wkb(shapely.set_srid(g, 4326), hex=True, include_srid=True)}', "
        f"{q(pais['limites']['fuente'])}, {q(pais['limites']['licencia'])}) on conflict (territorio) do update set geom = excluded.geom, fuente = excluded.fuente, "
        "licencia = excluded.licencia where not limites.oficial;\n" for c, g in zip(u.index, u.geometry)) + "commit;\n")
    print(f"{salida.name}: {salida.stat().st_size // 1024} KB · {destino.name}: {destino.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
