"""Rehace todas las capas y cifras de un país, en orden y con un comando.

  python analisis/todo.py                          El Salvador, con los datos ya descargados
  python analisis/todo.py --descargar              baja antes las fuentes abiertas
  python analisis/todo.py --pais HN --descargar    otro país; necesita analisis/paises/hn.json (ver analisis/paises/LEAME.md)

El resumen del censo de El Salvador (datos/censo/) está en el repositorio; se rehace aparte con analisis/censo.py porque
necesita las bases del BCR, que no se versionan. Un país sin censo propio toma su proyección oficial (poblacion_oficial.py).

Un paso que necesita una lista nacional (instalaciones, universidades, buses, lugar de trabajo) se salta si el país no la tiene, y se dice.
Lo que lee la página vive en public/datos y datos/analisis. Un país de demostración (sin `publicado` en su archivo) se queda en analisis/datos.
"""
import argparse
import subprocess
import sys
from pathlib import Path

from comun import cargar_pais, insumo

AQUI, DATOS = Path(__file__).parent, Path("analisis/datos")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--pais", default="SV")
    ap.add_argument("--descargar", action="store_true")
    a = ap.parse_args()
    p, pais = cargar_pais(a.pais), a.pais.lower()
    capas, salida = (Path("public/datos"), Path("datos/analisis")) if p.get("publicado") else (DATOS / "demostracion/capas", DATOS / "demostracion/analisis")
    propio = Path("datos/censo") / f"{pais}_distritos.csv"
    censo = propio.parent if propio.exists() else DATOS
    C, S, K, E = ("--censo", censo), ("--salida", salida), ("--capas", capas), ("--salida", capas)
    vmt, trabajo = insumo(pais, "vmt"), (censo / f"{pais}_trabajo.csv").exists()
    # programa, opciones y lo que necesita del país
    pasos = [
        *([("obtener_datos.py", [("--salida", DATOS)], True), ("obtener_opamss.py", [("--salida", DATOS)], vmt)] if a.descargar else []),
        *([("poblacion_oficial.py", [], True)] if not propio.exists() else []),
        ("publicar_capas.py", [C, E], True), ("deportes.py", [E], insumo(pais, "indes")), ("red.py", [S], True), ("universidades.py", [C, E], insumo(pais, "universidades")),
        ("presion.py", [K, C, S], True), ("presion_sedes.py", [K, C, S], True), ("patrones.py", [K, C, S], True), ("traslado.py", [K, C, S], True),
        ("viajes.py", [C, S], trabajo), ("movilidad.py", [K, C, S], vmt), ("comprobar_nota.py", None, p.get("publicado"))]
    for programa, opciones, tiene in pasos:
        if not tiene:
            print(f"── {programa}: se salta, {p['nombre']} no tiene lo que necesita", flush=True)
            continue
        print(f"── {programa}", flush=True)
        fijos = [] if opciones is None else ["--pais", a.pais, *([] if programa.startswith("obtener") else [DATOS]), *(str(x) for o in opciones for x in o)]
        if programa == "obtener_opamss.py":
            fijos = fijos[2:]
        subprocess.run([sys.executable, str(AQUI / programa), *map(str, fijos)], check=True)


if __name__ == "__main__":
    main()
