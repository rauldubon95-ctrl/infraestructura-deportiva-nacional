"""Pasa a la base lo levantado en QField.

  python importar_campo.py paquete/onid_sv_san-miguel_san-miguel-centro.gpkg --servicio onid --simular
  python importar_campo.py paquete/onid_sv_san-miguel_san-miguel-centro.gpkg --servicio onid

Todo o nada: con un solo registro erróneo no se guarda ninguno y se listan los errores.
Lo nuevo entra como «pendiente». Lo que ya existía no se sobrescribe; si difiere, se avisa.
Se puede repetir con el mismo archivo sin duplicar.
"""
import argparse
import sys

import psycopg2
from osgeo import ogr

ogr.UseExceptions()
SI_NO = ("es_control", "techado", "acceso_silla_ruedas", "agua_potable")
COLUMNAS = {
    "instalaciones": ["id", "nombre", "tipo", "territorio", "referencia", "titularidad", "gestion", "acceso", "precision_gps_m"],
    "espacios": ["id", "instalacion", "nombre", "tipo", "anio_construccion"],
    "espacio_deportes": ["espacio", "deporte", "principal"],
    "levantamientos": ["id", "espacio", "fecha", "levantado_por", "es_control", "instrumento", "largo_m", "ancho_m", "superficie",
                       "estado_superficie", "iluminacion", "cerramiento", "techado", "graderia_plazas", "acceso_silla_ruedas", "sanitarios",
                       "agua_potable", "horas_uso_semana", "usuarias_semana", "usuarios_semana", "uso_fuente", "observaciones"],
}
GEOMETRIA = {"instalaciones": ("punto", "ST_SetSRID(ST_GeomFromWKB(%s), 4326)"),
             "espacios": ("geom", "ST_Multi(ST_SetSRID(ST_GeomFromWKB(%s), 4326))")}


def filas(origen, tabla):
    capa = origen.GetLayerByName(tabla)
    if capa is None:
        sys.exit(f"El archivo no tiene la capa «{tabla}»: no parece un paquete de campo")
    for f in capa:
        d = {}
        for i in range(f.GetFieldCount()):
            nombre = f.GetFieldDefnRef(i).GetName()
            valor = f.GetFieldAsString(i).strip() if f.IsFieldSetAndNotNull(i) else None
            d[nombre] = valor or None
        for c in SI_NO:
            if c in d:
                d[c] = {"si": True, "no": False}.get(d[c])
        if "fecha" in d and d["fecha"]:
            d["fecha"] = d["fecha"].replace("/", "-")
        g = f.GetGeometryRef()
        yield d, (bytes(g.ExportToIsoWkb()) if g is not None and not g.IsEmpty() else None)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("archivo")
    ap.add_argument("--servicio", default="onid")
    ap.add_argument("--simular", action="store_true", help="revisa todo y no guarda nada")
    a = ap.parse_args()
    origen = ogr.Open(a.archivo)
    con = psycopg2.connect(service=a.servicio)
    cur = con.cursor()
    errores, avisos, nuevos, tocadas = [], [], {}, set()

    def intentar(etiqueta, sql, valores):
        """Ejecuta aislando el error, para poder listar todos y no solo el primero."""
        cur.execute("savepoint fila")
        try:
            cur.execute(sql, valores)
            return cur.fetchone()
        except psycopg2.Error as e:
            cur.execute("rollback to savepoint fila")
            errores.append(f"{etiqueta}: {e.diag.message_primary}")
            return None

    for tabla, columnas in COLUMNAS.items():
        nuevos[tabla] = 0
        for d, wkb in filas(origen, tabla):
            etiqueta = f"{tabla} · {d.get('nombre') or d.get('id') or d.get('espacio')}"
            cols, vals, marcas = list(columnas), [d.get(c) for c in columnas], ["%s"] * len(columnas)
            for c in ("es_control", "principal"):  # estos dos no admiten nulo en la base
                if c in cols and vals[cols.index(c)] is None:
                    vals[cols.index(c)] = False
            if tabla in GEOMETRIA:
                campo, expresion = GEOMETRIA[tabla]
                cols.append(campo); vals.append(wkb and psycopg2.Binary(wkb)); marcas.append(expresion)
            if tabla == "instalaciones":
                cols.append("origen"); vals.append("campo"); marcas.append("%s")
            conflicto = "(id) do update set geom = excluded.geom where espacios.geom is null and excluded.geom is not null" \
                if tabla == "espacios" else "do nothing"
            r = intentar(etiqueta, f"insert into {tabla} ({', '.join(cols)}) values ({', '.join(marcas)}) on conflict {conflicto} returning 1", vals)
            nuevos[tabla] += bool(r)
            if tabla == "instalaciones" and not r and wkb:
                cur.execute("""select nombre is distinct from %s, round(st_distance(punto::geography, ST_SetSRID(ST_GeomFromWKB(%s), 4326)::geography)::numeric, 1)
                               from instalaciones where id = %s""", (d["nombre"], psycopg2.Binary(wkb), d["id"]))
                previo = cur.fetchone()
                if previo and (previo[0] or previo[1] > 1):
                    avisos.append(f"{etiqueta}: ya existía con otro nombre o a {previo[1]} m. No se modificó; revísela en QGIS.")
            if tabla == "levantamientos" and r:
                for c in ("foto_general", "foto_detalle"):
                    if d.get(c):
                        intentar(etiqueta, "insert into fotos (levantamiento, ruta, descripcion) values (%s, %s, %s) returning 1", (d["id"], d[c], c))
                cur.execute("select instalacion from espacios where id = %s", (d["espacio"],))
                tocadas.add(cur.fetchone()[0])

    if errores:
        con.rollback()
        print(f"No se guardó nada. {len(errores)} error(es):", *errores, sep="\n  - ")
        sys.exit(1)
    print("Nuevos:", ", ".join(f"{t} {n}" for t, n in nuevos.items()))
    for t in sorted(tocadas):
        cur.execute("select nombre, problemas_instalacion(id) from instalaciones where id = %s", (t,))
        nombre, problemas = cur.fetchone()
        print(f"  {nombre}: {'lista para validar' if not problemas else 'falta ' + ', '.join(problemas)}")
    for x in avisos:
        print("  AVISO", x)
    if a.simular:
        con.rollback()
        print("Simulación: no se guardó nada.")
    else:
        con.commit()
        print("Guardado.")


if __name__ == "__main__":
    main()
