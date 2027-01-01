# Un país nuevo

Todo lo propio de un país está en `<codigo>.json`; los programas no nombran a ninguno. El mismo comando rehace a El Salvador o a otro:

```bash
python analisis/todo.py --pais HN --descargar
```

**Honduras (`hn.json`) es una demostración**, para probar que el sistema no depende de El Salvador. Sus resultados se quedan en `analisis/datos/demostracion/`, que no se versiona ni se publica. La página solo muestra El Salvador.

## Pasos
1. Escribir `<codigo>.json` con `codigo` (dos letras), `nombre`, `niveles` (dos o tres, de mayor a menor), `caja` (oeste, sur, este, norte) y `proyeccion`: el conjunto de población de [HDX](https://data.humdata.org/) (`cod-ps-…`) y la tabla del último nivel. Revisar su licencia y su año.
2. Bajar los datos abiertos:
   ```bash
   python analisis/obtener_datos.py --pais HN --salida analisis/datos
   ```
3. Armar el catálogo de territorios:
   ```bash
   python analisis/nuevo_pais.py analisis/datos --pais HN
   ```
   Escribe `territorio` y lista los polígonos cuyo nombre no coincide con la tabla oficial.
4. Resolver esos nombres a mano en `limites.alias`: `"Nivel 1 donde cae|nombre en el mapa": "código del territorio"`. Si no se sabe cuál es, se deja afuera; no se adivina.
5. Correr `todo.py --pais HN`.
6. Para la base: `python analisis/territorio.py analisis/datos --pais HN` genera el catálogo y los límites provisionales.

## Lo que hace falta conseguir en cada país
Con lo anterior salen el mapa, las distancias, la presión comunitaria y municipal y las zonas donde actuar. Lo demás depende de listas nacionales. Si el país no las tiene, el paso se salta y se dice; nada se rellena con cero.

| Insumo | Dónde se declara | Sin él no hay |
|---|---|---|
| Censo por territorio, con hogares y lugar de trabajo | `datos/censo/<codigo>_distritos.csv` y `censo` | vehículos, zona rural y viajes al trabajo; la población es una proyección, no un conteo |
| Sedes nacionales con su fuente | `<codigo>_sedes.csv` | nivel nacional o departamental |
| Lista de instalaciones y deportes del ente rector | `insumos.indes` | distancias a esas instalaciones; página de deportes |
| Universidades | `insumos.universidades` | capa de universidades |
| Padrón y rutas de buses | `insumos.vmt` y `area_metropolitana` | movilidad |

Para publicar un país falta además llevarlo a la página, que hoy lee solo `sv`: textos, selector de país y fuentes propias.

## Honduras: qué dio la demostración
- 18 departamentos y 298 municipios: dos niveles, no tres. Los 298 tienen límite en el mapa abierto; 292 coinciden por nombre y 6 se resolvieron a mano.
  Dos de esos no son la misma palabra (Cantarranas es San Juan de Flores; San Miguel Guancapla, San Miguelito): se dedujeron porque eran los únicos sin pareja en su departamento, y la población cuadra. Falta confirmarlos con una fuente local.
- Población: 9,892,674 en 2024, **proyección** del INE de Honduras vía HDX (CC BY-IGO), no un censo.
- No sirve para comparar a los dos países: no se sabe si OpenStreetMap está igual de completo en ambos, y una población es conteo y la otra proyección.
