"""Red vial como grafo: distancias por calle, a pie y en carro.

  python analisis/red.py analisis/datos --salida datos/analisis

Escribe datos/analisis/<pais>/red.bin.br, el grafo con el que el servidor traza rutas. Es el mismo que usa
presion.py: lo que se dibuja en el mapa y lo que dicen las cifras salen de la misma red.

La red viene de Overture (OpenStreetMap, ODbL). SUPUESTOS, no mediciones: a pie se puede ir por toda vía que
no sea autopista, y a un predio se entra desde cualquier calle pegada a él (no se sabe dónde está el portón);
las velocidades en carro son por tipo de vía y SIN tráfico. No incluye ninguna ruta de bus.
"""
import argparse
import json
import subprocess
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import shapely
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

A_PIE_KMH = 4.5
# Velocidad de recorrido supuesta, por debajo de la señalizada (en troncales la mediana señalizada es 80)
KMH = {"motorway": 75, "trunk": 60, "primary": 50, "secondary": 45, "tertiary": 35, "unclassified": 25, "residential": 20,
       "living_street": 12, "service": 15, "track": 12, "unknown": 20}
CLASES = ["motorway", "trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "service", "track", "unknown",
          "footway", "pedestrian", "path", "steps", "cycleway", "bridleway"]
TRAMO_M = 150        # los tramos largos se parten: si no, una casa a media carretera se engancharía en un cruce lejano
MIN_NODOS = 150      # pedazos sueltos más pequeños se descartan: suelen ser errores de dibujo
ORILLA_M = 30        # a un predio se entra desde cualquier calle que pase a esta distancia de su orilla
IDA, VUELTA, PIE = 1, 2, 4  # permisos de cada tramo


def permisos(clase, restricciones):
    carro = clase in KMH
    ida, vuelta, pie = carro, carro, clase != "motorway"
    for r in (restricciones if restricciones is not None else ()):
        if r["access_type"] != "denied" or r.get("between") is not None:
            continue
        cuando = r["when"] or {}
        modos = cuando.get("mode")
        if any(cuando.get(k) is not None for k in ("during", "using", "recognized", "vehicle")):
            continue
        toca = lambda *m: modos is None or any(x in modos for x in m)
        if toca("motor_vehicle", "car", "vehicle"):
            ida &= cuando.get("heading") == "backward"
            vuelta &= cuando.get("heading") == "forward"
        if cuando.get("heading") is None and toca("foot"):
            pie = False
    return IDA * ida | VUELTA * vuelta | PIE * pie


class Red:
    """Nodos en metros (xy) y tramos (a, b, largo, clase, permisos)."""

    def __init__(self, xy, a, b, largo, clase, permiso):
        self.xy, self.a, self.b, self.largo, self.clase, self.permiso = xy, a, b, largo, clase, permiso
        kmh = np.array([KMH.get(c, 0) for c in CLASES], float)[clase]
        self.minutos = np.divide(largo, kmh * 1000 / 60, out=np.zeros(len(largo)), where=kmh > 0)
        self.nodos_pie = self._nodos(PIE)
        self.nodos_carro = self._nodos(IDA | VUELTA)

    def _nodos(self, cual):
        s = (self.permiso & cual) > 0
        return np.unique(np.r_[self.a[s], self.b[s]])

    def matriz(self, modo):
        """modo: 'pie' en metros, 'carro' en minutos, 'carro_m' en metros. Los tramos paralelos se quedan con el menor."""
        n = len(self.xy)
        if modo == "pie":
            s = (self.permiso & PIE) > 0
            f, t, v = np.r_[self.a[s], self.b[s]], np.r_[self.b[s], self.a[s]], np.r_[self.largo[s], self.largo[s]]
        else:
            i, r = (self.permiso & IDA) > 0, (self.permiso & VUELTA) > 0
            w = self.minutos if modo == "carro" else self.largo
            f, t, v = np.r_[self.a[i], self.b[r]], np.r_[self.b[i], self.a[r]], np.r_[w[i], w[r]]
        d = pd.DataFrame({"f": f, "t": t, "v": np.maximum(v, 1e-6)}).groupby(["f", "t"], as_index=False)["v"].min()
        return csr_matrix((d.v, (d.f, d.t)), shape=(n, n))

    def enganchar(self, puntos, modo):
        """Nodo más cercano de la red de ese modo y metros en línea recta hasta él."""
        nodos = self.nodos_pie if modo == "pie" else self.nodos_carro
        d, i = cKDTree(self.xy[nodos]).query(puntos)
        return nodos[i], d

    def entradas(self, formas, modo, orilla=ORILLA_M):
        """Por dónde se entra a cada predio: (predio, nodo, metros). Los dos extremos de cada tramo a menos de `orilla`,
        con lo que hay que caminar por él. Si no hay ninguna calle pegada, el nodo más cercano."""
        formas = np.asarray(formas)
        nodos = self.nodos_pie if modo == "pie" else self.nodos_carro
        s = np.flatnonzero(self.permiso & (PIE if modo == "pie" else IDA | VUELTA))
        lineas = shapely.linestrings(np.stack([self.xy[self.a[s]], self.xy[self.b[s]]], axis=1))
        q, t = shapely.STRtree(lineas).query(formas, predicate="dwithin", distance=orilla)
        corta = shapely.shortest_line(formas[q], lineas[t])
        pie, tramo = shapely.get_point(corta, -1), s[t]
        hasta = lambda extremo: shapely.length(corta) + shapely.distance(pie, shapely.points(self.xy[extremo[tramo]]))
        lejos = np.setdiff1d(np.arange(len(formas)), q)
        i, d = shapely.STRtree(shapely.points(self.xy[nodos])).query_nearest(formas[lejos], return_distance=True, all_matches=False)
        e = pd.DataFrame({"predio": np.r_[lejos[i[0]], q, q], "nodo": np.r_[nodos[i[1]], self.a[tramo], self.b[tramo]], "m": np.r_[d, hasta(self.a), hasta(self.b)]})
        e = e.groupby(["predio", "nodo"], as_index=False)["m"].min()
        assert e["predio"].nunique() == len(formas), "hay predios sin entrada"
        return e["predio"].to_numpy(), e["nodo"].to_numpy(), e["m"].to_numpy()

    def al_mas_cercano(self, destinos, modo):
        """Costo desde cada nodo hasta el destino más cercano. `destinos`: lo que devuelve entradas()."""
        _, nodo, acceso = destinos
        m = self.matriz(modo)
        n = m.shape[0]
        # Un nodo extra une todos los destinos; se recorre al revés para que cuenten los sentidos de circulación
        costo = acceso if modo != "carro" else acceso / (A_PIE_KMH * 1000 / 60)
        extra = pd.DataFrame({"n": nodo, "c": np.maximum(costo, 1e-6)}).groupby("n", as_index=False)["c"].min()
        t = m.T.tocoo()
        g = csr_matrix((np.r_[t.data, extra.c], (np.r_[t.row, np.full(len(extra), n)], np.r_[t.col, extra.n])), shape=(n + 1, n + 1))
        return dijkstra(g, indices=n)[:n]

    def pares(self, origenes, destinos, tope, modo="pie", lote=64):
        """Todas las parejas (origen, destino, metros) a menos de `tope`, a pie o en carro («carro_m»). Origen: nodo y metros; destino: entradas()."""
        (no, ao), (predio, nodo, acceso) = origenes, destinos
        m, i, j, d = self.matriz(modo), [], [], []
        m = (m if modo == "pie" else m.T).tocoo()  # se recorre desde el destino: en carro, al revés, para que cuenten los sentidos de circulación
        # Cada destino es un nodo extra del que solo se sale: así un predio con varias entradas no sirve de atajo
        n, total = m.shape[0], int(predio.max()) + 1
        g = csr_matrix((np.r_[m.data, np.maximum(acceso, 1e-6)], (np.r_[m.row, n + predio], np.r_[m.col, nodo])), shape=(n + total,) * 2)
        for k in range(0, total, lote):
            t = dijkstra(g, indices=n + np.arange(k, min(k + lote, total)), limit=tope)[:, no] + ao
            jj, ii = np.nonzero(t <= tope)
            i.append(ii); j.append(jj + k); d.append(t[jj, ii])
        return np.concatenate(i), np.concatenate(j), np.concatenate(d)


def construir(vias, utm):
    v = vias.to_crs(utm)
    coord, de = shapely.get_coordinates(v.geometry.to_numpy(), return_index=True)
    corte = np.r_[0, np.flatnonzero(np.diff(de)) + 1, len(de)]
    indice, xy, a, b, largo, clase, permiso = {}, [], [], [], [], [], []

    def nodo(clave, p):
        i = indice.get(clave)
        if i is None:
            i = indice[clave] = len(xy)
            xy.append(p)
        return i

    for k, (con, cl, res) in enumerate(zip(v["connectors"], v["class"], v["access_restrictions"])):
        p = coord[corte[k]:corte[k + 1]]
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        if s[-1] <= 0:
            continue
        permiso_k = permisos(cl, res)
        if not permiso_k:
            continue
        en = sorted({(min(max(c["at"], 0), 1) * s[-1], c["connector_id"]) for c in con})
        for (s0, c0), (s1, c1) in zip(en, en[1:]):
            if c0 == c1 or s1 - s0 <= 0:
                continue
            n = int(np.ceil((s1 - s0) / TRAMO_M))
            pasos = np.linspace(s0, s1, n + 1)
            px, py = np.interp(pasos, s, p[:, 0]), np.interp(pasos, s, p[:, 1])
            claves = [c0, *((k, c0, q) for q in range(1, n)), c1]
            ids = [nodo(c, (x, y)) for c, x, y in zip(claves, px, py)]
            for i, j in zip(ids, ids[1:]):
                a.append(i); b.append(j); largo.append((s1 - s0) / n); clase.append(CLASES.index(cl)); permiso.append(permiso_k)
    xy, a, b = np.array(xy), np.array(a), np.array(b)
    largo, clase, permiso = np.array(largo), np.array(clase, np.uint8), np.array(permiso, np.uint8)

    # Fuera los pedazos sueltos; las islas con red propia se quedan
    _, comp = connected_components(csr_matrix((np.ones(len(a)), (a, b)), shape=(len(xy),) * 2), directed=False)
    grande = np.bincount(comp) >= MIN_NODOS
    quedan = grande[comp]
    s = quedan[a]
    info = {"km_descartados_por_sueltos": round(float(largo[~s].sum()) / 1000), "pedazos": int(grande.sum())}
    # Orden espacial: los nodos vecinos quedan juntos y el archivo comprime mejor
    q = np.flatnonzero(quedan)
    q = q[np.argsort(gpd.GeoSeries(gpd.points_from_xy(*xy[q].T)).hilbert_distance().to_numpy())]
    nuevo = np.full(len(xy), -1)
    nuevo[q] = np.arange(len(q))
    a, b = nuevo[a[s]], nuevo[b[s]]
    orden = np.lexsort((b, a))
    r = Red(xy[q], a[orden], b[orden], largo[s][orden], clase[s][orden], permiso[s][orden])
    info |= {"nodos": len(r.xy), "tramos": len(r.a), "km": round(float(r.largo.sum()) / 1000)}
    return r, info


def cargar(datos, pais):
    z = np.load(datos / f"{pais}_red.npz")
    return Red(*(z[k] for k in ("xy", "a", "b", "largo", "clase", "permiso")))


def guardar(red, utm, ruta):
    """Binario que lee lib/red.ts: cabecera (nodos, tramos) y columnas; diferencias para que comprima bien."""
    ll = gpd.GeoSeries(gpd.points_from_xy(*red.xy.T), crs=utm).to_crs(4326)
    dif = lambda x: np.diff(np.r_[0, np.asarray(x, np.int64)]).astype("<i4").tobytes()
    crudo = b"".join([np.array([len(red.xy), len(red.a)], "<i4").tobytes(), dif(np.round(ll.y * 1e5)), dif(np.round(ll.x * 1e5)),
                      dif(red.a), (red.b - red.a).astype("<i4").tobytes(), np.round(red.largo * 10).astype("<u2").tobytes(),
                      red.clase.tobytes(), red.permiso.tobytes()])
    subprocess.run(["node", "-e", "const z=require('zlib'),f=require('fs');f.writeFileSync(process.argv[1],z.brotliCompressSync(f.readFileSync(0),"
                    "{params:{[z.constants.BROTLI_PARAM_QUALITY]:9,[z.constants.BROTLI_PARAM_LGWIN]:24}}))", str(ruta)], input=crudo, check=True)
    return len(crudo), ruta.stat().st_size


def caso_a_mano():
    """Cuadra de 100 m con un atajo de un solo sentido: a pie 100 en ambas direcciones; en carro, el regreso da la vuelta."""
    xy = np.array([[0., 0.], [100., 0.], [100., 100.], [0., 100.]])
    r = Red(xy, np.array([0, 1, 2, 3]), np.array([1, 2, 3, 0]), np.full(4, 100.), np.full(4, CLASES.index("residential"), np.uint8), np.full(4, IDA | PIE, np.uint8))
    destino = (np.array([0]), np.array([0]), np.array([0.]))
    assert np.allclose(r.al_mas_cercano(destino, "pie"), [0, 100, 200, 100], atol=1e-3)
    assert np.allclose(r.al_mas_cercano(destino, "carro"), [0, .9, .6, .3], atol=1e-3)  # 100 m a 20 km/h = 0.3 min
    # Un predio con la punta a 10 m de la calle de abajo, frente al metro 60: se entra desde sus dos extremos
    p, n, m = r.entradas([shapely.Polygon([(60, 10), (55, 20), (65, 20)])], "pie")
    assert dict(zip(n.tolist(), m.round(3).tolist())) == {0: 70.0, 1: 50.0}
    # Desde el nodo 2, el predio queda a 100 + 50 por el nodo 1. Nadie cruza por dentro de él para ahorrar camino
    i, j, d = r.pares((np.arange(4), np.zeros(4)), (p, n, m), 1000)
    assert np.allclose(d[np.argsort(i)], [70, 50, 150, 170], atol=1e-3)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("datos", type=Path)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--salida", type=Path, default=Path("datos/analisis"))
    a = ap.parse_args()
    caso_a_mano()
    pais = a.pais.lower()
    vias = gpd.read_parquet(a.datos / f"{pais}_vias.parquet")
    utm = vias.estimate_utm_crs()
    red, info = construir(vias, utm)
    (a.salida / pais).mkdir(parents=True, exist_ok=True)
    np.savez(a.datos / f"{pais}_red.npz", **{k: getattr(red, k) for k in ("xy", "a", "b", "largo", "clase", "permiso")})
    crudo, final = guardar(red, utm, a.salida / pais / "red.bin.br")
    print(json.dumps(info), f"· {crudo / 1e6:.1f} MB → {final / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
