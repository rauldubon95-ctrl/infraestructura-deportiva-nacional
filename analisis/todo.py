"""Rehace todas las capas y cifras, en orden y con un comando. Al final comprueba que METODOLOGIA.md diga lo mismo.

  python analisis/todo.py              con los datos ya descargados
  python analisis/todo.py --descargar  baja antes las fuentes abiertas

El resumen del censo (datos/censo/) está en el repositorio; se rehace aparte con analisis/censo.py porque
necesita las bases del BCR, que no se versionan.
"""
import subprocess
import sys
from pathlib import Path

AQUI, DATOS = Path(__file__).parent, "analisis/datos"
PASOS = [["publicar_capas.py", DATOS], ["deportes.py", DATOS], ["red.py", DATOS], ["universidades.py", DATOS], ["presion.py", DATOS], ["presion_sedes.py", DATOS], ["patrones.py", DATOS], ["traslado.py", DATOS], ["viajes.py", DATOS], ["movilidad.py", DATOS], ["comprobar_nota.py"]]

if "--descargar" in sys.argv:
    PASOS[:0] = [["obtener_datos.py", "--salida", DATOS], ["obtener_opamss.py", "--salida", DATOS]]
for programa, *argumentos in PASOS:
    print(f"── {programa}", flush=True)
    subprocess.run([sys.executable, str(AQUI / programa), *argumentos], check=True)
