# QGIS y QField

Se corre con el Python que trae QGIS (en Windows: *OSGeo4W Shell*, con `python-qgis`).

1. Defina la conexión en `pg_service.conf`; así la contraseña nunca queda dentro del proyecto:
   ```
   [onid]
   host=…
   port=5432
   dbname=postgres
   user=…
   password=…
   sslmode=require
   ```
   El usuario debe heredar del rol `gis_equipo`, que edita capas y no ve cuentas ni suscripciones.
2. Paquete para el teléfono: `python generar_proyecto.py campo --territorio sv.san-miguel.san-miguel-centro --salida paquete`.
   `--territorio` acepta un país o un territorio de cualquier nivel.
   Copie la carpeta a QField. Azul es medido, naranja es pendiente de medir.
3. Al volver: `python importar_campo.py paquete/onid_sv_san-miguel_san-miguel-centro.gpkg --simular`, y luego sin `--simular`.
4. Escritorio: `python generar_proyecto.py oficina --territorio sv --salida oficina`.

Los límites en línea cortada son provisionales: orientan, no deciden en qué distrito cae una cancha.

Las fotos quedan registradas por su ruta; subirlas a almacenamiento está pendiente.

Pruebas (solo base local): `supabase/pruebas/probar.sh` y `python gis/prueba_ida_y_vuelta.py`.
