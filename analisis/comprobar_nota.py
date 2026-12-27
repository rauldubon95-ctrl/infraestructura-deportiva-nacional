"""Compara las cifras de METODOLOGIA.md con los resultados guardados. Falla si alguna no coincide.

  python analisis/comprobar_nota.py                          con lo que está en el repositorio
  python analisis/comprobar_nota.py --datos analisis/datos   repite además los tres contrastes sueltos, con los datos descargados

Cada frase esperada se arma con los archivos de resultados, o con los supuestos del código, y se busca tal cual en su sección de la nota. Los números que ninguna frase cubre
se listan al final: son supuestos, fuentes externas o pruebas que se hicieron una sola vez, y aquí no se pueden comprobar.
"""
import argparse
import json
import re
import subprocess
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
leer = lambda ruta: json.loads((RAIZ / ruta).read_text(encoding="utf-8"))
m = lambda n: f"{round(n):,}"
cien = lambda n: f"{round(n, -2):,}"                 # a la centena
km = lambda metros: f"{metros / 1000:.1f}"
lista = lambda x: " y ".join([", ".join(x[:-1]), x[-1]] if len(x) > 1 else x)
plano = lambda t: re.sub(r"\s+", " ", t)
NUMERO = re.compile(r"(?<![\w/#=.-])\d+(?:,\d{3})*(?:\.\d+)?")


def pesado(v, w, q=None):
    """Promedio ponderado, o el cuantil q."""
    if q is None:
        return sum(a * b for a, b in zip(v, w)) / sum(w)
    pares, total, van = sorted(zip(v, w)), sum(w), 0
    for a, b in pares:
        van += b
        if van >= q * total:
            return a


def frases():
    """Sección de la nota → frases que tienen que estar en ella."""
    pub, pre, sed, tras = leer("public/datos/sv/resumen.json"), leer("datos/analisis/sv/resumen.json"), leer("datos/analisis/sv/presion_sedes.json"), leer("datos/analisis/sv/traslado_resumen.json")
    pat, mov, via = leer("datos/analisis/sv/patrones.json"), leer("datos/analisis/sv/movilidad.json"), leer("datos/analisis/sv/viajes.json")
    tot, fuera, niv = pub["total"], pub["no_se_cuentan"], pub["total"]["niveles"]
    pie, dep, mun = pre["total"], pre["departamentos"], pre["municipios"]
    M, N, junto = sed["municipal"], sed["nacional"], pre["concentracion"]
    a_pie = {k: x["firme"]["todos"]["lado"] for k, x in dep.items()}
    en = lambda nivel, lado: [d for d, x in nivel["departamentos"].items() if x["lado"] == lado]
    por_sede = lambda nivel, d=None: (nivel["departamentos"][d] if d else nivel["total"])["km"]
    pct = lambda g, r, k="pct_sin_espacio": f"{pie[g][str(r)][k]:.1f}"
    rango = lambda v: f"{min(v)} a {max(v)}"
    entre = lambda v: f"va de {rango(v)}" if min(v) != max(v) else f"es de {min(v)}"
    zonas = {r: tras["zonas"]["todos"][str(r)]["pais"] for r in (1, 2, 3)}
    gana, sin2 = sum(z["gana"] for z in zonas[2]), pie["todos"]["2"]["sin_espacio"]
    dos = lambda a, b: lista([d for d in dep if a_pie[d] == a and M["departamentos"][d]["lado"] == b])
    unidades = [por_sede(M, d)[k]["personas_por_sede"] for lado in (1, -1) for d in en(M, lado) for k in por_sede(M, d)]
    corte = 3 * len(en(M, 1))

    yield "Qué se puede concluir hoy", [
        f"El {pct('todos', 2)} % de la gente, unos {round(sin2, -3):,} habitantes, no tiene ninguno mapeado a 2 km por calle. Con 1 km es {pct('todos', 1)} % y con 3 km, {pct('todos', 3)} %",
        f"sí resiste en {sum(v != 0 for v in a_pie.values())} de {len(dep)}",
        f"Una sede municipal o mayor por cada {cien(M['total']['km']['10']['personas_por_sede'])} personas",
        f"Resiste en {len(en(M, 1) + en(M, -1))} de {len(dep)} departamentos",
        f"Una por cada {cien(N['total']['km']['50']['personas_por_sede'])} personas",
        f"{lista(junto['departamentos'])} tienen el {junto['baloncesto']['pct_capacidad']} % de la capacidad de baloncesto y el {junto['pct_gente']} % de la gente. En fútbol, el {junto['futbol']['pct_capacidad']} %",
        f"({junto['baloncesto']['pct_limite']} % y {junto['futbol']['pct_limite']} %)",
        f"{len(zonas[2])} canchas en los mejores puntos darían un espacio a 2 km a {m(gana)} personas, el {100 * gana / sin2:.1f} % de quienes no lo tienen",
        f"menos gente por sede municipal | {dos(1, -1)} |", f"más gente por sede municipal | {dos(-1, 1)} |", f"Más en las dos | {dos(1, 1)} |",
        f"{dos(1, 0)}: más gente sin espacio a pie. {dos(-1, 0)}: menos. {dos(0, -1)}: menos gente por sede municipal"]
    assert not en(N, 1) + en(N, -1) and not any(x["lado"] for x in N["municipios"].values()), "ya hay territorios firmes en el nivel nacional: la nota dice que ninguno"
    assert not [d for d in dep if (a_pie[d], M["departamentos"][d]["lado"]) in ((0, 0), (0, 1), (-1, -1))], "hay una combinación que la nota no menciona"

    yield "Qué se cuenta", [f"De los {m(pub['dibujados'])} espacios dibujados se cuentan **{m(tot['espacios'])}**", *(f"| {n} | {fuera[k]} |" for n, k in (("Uso", "uso"), ("Acceso", "acceso"), ("Doble dibujo", "doble"), ("Pieza", "pieza"))),
                            f"**Estadios: {tot['estadios']}.**"]
    por = pub["sedes"]["por"]
    yield "Nivel de cada espacio", [
        f"| 3 Nacional o departamental | {niv['nacional']} | están dentro de una de las {pub['sedes']['nacionales']} sedes", f"{pub['sedes']['nacionales'] - pub['sedes']['sin_dibujar']} están dibujadas; las otras {pub['sedes']['sin_dibujar']}",
        f"| 2 Municipal | {niv['municipal']} |", f"| 1 Comunitario | {m(niv['comunitario'])} |", f"| Sin clasificar | {niv['sin_clasificar']} |",
        f"{por['competencia']} sedes de competencia nacional", f"{por['programa']} que solo están en Prodeporte II", f"{por['indes']} que solo están en la lista del INDES",
        f"{tot['en_centro_educativo']['escuela']} espacios están dentro de una escuela y {tot['en_centro_educativo']['universidad']} dentro de una universidad"]
    yield "Instalaciones del INDES", [f"{pub['indes']['lista']} instalaciones con dirección", f"Se ubicaron {pub['indes']['ubicadas']}"]

    cap = leer("public/datos/sv/universidades.geojson")["resumen"]
    s, e = cap["por_situacion"], cap["escenario"]["2"]
    assert cap["sedes"] - cap["sedes_en_la_lista"] == 2, "cambió cuántas sedes no están en la lista oficial"
    yield "Universidades", [f"{cap['instituciones']} instituciones y {cap['sedes']} sedes", *(f"| {t} | {s[k]['sedes']} | {m(s[k]['estudiantes'])} |" for t, k in (
        ("Con instalaciones dibujadas", "con_instalaciones"), ("Campus dibujado, sin instalaciones", "ninguna_dibujada"), ("Ubicada, sin contorno: no se puede saber", "sin_contorno"), ("Sin ubicar", "sin_ubicar"))),
        f"Son {cap['instalaciones']} instalaciones; {cap['cerradas']} están marcadas como privadas", f"{cap['por_clase']['piscina']} son piscinas y {cap['por_clase']['edificio']} son edificios", f"Otras {cap['por_verificar']} son puntos de Overture Places", f"viven unas {m(cap['viven_cerca']['2'])} personas",
        f"{m(e['si_las_universitarias_cierran'] - e['sin_espacio_hoy'])} más quedarían sin ninguno", f"{m(e['sin_espacio_hoy'] - e['si_abren_las_privadas'])} pasarían a tener uno"]
    D = leer("public/datos/sv/deportes.json")
    medidos = [d for d in D["deportes"] if d["espacios"] is not None]
    en_todos, ninguno = ([d["deporte"] for d in medidos if d["departamentos"] == n] for n in (D["total_departamentos"], 0))
    assert en_todos == ["Baloncesto", "Fútbol"] and ninguno == ["Balonmano", "Hockey", "Rugby"], f"cambió qué deportes están en todos los departamentos o en ninguno: {en_todos}, {ninguno}"
    yield "Deportes según el INDES", [f"Son {len(D['deportes'])} deportes con nombre propio", f"Solo {len(medidos)} se pueden contar", f"en los {D['total_departamentos']} departamentos", f"Hay {D['piscinas']['dibujadas']} piscinas dibujadas y {D['piscinas']['de_25_m']} miden"]

    c = pre["concordancia"]
    fila = lambda t, g: f"| {t} | " + " | ".join(f"{pct(g, r)} % ({pct(g, r, 'pct_sin_espacio_recta')})" for r in (1, 2, 3)) + " |"
    rho = lambda nivel: rango([v for v in nivel["concordancia"].values() if not isinstance(v, dict)])
    contrario = lambda nivel: min(nivel["concordancia"]["criterio contrario"].values())
    sin = lambda nivel: " · ".join(f"{x['pct_sin_sede']:.1f}" for x in nivel["total"]["km"].values())
    yield "Presión de población", [
        f"{entre([v for x in c.values() for k, v in x.items() if k.startswith('jugadores')])} en jugadores por persona",
        f"{m(pre['sin_dato_de_acceso'])} de los {m(pre['espacios_usados'])} espacios",
        fila("Cualquier deporte", "todos"), fila("Fútbol y futsal", "futbol"), fila("Baloncesto", "baloncesto"),
        f"va de {rango([v for x in c.values() for k, v in x.items() if k[:3] in ('1 y', '2 y')])} entre radios y de {rango([v for x in c.values() for k, v in x.items() if k.startswith('calle')])} entre calle y línea recta",
        f"Tienen más gente sin espacio en las 6 {lista([d for d in dep if a_pie[d] == 1])}; menos en las 6, {lista([d for d in dep if a_pie[d] == -1])}. {lista([d for d in dep if not a_pie[d]])} depende",
        f"De los {len(mun)} municipios resisten {sum(x['firme']['todos']['lado'] != 0 for x in mun.values())}",
        f"| Municipal o mayor | {M['sedes']} | {cien(M['total']['km']['10']['personas_por_sede'])} | {sin(M)} % |", f"| Nacional o departamental | {N['sedes']} | {cien(N['total']['km']['50']['personas_por_sede'])} | {sin(N)} % |",
        f"Se calcula de {M['formas']} formas", f"Más gente por sede en las {M['formas']} | Menos en las {M['formas']}", f"Las {M['formas']} formas usan los mismos datos",
        f"| Municipal | {lista(en(M, 1))}: de {round(min(unidades[:corte]), -3):,} a {round(max(unidades[:corte]), -3):,} | {lista(en(M, -1))}: de {round(min(unidades[corte:]), -3):,} a {round(max(unidades[corte:]), -3):,} | "
        f"{len(en(M, 0))} departamentos y {sum(x['lado'] == 0 for x in M['municipios'].values())} de {len(mun)} municipios |",
        f"| Nacional | ninguno | ninguno | los {len(en(N, 0))} departamentos y los {sum(x['lado'] == 0 for x in N['municipios'].values())} municipios |",
        f"concuerda de {rho(M)} (Spearman) entre radios en lo municipal, y de {rho(N)} en lo nacional", f"baja a {contrario(M)} en lo municipal y a {contrario(N)} en lo nacional", f"De {M['sin_tamano']} sedes no hay cancha dibujada"]

    aj = pre["ajuste_censo"]
    yield "Población: Censo 2024", [f"factor va de {aj['factor_min']} a {aj['factor_max']}", f"Los departamentos suman {m(tot['habitantes'])}"]

    T, V = tras["total"], tras["variantes"]
    a_p = lambda t, k: f"| A pie, a {t} | {km(T[k]['media'])} km | {km(T[k]['mediana'])} km | {km(T[k]['p90'])} km |"
    carro = lambda t, k: f"| En carro, a una {t} | " + " | ".join(f"{km(T[k + '-m'][q])} km · {round(T[k + '-min'][q])} min" for q in ("media", "mediana", "p90")) + " |"
    veces = [round(T[k + "-m"]["media"] / T[k + "-m"]["recta_media"], 1) for k in ("municipal", "nacional")]
    yield "Distancias y traslado", [
        f"{m(tras['vias_km'])} km de vías", a_p("cualquier espacio", "pie-todos"), a_p("fútbol", "pie-futbol"), a_p("baloncesto", "pie-baloncesto"),
        carro("sede municipal o mayor", "municipal"), carro("sede nacional o departamental", "nacional"), carro("instalación del INDES", "indes"),
        f"bajaría de {km(V['municipal']['regla_m'])} a {km(V['municipal']['m']['media'])} km", f"subiría de {km(V['nacional']['regla_m'])} a {km(V['nacional']['m']['media'])} km", f"sin las {por['indes']} sedes",
        f"sería {km(T['pie-todos']['recta_media'])} km; a una sede municipal o mayor, {km(T['municipal-m']['recta_media'])} km, y a una nacional, {km(T['nacional-m']['recta_media'])}.", f"es {veces[0]} y {veces[1]} veces más largo",
        f"{m(T['pie-todos']['sin_ruta'])} personas viven donde no hay ruta", f"El {T['pct_hogares_sin_vehiculo']} % de los hogares", f"Las {len(leer('datos/analisis/sv/paradas.json'))} paradas"]

    F, D = via["flujos"], via["distritos"]
    con = [f for f in F if f[3] is not None and f[4] is not None]
    metro = lambda k: D[str(k)][6]
    primero, segundo = {}, {}
    for f in F:  # vienen de mayor a menor
        (segundo.setdefault(f[0], f) if f[0] in primero else primero.setdefault(f[0], f))
    llegan = {}
    for f in F:
        llegan[f[1]] = llegan.get(f[1], 0) + f[2]
    destinos = {}
    for f in primero.values():
        destinos[f[1]] = destinos.get(f[1], 0) + 1
    personas = sum(f[2] for f in F)
    partes = sorted(primero[o][2] / D[str(o)][5] for o in primero)
    yield "Viajes al trabajo, en todo el país", [
        f"{m(sum(d[5] for d in D.values()))} personas trabajan en un distrito distinto", f"{m(personas)} tienen un destino publicado",
        f"El recorrido promedio es {pesado([f[3] for f in con], [f[2] for f in con]):.1f} km (mediana {pesado([f[3] for f in con], [f[2] for f in con], .5):.1f}) y {pesado([f[4] for f in con], [f[2] for f in con]):.0f} minutos",
        *(f"| {D[str(k)][0]} | {n} | {m(llegan[k])} |" for k, n in sorted(destinos.items(), key=lambda x: -x[1])[:5]),
        f"El área metropolitana recibe el {100 * sum(f[2] for f in F if metro(f[1])) / personas:.0f} % de los viajes; el {100 * sum(f[2] for f in F if not metro(f[0]) and not metro(f[1])) / personas:.0f} % ni sale",
        f"reúne el {100 * partes[len(partes) // 2]:.0f} % o menos", f"En {sum(primero[o][2] - f[2] < 10 for o, f in segundo.items())}, el segundo lugar queda a menos de 10 personas"]
    assert all(metro(k) for f in F[:8] for k in f[:2]) and not any(D[str(k)][1] in ("Chalatenango", "Morazán") for f in F[:200] for k in f[:2]), "los 8 o los 200 viajes mayores ya no son como dice la nota"

    A, P = mov["amss"], mov["padron"]
    antes, ahora, S = sum(x["antes"] for x in P.values()), sum(x["ahora"] for x in P.values()), A["total"]["sede"]
    u, W = A["rutas"]["unidades"], [x["personas"] for x in A["trabajo"]]
    trabajo = lambda k: f"{pesado([x[k] for x in A['trabajo']], W):.1f}"
    yield "Tráfico y buses", [
        f"a 20 km/h en hora pico ({A['km_mapa_pico']} km)", f"por cada eje principal ({A['km_ejes']} km)", f"| {S['libre']['media']} min | {S['pico']['media']} min | {A['total']['pct_con_dato']} % de la gente de los {len(A['distritos'])} distritos |",
        f"| {trabajo('libre')} min | {trabajo('pico')} min | {m(sum(W))} de {m(sum(f[2] for f in F if metro(f[0]) and metro(f[1])))} personas |",
        f"La demora media hasta la sede es {S['demora']['media']} min", f"el {A['total']['pct_cerca_eje']['cualquiera']} % de la gente y {A['total']['espacios_cerca_eje']['cualquiera']} de {A['total']['espacios']} espacios",
        f"{m(u[0])} en total", f"{m(u[1])} unidades en circulación, {100 * (1 - u[1] / u[0]):.1f} % menos", f"La mitad pasa cada {A['rutas']['cada_min']:.0f} minutos o menos", f"{A['rutas']['fuera_de_lista']} rutas de 2019 no salen",
        f"{m(antes)} autobuses y microbuses en octubre de 2015 y {m(ahora)} en abril de 2026, {100 * (1 - ahora / antes):.1f} % menos",
        f"Bajaron en {sum(x['ahora'] < x['antes'] for x in P.values())} de {len(P)} departamentos; San Salvador perdió {P['San Salvador']['antes'] - P['San Salvador']['ahora']}",
        f"en enero de 2026: {m(sum(x['permisos'] for x in P.values()))}", f"Cuscatlán tiene {P['Cuscatlán']['ahora']} unidades inscritas y {P['Cuscatlán']['permisos']} con permiso"]

    yield "Dónde rendiría más una cancha", [f"{len(zonas[2])} zonas alcanzarían a {m(gana)} personas"]
    yield "Concentración por deporte", [
        f"{lista(junto['departamentos'])}, con el {junto['pct_gente']} % de la población, reúnen el {junto['baloncesto']['pct_capacidad']} % de la capacidad de baloncesto y el {junto['futbol']['pct_capacidad']} % de la de fútbol",
        f"{junto['sin_deporte']} espacios no dicen", f"todavía tendrían el {junto['baloncesto']['pct_limite']} %", f"tendrían el {junto['futbol']['pct_limite']} %", f"es tenis, con {tot['por_deporte']['tenis']}"]

    H, az = pat["mapeo"], pat["azar"]["todos"]["2"]
    cerca, ahu = H["coinciden"]["150"], H["departamentos"]["Ahuachapán"]
    marcados = lambda lado: [x for x in pat["municipios"].values() if x["todos"]["2"][2] == lado]
    centro = next(x["todos"]["2"] for x in pat["municipios"].values() if x["nombre"] == "San Salvador Centro")
    yield "Qué tan firme es la falta", [
        f"De {H['referencia']} canchas, estadios y polideportivos con nombre de instalación, el {cerca['pct']} % tiene", f"(intervalo de 95 %: {cerca['intervalo'][0]} a {cerca['intervalo'][1]}; por casualidad sería {cerca['por_casualidad']} %)",
        f"En Ahuachapán son {ahu['dibujados']} de {ahu['de']}", f"Los {H['por_verificar']} que no coinciden", f"el {pct('todos', 2)} % a 2 km bajaría a {H['sin_espacio']['2']['con_candidatos']} %",
        f"bajaría a cerca de {round(H['sin_espacio']['2']['si_el_mapa_estuviera_completo'])} %", f"se reparten {m(pat['repeticiones'])} veces al azar",
        f"entre {az['azar_rango'][0]} % y {az['azar_rango'][1]} % de la gente; hoy es el {az['real']} %", f"falta más de lo esperable en {len(marcados(1))} (", f"y menos en {len(marcados(-1))} (",
        f"en San Salvador Centro falta al {centro[0]} % y al azar sería {centro[1]} %"]


def supuestos():
    """Los que viven en el código. Necesita las librerías de requirements.txt."""
    import comun
    import movilidad
    import nivel
    import presion
    import presion_sedes
    import red
    import traslado
    J, veces = comun.JUGADORES, lambda v: " · ".join(map(str, v))
    futbol = [comun.jugadores_futbol(a) for a in (4000, 1500, 0)]
    assert comun.jugadores_futbol(3999) == futbol[1] and comun.jugadores_futbol(1499) == futbol[2]
    yield "Qué se puede concluir hoy", [f"por más de {100 * presion.MARGEN:.0f} %, en todas las formas"]
    yield "Tres niveles que no se comparan entre sí", [f"{veces(r)} km |" for r in (comun.RADIOS, *presion_sedes.RADIOS_SEDE.values())]
    yield "Qué se cuenta", [f"menos de {comun.PIEZA_M2} m² (o {comun.PIEZA_M} m si es línea)", f"como {J['atletismo']} deportistas", f"mide menos de {m(comun.ESTADIO_MIN_M2)} m²", f"no se separan más de {comun.MISMO_TRAZO_M} m"]
    yield "Nivel de cada espacio", [f"menos de {m(nivel.FUTBOL_11_M2)} m² no es sede municipal"]
    yield "Presión de población", [
        f"fútbol {futbol[0]}, {futbol[1]} o {futbol[2]} según área (4,000 y 1,500 m²); futsal, playa y baloncesto {J['futsal']}; voleibol {J['voleibol']}; béisbol {J['beisbol']}; tenis {J['tenis']}; "
        f"atletismo {J['atletismo']}; patinaje {J['patinaje']}; otros y sin dato {J['otros']}"]
    yield "Distancias y traslado", [f"{red.A_PIE_KMH} km por hora", f"de {min(red.KMH.values())} a {max(red.KMH.values())} km por hora", f"calle a {red.ORILLA_M} m de su orilla"]
    yield "Tráfico y buses", [f"a {movilidad.JUNTO_M} m o menos de una línea", f"están a {movilidad.CAMINATA_M} m o menos"]
    yield "Dónde rendiría más una cancha", [f"en cuántas sale una zona a {traslado.MISMA_ZONA_M // 1000} km o menos"]


def contrastes(datos):
    """Los tres programas sueltos: qué frase de la nota corresponde a qué frase de su salida."""
    correr = lambda programa: plano(subprocess.run([sys.executable, str(RAIZ / "analisis" / programa), str(datos)], check=True, capture_output=True, text=True).stdout)
    yield "contraste_poblacion.py", correr("contraste_poblacion.py"), [("baja de 14.7 % a 9.2 %", r"peso 0 error mediano 14\.7 %.*peso 0\.5 error mediano 9\.2 %"), ("de 13.8 % a 9.8 %", r"9\.8 % frente a 13\.8 %"), ("Mejora 38 de 63", r"mejora 38 de 63")]
    yield "contraste_limites.py", correr("contraste_limites.py"), [("los 231 distritos comparables", r"comparables: 231"), ("coinciden en 0.53 de mediana", r"mediana 0\.53"), ("en 109 no llegan a 0.5", r"menor a 0\.5 en 109")]
    yield "exploracion_inicial.py", correr("exploracion_inicial.py"), [
        ("| 396,370 | 279 | 1.53 |", r"396,370 hab · 279 espacios · 1\.53"), ("| 139,203 | 132 | 2.02 |", r"139,203 hab · 132 espacios · 2\.02"), ("| 7,839 | 5 | 3.17 |", r"7,839 hab · 5 espacios · 3\.17")]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--nota", type=Path, default=RAIZ / "METODOLOGIA.md")
    ap.add_argument("--datos", type=Path, help="carpeta con los datos descargados")
    ap.add_argument("--resto", action="store_true", help="lista cada número que no se puede comprobar aquí")
    a = ap.parse_args()
    nota = a.nota.read_text(encoding="utf-8")
    nota = re.sub(r"```.*?```", "", nota[:nota.index("\n## Referencias")], flags=re.S)  # ni bibliografía ni comandos
    secciones = {s.split("\n", 1)[0].split(" (")[0].strip(): plano(s) for s in re.split(r"\n## ", nota)}
    malas, bien, resto = [], 0, dict(secciones)

    def buscar(seccion, frase):
        nonlocal bien
        if frase not in secciones[seccion]:
            return malas.append(f"{seccion}: no aparece «{frase}»")
        bien, resto[seccion] = bien + 1, resto[seccion].replace(frase, " ")
    for seccion, esperadas in frases():
        assert seccion in secciones, f"la nota ya no tiene la sección «{seccion}»"
        for f in esperadas:
            buscar(seccion, f)
    try:
        for seccion, esperadas in supuestos():
            for f in esperadas:
                buscar(seccion, f)
    except ModuleNotFoundError as falta:
        print(f"Sin comprobar los supuestos del código: falta instalar {falta.name} (analisis/requirements.txt).")
    if a.datos:
        for programa, salida, parejas in contrastes(a.datos):
            for frase, patron in parejas:
                if not re.search(patron, salida):
                    malas.append(f"{programa}: su salida ya no respalda «{frase}»")
                buscar(next((s for s, t in secciones.items() if frase in t), next(iter(secciones))), frase)
    numeros = {s: NUMERO.findall(re.sub(r"\]\([^)]*\)|`[^`]*`|\[[\d, ]+\]|\*\*|\.py", " ", t)) for s, t in resto.items()}
    cuantos = sum(len(NUMERO.findall(secciones[s])) - len(NUMERO.findall(resto[s])) for s in secciones)
    print(f"{bien} frases con {cuantos} números coinciden con los resultados.")
    print(f"{sum(map(len, numeros.values()))} números no se comprueban aquí: supuestos, fuentes externas y pruebas de una sola vez.{'' if a.resto else ' Use --resto para verlos.'}")
    if a.resto:
        for s, n in numeros.items():
            if n:
                print(f"  {s}: {', '.join(n)}")
    if malas:
        sys.exit("\nNo coinciden:\n" + "\n".join(f"- {x}" for x in malas))


if __name__ == "__main__":
    main()
