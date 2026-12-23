"""Simula una jornada con el proyecto real de QGIS y la lleva a una base DE PRUEBA.

  python prueba_ida_y_vuelta.py --servicio onid

Se niega a correr si la base no termina en «_prueba».
"""
import argparse
import os
import subprocess
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
import psycopg2
from qgis.core import (QgsApplication, QgsCoordinateReferenceSystem, QgsCoordinateTransform, QgsGeometry, QgsMapRendererParallelJob,
                       QgsMapSettings, QgsPointXY, QgsProject, QgsRectangle, QgsVectorLayerUtils)
from qgis.PyQt.QtCore import QEventLoop, QSize

AQUI = Path(__file__).parent
ap = argparse.ArgumentParser()
ap.add_argument("--servicio", default="onid")
ap.add_argument("--imagen", help="guarda aquí una vista del mapa")
a = ap.parse_args()

con = psycopg2.connect(service=a.servicio)
con.autocommit = True
cur = con.cursor()
cur.execute("select current_database()")
assert cur.fetchone()[0].endswith("_prueba"), "Esta prueba solo corre contra una base de prueba"
cur.execute("select count(*) from instalaciones"); antes = cur.fetchone()[0]

tmp = Path(tempfile.mkdtemp())
subprocess.run([sys.executable, AQUI / "generar_proyecto.py", "campo", "--servicio", a.servicio, "--territorio", "sv.san-miguel.san-miguel-centro", "--salida", tmp],
               check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
app = QgsApplication([], False); app.initQgis()
p = QgsProject.instance()
assert p.read(str(tmp / "onid_sv_san-miguel_san-miguel-centro.qgz"))
capas = {c.name(): c for c in p.mapLayers().values()}
assert all(c.isValid() for c in capas.values())
utm = QgsCoordinateTransform(QgsCoordinateReferenceSystem("EPSG:32616"), QgsCoordinateReferenceSystem("EPSG:4326"), p)


def agregar(nombre, datos, geom=None):
    """Crea la entidad como lo hace el formulario: aplica valores por defecto y revisa restricciones."""
    capa = capas[nombre]
    campos = capa.fields()
    capa.startEditing()
    f = QgsVectorLayerUtils.createFeature(capa, geom or QgsGeometry(), {campos.indexOf(k): v for k, v in datos.items()}, capa.createExpressionContext())
    fallas = [campos[i].name() for i in range(campos.count()) if campos[i].name() != "fid"
              and not QgsVectorLayerUtils.validateAttribute(capa, f, i)[0]]
    if fallas:
        capa.rollBack()
        return None, fallas
    assert capa.addFeature(f) and capa.commitChanges(), capa.commitErrors()
    return f["id"] if campos.indexOf("id") >= 0 else True, []


def rect(x, y, largo, ancho):
    g = QgsGeometry.fromRect(QgsRectangle(x, y, x + largo, y + ancho)); g.transform(utm); g.convertToMultiType(); return g


pt = QgsGeometry.fromPointXY(QgsPointXY(372500, 1491000)); pt.transform(utm)
_, fallas = agregar("instalaciones", {"tipo": "estadio"}, pt)
assert set(fallas) == {"nombre", "territorio"}, fallas
inst, _ = agregar("instalaciones", {"nombre": "FICTICIA de campo", "tipo": "cancha_comunitaria", "territorio": "sv.san-miguel.san-miguel-centro.san-miguel"}, pt)
assert inst and len(inst) == 36
esp, _ = agregar("espacios", {"instalacion": inst, "nombre": "Cancha 1", "tipo": "multiuso"}, rect(372490, 1490990, 40, 20))
esp2, _ = agregar("espacios", {"instalacion": inst, "nombre": "Cancha 2", "tipo": "voleibol"}, rect(372540, 1490990, 18, 9))
agregar("espacio_deportes", {"espacio": esp, "deporte": "futbol", "principal": True})
_, fallas = agregar("levantamientos", {"espacio": esp, "levantado_por": "FICTICIO", "largo_m": 40.0, "ancho_m": 20.0})
assert fallas == ["instrumento"], fallas  # medir sin decir con qué no se acepta
lev, fallas = agregar("levantamientos", {"espacio": esp, "levantado_por": "FICTICIO", "instrumento": "cinta", "largo_m": 40.0, "ancho_m": 20.0,
                                         "estado_superficie": 3, "acceso_silla_ruedas": "no", "foto_general": "DCIM/ficticia.jpg"})
assert lev, fallas

if a.imagen:
    aj = QgsMapSettings(); aj.setLayers([capas["instalaciones"], capas["espacios"]]); aj.setDestinationCrs(p.crs())
    aj.setExtent(QgsRectangle(372470, 1490970, 372580, 1491030)); aj.setOutputSize(QSize(1100, 600)); aj.setOutputDpi(144); aj.setEllipsoid(p.ellipsoid())
    aj.setTransformContext(p.transformContext()); aj.setExpressionContext(p.createExpressionContext())
    # Con bucle de eventos, como en QGIS: el estilo consulta otra capa y necesita libre el hilo principal.
    t, espera = QgsMapRendererParallelJob(aj), QEventLoop()
    t.finished.connect(espera.quit); t.start(); espera.exec_(); t.renderedImage().save(a.imagen)


def importar(*extra):
    return subprocess.run([sys.executable, AQUI / "importar_campo.py", tmp / "onid_sv_san-miguel_san-miguel-centro.gpkg", "--servicio", a.servicio, *extra], capture_output=True, text=True)


def contar():
    cur.execute("select count(*) from instalaciones"); return cur.fetchone()[0]


r = importar("--simular"); assert r.returncode == 0 and contar() == antes, r.stdout + r.stderr
r = importar(); print(r.stdout); assert r.returncode == 0 and contar() == antes + 1, r.stderr
assert "espacio_sin_levantamiento" in r.stdout  # la cancha 2 quedó sin medir
r = importar(); assert "instalaciones 0, espacios 0, espacio_deportes 0, levantamientos 0" in r.stdout, r.stdout
cur.execute("""select e.area_poligono_m2, l.area_medida_m2, l.acceso_silla_ruedas, l.agua_potable, f.ruta, i.estado_registro, i.precision_gps_m
               from instalaciones i join espacios e on e.instalacion = i.id join levantamientos l on l.espacio = e.id join fotos f on f.levantamiento = l.id where i.id = %s""", (inst,))
poli, cinta, silla, agua, foto, estado, prec = cur.fetchone()
assert abs(poli - 800) < 3 and cinta == 800 and silla is False and agua is None and foto and estado == "pendiente" and prec is None

# Un registro que la base rechaza: no debe entrar nada del archivo.
capa = capas["levantamientos"]; capa.startEditing()
f = QgsVectorLayerUtils.createFeature(capa, QgsGeometry(), {capa.fields().indexOf(k): v for k, v in {"espacio": esp2, "levantado_por": "FICTICIO", "usuarias_semana": 30}.items()})
capa.addFeature(f); assert capa.commitChanges()
agregar("instalaciones", {"nombre": "FICTICIA que no debe entrar", "tipo": "otro", "territorio": "sv.san-miguel.san-miguel-centro.san-miguel"}, pt)
n = contar(); r = importar(); assert r.returncode == 1 and contar() == n and "No se guardó nada" in r.stdout, r.stdout
print(r.stdout.strip())
print("IDA Y VUELTA CORRECTA")
os._exit(0)  # evita el cierre ruidoso de Qt sin pantalla
