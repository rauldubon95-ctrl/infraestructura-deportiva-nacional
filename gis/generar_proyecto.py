"""Genera los proyectos de QGIS del inventario a partir de la base.

  campo    Paquete sin conexión para QField: un GeoPackage y su .qgz, limitados a un territorio.
  oficina  Proyecto de escritorio conectado en vivo a la base, para editar y revisar.

La conexión se da por *servicio* de PostgreSQL (pg_service.conf): el proyecto guarda
solo el nombre del servicio, nunca usuario ni contraseña.

  python generar_proyecto.py campo   --servicio onid --territorio sv.san-miguel.san-miguel-centro --salida ./paquete
  python generar_proyecto.py oficina --servicio onid --territorio sv --salida ./oficina

--territorio es un país o un territorio de cualquier nivel. De él salen el sistema de coordenadas y los nombres de los niveles.
"""
import argparse
import os
import re
import sys
from pathlib import Path

import psycopg2
from osgeo import gdal
from qgis.core import (
    Qgis,
    QgsApplication, QgsAttributeEditorContainer, QgsAttributeEditorField, QgsAttributeEditorRelation,
    QgsCategorizedSymbolRenderer, QgsCoordinateReferenceSystem, QgsDataSourceUri, QgsDefaultValue,
    QgsEditFormConfig, QgsEditorWidgetSetup, QgsFieldConstraints, QgsFillSymbol, QgsMarkerSymbol,
    QgsPalLayerSettings, QgsProject, QgsRasterLayer, QgsRelation, QgsRendererCategory, QgsRuleBasedRenderer,
    QgsTextBufferSettings, QgsTextFormat, QgsVectorLayer, QgsVectorLayerSimpleLabeling, QgsReferencedRectangle,
    QgsRectangle,
)
from qgis.PyQt.QtGui import QColor

gdal.UseExceptions()
NULO = "{2839923C-8B7D-419E-B84B-CA2FE9B80EC7}"  # marca de NULL en el widget ValueMap de QGIS
GRIS = "#bdbdbd"  # sin dato: siempre gris, nunca el extremo bajo de la escala
ESTADOS = {4: ("4 · Sin daños visibles", "#2166ac"), 3: ("3 · Desgaste menor", "#92c5de"),
           2: ("2 · Uso con riesgo o limitación", "#f4a582"), 1: ("1 · No se puede usar", "#b2182b")}

ETIQUETAS = {
    "nombre": "Nombre", "tipo": "Tipo", "referencia": "Cómo llegar",
    "titularidad": "¿De quién es?", "gestion": "¿Quién la administra?", "acceso": "Acceso",
    "precision_gps_m": "Precisión del GPS (m)", "estado_registro": "Estado de la ficha",
    "instalacion": "Instalación", "anio_construccion": "Año de construcción", "deporte": "Deporte",
    "principal": "¿Es el principal?", "espacio": "Espacio", "fecha": "Fecha", "levantado_por": "Levantado por",
    "es_control": "¿Es medición de control?", "instrumento": "¿Con qué midió?", "largo_m": "Largo (m)",
    "ancho_m": "Ancho (m)", "superficie": "Superficie", "estado_superficie": "Estado de la superficie",
    "iluminacion": "Iluminación", "cerramiento": "Cerramiento", "techado": "Techado",
    "graderia_plazas": "Plazas en gradería", "acceso_silla_ruedas": "¿Se llega en silla de ruedas?",
    "sanitarios": "Sanitarios", "agua_potable": "Agua potable", "horas_uso_semana": "Horas de uso por semana",
    "usuarias_semana": "Mujeres por semana", "usuarios_semana": "Hombres por semana",
    "uso_fuente": "¿De dónde sale el dato de uso?", "observaciones": "Observaciones",
    "foto_general": "Foto general", "foto_detalle": "Foto del daño o detalle",
}
PESTANAS = {
    "instalaciones": {"Ficha": ["nombre", "tipo", "territorio", "referencia", "precision_gps_m"],
                      "Gestión": ["titularidad", "gestion", "acceso", "estado_registro"]},
    "espacios": {"Espacio": ["instalacion", "nombre", "tipo", "anio_construccion"]},
    "espacio_deportes": {"Deporte": ["deporte", "principal"]},
    "levantamientos": {
        "Visita": ["espacio", "fecha", "levantado_por", "es_control"],
        "Medidas": ["instrumento", "largo_m", "ancho_m"],
        "Estado": ["superficie", "estado_superficie", "iluminacion", "cerramiento", "techado"],
        "Servicios": ["graderia_plazas", "acceso_silla_ruedas", "sanitarios", "agua_potable"],
        "Uso": ["horas_uso_semana", "usuarias_semana", "usuarios_semana", "uso_fuente"],
        "Fotos y notas": ["foto_general", "foto_detalle", "observaciones"]},
}
OBLIGATORIOS = {"instalaciones": ["id", "nombre", "tipo", "territorio"], "espacios": ["id", "instalacion", "nombre", "tipo"],
                "espacio_deportes": ["espacio", "deporte"], "levantamientos": ["id", "espacio", "fecha", "levantado_por"]}
CATALOGOS = {("instalaciones", "tipo"): "tipos_instalacion", ("espacios", "tipo"): "tipos_espacio",
             ("espacio_deportes", "deporte"): "deportes"}
REGLAS = {
    ("levantamientos", "instrumento"): ('"largo_m" is null and "ancho_m" is null or "instrumento" is not null', "Indique con qué midió"),
    ("levantamientos", "uso_fuente"): ('"usuarias_semana" is null and "usuarios_semana" is null or "uso_fuente" is not null', "Indique de dónde sale el dato"),
    ("levantamientos", "largo_m"): ('"largo_m" is null or "largo_m" > 0', "Debe ser mayor que cero"),
    ("levantamientos", "ancho_m"): ('"ancho_m" is null or "ancho_m" > 0', "Debe ser mayor que cero"),
}
SI_NO = ("es_control", "techado", "acceso_silla_ruedas", "agua_potable")


def dominios(servicio):
    """Listas de valores leídas de los CHECK de la base, para que no haya dos versiones."""
    with psycopg2.connect(service=servicio) as con, con.cursor() as cur:
        cur.execute("""select conrelid::regclass::text, pg_get_constraintdef(oid) from pg_constraint
                       where contype = 'c' and conrelid::regclass::text in ('instalaciones','espacios','levantamientos')""")
        salida = {}
        for tabla, texto in cur.fetchall():
            for campo, valores in re.findall(r"\((\w+) = ANY \(ARRAY\[(.*?)\]\)", texto):
                salida[(tabla.split(".")[-1], campo)] = re.findall(r"'([^']+)'::text", valores)
    return salida


def leer_territorio(servicio, codigo):
    """Nombre, niveles, rectángulo y zona UTM de un país o de un territorio de cualquier nivel."""
    with psycopg2.connect(service=servicio) as con, con.cursor() as cur:
        cur.execute("""select coalesce(t.nombre, p.nombre), p.niveles, st_xmin(p.caja), st_ymin(p.caja), st_xmax(p.caja), st_ymax(p.caja)
                       from paises p left join territorios t on t.codigo = %(c)s where p.codigo = split_part(%(c)s, '.', 1)
                         and (p.codigo = %(c)s or t.codigo is not null)""", {"c": codigo})
        r = cur.fetchone()
    if not r:
        sys.exit(f"No existe el territorio con código «{codigo}»")
    x, y = (r[2] + r[4]) / 2, (r[3] + r[5]) / 2
    return {"nombre": r[0], "niveles": r[1], "caja": QgsRectangle(*r[2:]), "utm": (32600 if y >= 0 else 32700) + int((x + 180) // 6) + 1}


def crear_geopackage(servicio, territorio, ruta):
    """Copia al GeoPackage los catálogos y lo ya registrado en el territorio. Las visitas van vacías."""
    adentro = f"'{territorio}' = any (ancestros(i.territorio))"  # código ya verificado
    capas = [
        ("tipos_instalacion", "select clave, nombre from tipos_instalacion", None),
        ("tipos_espacio", "select clave, nombre from tipos_espacio", None),
        ("deportes", "select clave, nombre from deportes", None),
        ("ubicaciones", f"select codigo, nombre from ubicaciones where '{territorio}' = any (ancestros(codigo))", None),
        ("limites", f"select l.territorio, l.oficial::int as oficial, l.fuente, l.geom from limites l where '{territorio}' = any (ancestros(l.territorio))", "MULTIPOLYGON"),
        ("instalaciones", "select id::text, nombre, tipo, territorio, referencia, titularidad, gestion, acceso, precision_gps_m, "
                          f"estado_registro, punto from instalaciones i where {adentro} and estado_registro <> 'descartada'", "POINT"),
        ("espacios", "select e.id::text, e.instalacion::text, e.nombre, e.tipo, e.anio_construccion, e.geom from espacios e "
                     f"join instalaciones i on i.id = e.instalacion where {adentro} and i.estado_registro <> 'descartada'", "MULTIPOLYGON"),
        ("espacio_deportes", "select ed.espacio::text, ed.deporte, ed.principal from espacio_deportes ed join espacios e on e.id = ed.espacio "
                             f"join instalaciones i on i.id = e.instalacion where {adentro} and i.estado_registro <> 'descartada'", None),
        # Sí/No como texto: así "no se registró" no se confunde con "no tiene".
        ("levantamientos", "select id::text, espacio::text, fecha, levantado_por, null::text as es_control, instrumento, largo_m, ancho_m, superficie, "
                           "estado_superficie, iluminacion, cerramiento, null::text as techado, graderia_plazas, null::text as acceso_silla_ruedas, sanitarios, "
                           "null::text as agua_potable, horas_uso_semana, usuarias_semana, usuarios_semana, uso_fuente, null::text as foto_general, "
                           "null::text as foto_detalle, observaciones from levantamientos where false", None),
    ]
    ruta.unlink(missing_ok=True)
    origen = gdal.OpenEx(f"PG:service={servicio}", gdal.OF_VECTOR)
    for i, (nombre, sql, geometria) in enumerate(capas):
        gdal.VectorTranslate(str(ruta), origen, options=gdal.VectorTranslateOptions(
            format="GPKG", SQLStatement=sql, layerName=nombre, accessMode=None if i == 0 else "update",
            geometryType=geometria or "NONE", dstSRS="EPSG:4326" if geometria else None))


def lista(valores, etiquetas=None):
    etiquetas = etiquetas or {}
    return QgsEditorWidgetSetup("ValueMap", {"map": [{"— sin registrar —": NULO}] + [
        {etiquetas.get(v, str(v).replace("_", " ").capitalize()): str(v)} for v in valores]})


def configurar_formulario(capa, nombre, capas, dom, modo, relaciones):
    campos = capa.fields()
    for i, campo in enumerate(campos):
        clave = (nombre, campo.name())
        capa.setFieldAlias(i, ETIQUETAS.get(campo.name(), campo.name()))
        if clave in CATALOGOS or clave == ("instalaciones", "territorio"):
            cat = capas[CATALOGOS.get(clave, "ubicaciones")]
            capa.setEditorWidgetSetup(i, QgsEditorWidgetSetup("ValueRelation", {
                "Layer": cat.id(), "LayerName": cat.name(), "LayerSource": cat.publicSource(), "LayerProviderName": cat.providerType(),
                "Key": "codigo" if cat.name() == "ubicaciones" else "clave", "Value": "nombre", "OrderByValue": True, "AllowNull": False}))
        elif campo.name() in SI_NO and modo == "campo":
            capa.setEditorWidgetSetup(i, lista(["si", "no"], {"si": "Sí", "no": "No"}))
        elif campo.name() == "estado_superficie":
            capa.setEditorWidgetSetup(i, lista(ESTADOS, {k: v[0] for k, v in ESTADOS.items()}))
        elif clave in dom:
            capa.setEditorWidgetSetup(i, lista(dom[clave]))
        elif campo.name().startswith("foto_"):
            capa.setEditorWidgetSetup(i, QgsEditorWidgetSetup("ExternalResource", {
                "DocumentViewer": 1, "RelativeStorage": 1, "StorageMode": 0, "FileWidget": True, "FileWidgetButton": True}))
        elif campo.name() == "observaciones":
            capa.setEditorWidgetSetup(i, QgsEditorWidgetSetup("TextEdit", {"IsMultiline": True}))
        elif campo.name() == "fecha":
            capa.setEditorWidgetSetup(i, QgsEditorWidgetSetup("DateTime", {"display_format": "dd/MM/yyyy", "field_format": "yyyy-MM-dd", "calendar_popup": True}))
        if campo.name() in OBLIGATORIOS[nombre]:
            capa.setFieldConstraint(i, QgsFieldConstraints.ConstraintNotNull, QgsFieldConstraints.ConstraintStrengthHard)
        if clave in REGLAS:
            capa.setConstraintExpression(i, *REGLAS[clave])
            capa.setFieldConstraint(i, QgsFieldConstraints.ConstraintExpression, QgsFieldConstraints.ConstraintStrengthHard)
        if campo.name() == "id":
            capa.setDefaultValueDefinition(i, QgsDefaultValue("uuid('WithoutBraces')"))
    if nombre == "levantamientos":
        capa.setDefaultValueDefinition(campos.indexOf("fecha"), QgsDefaultValue("to_date(now())"))
    if nombre == "instalaciones":
        # Queda vacía si la mira se movió a mano: ese punto ya no tiene la precisión del GPS.
        capa.setDefaultValueDefinition(campos.indexOf("precision_gps_m"), QgsDefaultValue("@position_horizontal_accuracy"))
        capa.setDefaultValueDefinition(campos.indexOf("estado_registro"), QgsDefaultValue("'pendiente'"))

    form = capa.editFormConfig()
    form.setLayout(QgsEditFormConfig.TabLayout)
    raiz = form.invisibleRootContainer()
    raiz.clear()
    for titulo, nombres in PESTANAS[nombre].items():
        pestana = QgsAttributeEditorContainer(titulo, raiz)
        pestana.setType(Qgis.AttributeEditorContainerType.Tab)
        for n in nombres:
            i = campos.indexOf(n)
            if i >= 0:
                pestana.addChildElement(QgsAttributeEditorField(n, i, pestana))
        raiz.addChildElement(pestana)
    for rel in relaciones:
        if rel.referencedLayer() == capa:
            pestana = QgsAttributeEditorContainer(rel.name(), raiz)
            pestana.setType(Qgis.AttributeEditorContainerType.Tab)
            pestana.addChildElement(QgsAttributeEditorRelation(rel, pestana))
            raiz.addChildElement(pestana)
        if rel.referencingLayer() == capa:
            i = campos.indexOf(next(iter(rel.fieldPairs())))
            capa.setEditorWidgetSetup(i, QgsEditorWidgetSetup("RelationReference", {"Relation": rel.id(), "ShowForm": False, "AllowNULL": False}))
    if nombre == "instalaciones" and modo == "campo":
        form.setReadOnly(campos.indexOf("estado_registro"), True)
    capa.setEditFormConfig(form)
    if campos.indexOf("nombre") >= 0:
        capa.setDisplayExpression('"nombre"')


def etiquetar(capa, expresion):
    ajuste = QgsPalLayerSettings()
    ajuste.fieldName, ajuste.isExpression = expresion, True
    texto, halo = QgsTextFormat(), QgsTextBufferSettings()
    halo.setEnabled(True); halo.setSize(1); halo.setColor(QColor("white"))
    texto.setSize(9); texto.setColor(QColor("#1a1a1a")); texto.setBuffer(halo)
    ajuste.setFormat(texto)
    capa.setLabeling(QgsVectorLayerSimpleLabeling(ajuste))
    capa.setLabelsEnabled(True)


def poligono(color, borde="#333333"):
    c = QColor(color)
    return QgsFillSymbol.createSimple({"color": f"{c.red()},{c.green()},{c.blue()},150", "outline_color": borde, "outline_width": "0.4"})


def categorias(campo, opciones, simbolo):
    cats = [QgsRendererCategory(valor, simbolo(color), texto) for valor, (texto, color) in opciones.items()]
    return QgsCategorizedSymbolRenderer(campo, cats + [QgsRendererCategory("", simbolo(GRIS), "Sin dato")])


def reglas_medido():
    raiz = QgsRuleBasedRenderer.Rule(None)
    hecho = "aggregate('levantamientos', 'count', \"id\", \"espacio\" = attribute(@parent, 'id')) > 0"
    for texto, color, filtro in (("Medido en esta salida", "#2166ac", hecho), ("Falta medir", "#d95f02", "ELSE")):
        regla = QgsRuleBasedRenderer.Rule(poligono(color), label=texto)
        regla.setFilterExpression(filtro) if filtro != "ELSE" else regla.setIsElse(True)
        raiz.appendChild(regla)
    return QgsRuleBasedRenderer(raiz)


def punto(color):
    return QgsMarkerSymbol.createSimple({"name": "circle", "color": color, "size": "3.4", "outline_color": "white", "outline_width": "0.5"})


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("modo", choices=["campo", "oficina"])
    ap.add_argument("--servicio", default="onid")
    ap.add_argument("--territorio", required=True, help="código de un país o territorio: sv, sv.san-miguel, …")
    ap.add_argument("--salida", type=Path, required=True)
    a = ap.parse_args()
    terr = leer_territorio(a.servicio, a.territorio)
    ETIQUETAS["territorio"] = terr["niveles"][-1]
    archivo = f"onid_{a.territorio.replace('.', '_')}" if a.modo == "campo" else "onid_oficina"
    a.salida.mkdir(parents=True, exist_ok=True)

    os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
    app = QgsApplication([], False)
    app.initQgis()
    proyecto = QgsProject.instance()
    proyecto.setCrs(QgsCoordinateReferenceSystem(f"EPSG:{terr['utm']}"))  # UTM: distancias y áreas en metros
    proyecto.setEllipsoid("EPSG:7030")
    destino = a.salida / f"{archivo}.qgz"
    proyecto.setTitle(f"ONID · {a.modo} · {terr['nombre']}")
    proyecto.setFileName(str(destino))
    geometria = {"instalaciones": "punto", "espacios": "geom", "limites": "geom", "capa_espacios": "geom", "capa_instalaciones": "geom"}

    if a.modo == "campo":
        gpkg = a.salida / f"{archivo}.gpkg"
        crear_geopackage(a.servicio, a.territorio, gpkg)

    def abrir(tabla, clave="id", titulo=None):
        if a.modo == "campo":
            capa = QgsVectorLayer(f"{gpkg}|layername={tabla}", titulo or tabla, "ogr")
        else:
            uri = QgsDataSourceUri()
            uri.setConnection(a.servicio, "", "", "")
            filtro = {"ubicaciones": "codigo", "limites": "territorio"}.get(tabla)
            uri.setDataSource("public", tabla, geometria.get(tabla), f"'{a.territorio}' = any (ancestros({filtro}))" if filtro else "", clave)
            if tabla in geometria:
                uri.setSrid("4326")
            capa = QgsVectorLayer(uri.uri(False), titulo or tabla, "postgres")
        if not capa.isValid():
            sys.exit(f"No se pudo abrir la capa {tabla}: {capa.error().message()}")
        proyecto.addMapLayer(capa, False)
        return capa

    capas = {t: abrir(t, c) for t, c in (("tipos_instalacion", "clave"), ("tipos_espacio", "clave"), ("deportes", "clave"),
                                         ("ubicaciones", "codigo"), ("limites", "territorio"), ("levantamientos", "id"), ("espacio_deportes", "espacio,deporte"),
                                         ("espacios", "id"), ("instalaciones", "id"))}
    relaciones = []
    for ident, titulo, hija, campo, madre in (("rel_espacios", "Espacios", "espacios", "instalacion", "instalaciones"),
                                              ("rel_deportes", "Deportes", "espacio_deportes", "espacio", "espacios"),
                                              ("rel_levantamientos", "Levantamientos", "levantamientos", "espacio", "espacios")):
        rel = QgsRelation()
        rel.setId(ident); rel.setName(titulo)
        rel.setReferencingLayer(capas[hija].id()); rel.setReferencedLayer(capas[madre].id())
        rel.addFieldPair(campo, "id")
        rel.setStrength(QgsRelation.Composition)
        proyecto.relationManager().addRelation(rel)
        if not rel.isValid():
            sys.exit(f"Relación no válida: {titulo}: {rel.validationError()}")
        relaciones.append(proyecto.relationManager().relation(ident))
    dom = dominios(a.servicio)
    for t in PESTANAS:
        configurar_formulario(capas[t], t, capas, dom, a.modo, relaciones)

    capas["instalaciones"].setRenderer(categorias("estado_registro", {
        "validada": ("Validada", "#2166ac"), "pendiente": ("Pendiente", "#d95f02"), "descartada": ("Descartada", "#737373")}, punto))
    etiquetar(capas["instalaciones"], '"nombre"')
    # El área se ve en el mapa mientras se dibuja: sirve para contrastarla con la cinta.
    etiquetar(capas["espacios"], "\"nombre\" || '\\n' || format_number($area, 0) || ' m²'")
    # Línea cortada: el límite es provisional y no decide dónde cae una cancha.
    borde = lambda estilo: QgsFillSymbol.createSimple({"style": "no", "outline_color": "#555555", "outline_width": "0.5", "outline_style": estilo})
    capas["limites"].setRenderer(QgsCategorizedSymbolRenderer('to_int("oficial")', [
        QgsRendererCategory(1, borde("solid"), "Oficial"), QgsRendererCategory(0, borde("dash"), "Provisional")]))
    capas["limites"].setReadOnly(True)

    arbol = proyecto.layerTreeRoot()
    if a.modo == "campo":
        capas["espacios"].setRenderer(reglas_medido())
        trabajo = arbol.addGroup("Levantamiento")
    else:
        capas["espacios"].setRenderer(QgsRuleBasedRenderer(poligono("#ffffff")))
        consulta = arbol.addGroup("Consulta (solo lectura)")
        vista = abrir("capa_espacios", "id", "Estado de los espacios")
        vista.setRenderer(categorias("estado_superficie", ESTADOS, poligono))
        vista.setReadOnly(True)
        consulta.addLayer(vista)
        trabajo = arbol.addGroup("Edición")
    for t in ("instalaciones", "espacios", "levantamientos", "espacio_deportes"):
        trabajo.addLayer(capas[t])
    arbol.addGroup("Territorio").addLayer(capas["limites"])
    catalogos = arbol.addGroup("Catálogos")
    for t in ("ubicaciones", "tipos_instalacion", "tipos_espacio", "deportes"):
        catalogos.addLayer(capas[t]); capas[t].setReadOnly(True)
    if a.modo == "oficina":
        base = QgsRasterLayer("type=xyz&url=https://tile.openstreetmap.org/{z}/{x}/{y}.png&zmax=19&zmin=0", "OpenStreetMap", "wms")
        proyecto.addMapLayer(base, False)
        arbol.addLayer(base)

    vista_inicial = proyecto.viewSettings()
    vista_inicial.setDefaultViewExtent(QgsReferencedRectangle(terr["caja"], QgsCoordinateReferenceSystem("EPSG:4326")))
    if not proyecto.write(str(destino)):
        sys.exit("No se pudo guardar el proyecto")
    print(f"Listo: {destino}")
    app.exitQgis()


if __name__ == "__main__":
    main()
