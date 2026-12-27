"""Presión de población sobre los espacios deportivos y oportunidad de práctica por lugar.

  python analisis/presion.py analisis/datos --salida datos/analisis

Nivel comunitario (cancha a la que se llega a pie), por la red de calles. Escribe en datos/analisis/<pais>/:
  espacios.json  personas que dependen de cada espacio, por deporte y radio
  celdas.json    jugadores simultáneos disponibles por cada 10,000 habitantes, por deporte y radio
  resumen.json   cifras por departamento y municipio, sensibilidad y ajustes hechos

Método: 2SFCA con decaimiento gaussiano y su forma invertida (Wang, 2018). La gente se reparte entre
las opciones que tiene a su alcance, en proporción a la capacidad y la cercanía de cada una.
Todo se calcula también en línea recta, que es el piso: nadie camina menos que eso. Por calle puede salir
de más donde hay veredas sin mapear.
Las horas de uso no entran aquí: multiplican todo por igual, y la página deja cambiarlas.

SUPUESTOS, no mediciones: radios, jugadores por espacio y que un espacio sin etiqueta de acceso está abierto.
"""
import argparse
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix
from scipy.spatial import cKDTree
from scipy.stats import spearmanr

from comun import GRUPOS, RADIOS, capacidad, cuadricula, departamentos, escribir, escribir_celdas, leer_censo, oferta, poblacion
from red import cargar

MARGEN = 0.05  # supuesto: a menos de 5 % del país, un territorio se toma como igual

def decaimiento(d, r):
    """Gaussiano de la familia 2SFCA: 1 junto al espacio, 0 en el borde del radio."""
    return np.where(d <= r, (np.exp(-0.5 * (d / r) ** 2) - np.exp(-0.5)) / (1 - np.exp(-0.5)), 0)


def en_recta(xy_pob, xy_esp, tope):
    """Parejas (punto, espacio, metros) en línea recta."""
    cerca = cKDTree(xy_pob).query_ball_point(xy_esp, tope)
    j = np.repeat(np.arange(len(xy_esp)), [len(c) for c in cerca])
    i = np.concatenate([np.asarray(c, dtype=int) for c in cerca]) if len(j) else np.array([], int)
    return i, j, np.linalg.norm(xy_pob[i] - xy_esp[j], axis=1)


def sin_decaimiento(d, r):
    """Dentro del radio todo pesa igual: el 2SFCA original. Sirve para saber cuánto depende un resultado de la curva."""
    return (d <= r).astype(float)


def radio_variable(pares, n, radios_m):
    """Para cada punto, el menor de los radios con el que alcanza algún lugar; el mayor si con ninguno.

    Quien tiene poco cerca viaja más. McGrail (2012) muestra que un solo radio para todo el territorio castiga a las afueras de las ciudades.
    La regla es nuestra, más simple que las que él compara.
    """
    cerca, radios = np.full(n, np.inf), np.sort(np.asarray(radios_m, float))
    np.minimum.at(cerca, pares[0], pares[2])
    return radios[np.minimum(np.searchsorted(radios, cerca, side="right"), len(radios) - 1)]


def modelo(pares, hab, cap, r_m, peso=decaimiento):
    """Devuelve (personas que dependen de cada espacio, jugadores simultáneos por habitante en cada punto). `r_m`: un radio para todos o uno por punto."""
    i, j, d = pares
    r = np.broadcast_to(r_m, len(hab))[i]
    s = d < r  # en el borde exacto el peso es cero: no cuenta como opción
    f = csr_matrix((peso(d[s], r[s]), (i[s], j[s])), shape=(len(hab), len(cap)))
    oferta_ = f @ cap                      # capacidad al alcance de cada punto
    demanda = f.T @ hab                    # población al alcance de cada espacio
    con = np.divide(hab, oferta_, out=np.zeros_like(hab), where=oferta_ > 0)
    dependen = cap * (f.T @ con)           # cada punto reparte a su gente entre sus opciones
    por_hab = f @ np.divide(cap, demanda, out=np.zeros_like(cap), where=demanda > 0)
    # Lo que se reparte tiene que sumar lo que había
    assert np.isclose(dependen.sum(), hab[oferta_ > 0].sum()), "se perdió población en el reparto"
    assert np.isclose((por_hab * hab).sum(), cap[demanda > 0].sum()), "se perdió capacidad en el reparto"
    return dependen, por_hab


def firme(razones):
    """¿El territorio queda siempre del mismo lado del país? `razones`: su cifra entre la del país, una por cada forma de medir.

    `lado` es 1 o -1 solo si en todas se aparta más de MARGEN hacia ese lado. `veces`: la menor y la mayor; nulo si no tiene límite.
    """
    r = np.asarray(razones, float)
    mas, menos = int((r > 1 + MARGEN).sum()), int((r < 1 / (1 + MARGEN)).sum())
    return {"mas": mas, "menos": menos, "lado": 1 if mas == len(r) else -1 if menos == len(r) else 0, "veces": [round(float(x), 2) if np.isfinite(x) else None for x in (r.min(), r.max())]}


def concentracion(e, gente):
    """¿La capacidad de cada deporte está donde vive la gente? Se mira en los dos departamentos con más baloncesto.

    `pct_limite` es el caso que más acerca las dos cifras: que todo espacio sin deporte registrado sea de ese deporte, del lado que menos conviene a la conclusión.
    """
    basquet = pd.Series([capacidad(f, GRUPOS["baloncesto"]) for _, f in e.iterrows()], e.index).groupby(e["departamento"]).sum()
    pareja = sorted(basquet.nlargest(2).index)
    dentro, sin = e["departamento"].isin(pareja).to_numpy(), np.array([(set(d) or {"sin_dato"}) == {"sin_dato"} for d in e["deportes"]])
    vive, salida = 100 * gente[pareja].sum() / gente.sum(), {"departamentos": pareja}
    for g, uno in (("futbol", "futbol"), ("baloncesto", "baloncesto")):
        cap = np.array([capacidad(f, GRUPOS[g]) for _, f in e.iterrows()], float)
        pct = 100 * cap[dentro].sum() / cap.sum()
        dudosos = sin & (dentro if pct < vive else ~dentro)
        cap[dudosos] = [capacidad({"deportes": [uno], "area_m2": x}, GRUPOS[g]) for x in e.loc[dudosos, "area_m2"]]
        salida[g] = {"pct_capacidad": round(float(pct), 1), "pct_limite": round(float(100 * cap[dentro].sum() / cap.sum()), 1)}
    return {**salida, "pct_gente": round(float(vive), 1), "sin_deporte": int(sin.sum())}


def caso_a_mano():
    """100 personas junto a dos canchas iguales y 50 fuera de alcance: 50 y 50, y nadie cuenta de más."""
    pob, hab, esp = np.array([[0., 0.], [9000., 0.]]), np.array([100., 50.]), np.array([[0., 0.], [0., 0.]])
    dep, por = modelo(en_recta(pob, esp, 1000), hab, np.array([10., 10.]), 1000)
    assert np.allclose(dep, [50, 50]) and np.allclose(por, [0.2, 0])
    # Con radio variable, el de 9 km sale a buscarlas y el otro no cambia: 75 y 75. Sin decaimiento, cada quien recibe lo mismo
    pares = en_recta(pob, esp, 10000)
    r = radio_variable(pares, 2, (1000, 10000))
    assert np.allclose(r, [1000, 10000])
    dep, por = modelo(pares, hab, np.array([10., 10.]), r, sin_decaimiento)
    assert np.allclose(dep, [75, 75]) and np.allclose(por, [20 / 150] * 2)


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
    destino.mkdir(parents=True, exist_ok=True)

    dep, utm = departamentos(a.datos, pais)
    censo = leer_censo(a.censo / f"{pais}_distritos.csv")
    c, ajuste = poblacion(a.datos, pais, dep, utm, censo)
    hab, xy = c.hab.to_numpy(), c[["x", "y"]].to_numpy()
    e, conteo = oferta(a.capas, pais, utm)
    nombres = sorted(censo["departamento"].unique())
    claves, base, ll = cuadricula(c, utm, nombres)

    red, tope = cargar(a.datos, pais), max(RADIOS) * 1000
    casa, llegada = red.enganchar(xy, "pie"), red.entradas(e.geometry, "pie")
    centro = e.representative_point()
    formas = {"calle": red.pares(casa, llegada, tope), "recta": en_recta(xy, np.c_[centro.x, centro.y], tope)}

    filas = {f["id"]: {"departamento": f["departamento"], "jugadores": {}, "dependen": {}} for _, f in e.iterrows()}
    columnas, total, curva, por = {}, {}, {}, {"departamentos": {}, "municipios": {}}
    rho = lambda x, y: round(float(spearmanr(x, y)[0]), 2)
    zonas = {"departamentos": (c.dep.to_numpy(), nombres), "municipios": (c.muni.to_numpy(), sorted(censo["muni"].unique()))}
    for g, grupo in GRUPOS.items():
        cap = np.array([capacidad(f, grupo) for _, f in e.iterrows()], float)
        for f, k in zip(e["id"], cap):
            if k:
                filas[f]["jugadores"][g] = int(k)
        en_dep = e["departamento"].to_numpy()
        for r in RADIOS:
            recta = modelo(formas["recta"], hab, cap, r * 1000)[1]
            dependen, por_hab = modelo(formas["calle"], hab, cap, r * 1000)
            for f, k, n in zip(e["id"], cap, dependen):
                if k:
                    filas[f]["dependen"].setdefault(g, []).append(int(round(n)))
            celda = ((por_hab * c["hab"]).groupby(claves).sum() / base * 1e4).to_numpy()
            # Lo muy bajo no se redondea a cero: cero significa «no tiene ninguno»
            columnas[f"{g}-{r}"] = np.where(celda > 0, np.maximum(celda.round(1), 0.1), 0)

            def medir(sel, sel_e=None):
                h, v = hab[sel], por_hab[sel]
                pct = lambda x: round(100 * float(h[x[sel] == 0].sum() / h.sum()), 1)
                m = {"habitantes": int(round(h.sum())), "sin_espacio": int(round(h[v == 0].sum())), "pct_sin_espacio": pct(por_hab), "pct_sin_espacio_recta": pct(recta)}
                if sel_e is not None:
                    m |= {"espacios": int(sel_e.sum()), "jugadores": int(cap[sel_e].sum()), "dependen_por_espacio": int(round(dependen[sel_e].mean())) if sel_e.any() else None}
                return m
            total.setdefault(g, {})[str(r)] = medir(np.ones(len(hab), bool), cap > 0)
            for tipo, (zona, lista) in zonas.items():
                for z in lista:
                    por[tipo].setdefault(z, {}).setdefault(g, {})[str(r)] = medir(zona == z, (en_dep == z) & (cap > 0) if tipo == "departamentos" else None)

        # «Sin espacio» no depende de la curva; los jugadores por persona sí. ¿Cambia el orden de los departamentos sin decaimiento, o con radio variable?
        por_dep = lambda v: [float(np.average(v[c.dep == d], weights=hab[c.dep == d])) for d in nombres]
        base_ = {r: por_dep(modelo(formas["calle"], hab, cap, r * 1000)[1]) for r in RADIOS}
        variable = por_dep(modelo(formas["calle"], hab, cap, radio_variable(formas["calle"], len(hab), [r * 1000 for r in RADIOS]))[1])
        curva[g] = {f"jugadores por persona, {r} km: con y sin decaimiento": rho(base_[r], por_dep(modelo(formas["calle"], hab, cap, r * 1000, sin_decaimiento)[1])) for r in RADIOS} \
            | {f"jugadores por persona: {r} km y radio variable": rho(base_[r], variable) for r in RADIOS}

    # ¿El orden de los departamentos se sostiene al cambiar el radio? ¿Y al pasar de línea recta a calle?
    pd_ = por["departamentos"]
    serie = lambda g, r, k="pct_sin_espacio": [pd_[d][g][str(r)][k] for d in nombres]
    orden = {g: {f"{x} y {y} km": rho(serie(g, x), serie(g, y)) for x, y in ((1, 2), (2, 3), (1, 3))}
             | {f"calle y recta, {r} km": rho(serie(g, r), serie(g, r, "pct_sin_espacio_recta")) for r in RADIOS} | curva[g] for g in GRUPOS}
    # Seis formas: tres radios, por calle y en línea recta. Se compara lo publicado, para que cualquiera pueda rehacerlo
    medidas = [(str(r), k) for r in RADIOS for k in ("pct_sin_espacio", "pct_sin_espacio_recta")]
    for x in (x for tipo in por.values() for x in tipo.values()):
        x["firme"] = {g: firme([x[g][r][k] / total[g][r][k] for r, k in medidas]) for g in GRUPOS}
    ficha = censo.groupby("muni").agg(nombre=("municipio", "first"), departamento=("departamento", "first"))
    por["municipios"] = {k: {**ficha.loc[k].to_dict(), **v} for k, v in por["municipios"].items()}
    junto = concentracion(e, censo.groupby("departamento")["habitantes"].sum())
    escribir(destino / "espacios.json", filas)
    escribir_celdas(destino / "celdas.json", base, ll, nombres, columnas)
    escribir(destino / "resumen.json", {"pais": a.pais, "radios_km": RADIOS, "poblacion": int(censo["habitantes"].sum()), "ajuste_censo": ajuste, **conteo,
                                        "concentracion": junto, "total": total, **por, "concordancia": orden})
    print(f"Población {hab.sum():,.0f} · ajuste {ajuste} · {conteo}")
    print(f"Acceso a la red: casas mediana {np.median(casa[1]):.0f} m, p99 {np.quantile(casa[1], .99):.0f} m · espacios: {len(llegada[1]) / len(e):.1f} entradas de media, sin calle a menos de 200 m {(pd.Series(llegada[2]).groupby(llegada[0]).min() > 200).sum()}")
    for g in GRUPOS:
        for r in RADIOS:
            s = total[g][str(r)]
            print(f"{g:<11}{r} km · sin ninguno {s['pct_sin_espacio']:>5} % por calle, {s['pct_sin_espacio_recta']:>5} % en recta · {s['dependen_por_espacio']:,} personas por espacio")
    print("Concentración:", junto)
    print("Concordancia del orden de departamentos:", orden)
    for lado, texto in ((1, "más gente sin espacio que el país"), (-1, "menos")):
        print(f"{texto}, en las {len(medidas)} formas:", [d for d in nombres if pd_[d]["firme"]["todos"]["lado"] == lado], "· municipios:", sum(m["firme"]["todos"]["lado"] == lado for m in por["municipios"].values()))
    print("KB:", {f.name: f.stat().st_size // 1024 for f in sorted(destino.iterdir())})


if __name__ == "__main__":
    main()
