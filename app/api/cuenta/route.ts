import { huella, llamar } from "@/lib/base";
import { abrirCuenta, cerrarCuenta, claveNueva, comprobados, cuentaAbierta, cuentasDisponibles, resumen } from "@/lib/cuenta";
import { esMunicipio } from "@/lib/municipios";
import { VERSION_CONSENTIMIENTO, separar } from "@/lib/perfil";
import { direccion, leerObjeto, mismoOrigen, responder } from "@/lib/peticion";

const PERFIL = ["deportes", "quisiera", "barreras", "dias_semana", "edad", "sexo", "municipio"] as const;
const SIN_BASE = "No pudimos conectar con la base. Intente de nuevo en unos minutos.";
const CERRADA = () => responder({ error: "Su cuenta no está abierta en este aparato. Entre de nuevo con su clave." }, 401);

/** Todo lo que cambia algo pasa por aquí: de la propia página, con la cuenta abierta y sin dejar pasar errores de la base */
async function conCuenta(r: Request, hacer: (p_clave: string, o: Record<string, unknown>) => Promise<Response>) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const clave = await cuentaAbierta(), o = await leerObjeto(r, 2048);
  if (!clave) return CERRADA();
  if (!o) return responder({ error: "Datos no válidos." }, 400);
  try {
    return await hacer(clave, o);
  } catch (e) {
    console.error("cuenta: sin conexión con la base", (e as Error).name);
    return responder({ error: SIN_BASE }, 503);
  }
}
/** Las funciones de la base responden false cuando la clave ya no abre ninguna cuenta */
async function segun(res: Response, bien: () => Response | Promise<Response>, no: () => Response = CERRADA) {
  if (res.ok) return (await res.json()) ? bien() : no();
  console.error("cuenta: la base respondió", res.status);
  return res.status === 400 ? responder({ error: "Hay un dato que no cuadra. Revise lo que eligió." }, 400) : responder({ error: SIN_BASE }, 503);
}

export async function GET() {
  try {
    if (!(await cuentasDisponibles())) return responder({ disponible: false, cuenta: null });
    const p_clave = await cuentaAbierta();
    if (!p_clave) return responder({ disponible: true, cuenta: null });
    const res = await llamar("cuenta_ver", { p_clave });
    if (res.ok) return responder({ disponible: true, cuenta: await res.json() });
    console.error("cuenta: la base respondió", res.status);
  } catch (e) {
    console.error("cuenta: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: SIN_BASE }, 503);
}

export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  const o = await leerObjeto(r);
  if (!o) return responder({ error: "Datos no válidos." }, 400);
  if (o.sitio) return responder({ ok: true }, 201); // campo trampa: solo lo llenan programas
  if (o.mayor !== true || o.acepta !== true) return responder({ error: "Para crear la cuenta tiene que marcar las dos casillas." }, 400);
  try {
    if (!(await cuentasDisponibles())) return responder({ error: "Las cuentas todavía no están habilitadas. Puede aportar sin cuenta." }, 503);
    const clave = claveNueva(), p_clave = resumen(clave);
    const res = await llamar("cuenta_crear", { p_clave, p_version: VERSION_CONSENTIMIENTO, p_huella: huella(`crear ${direccion(r)}`) });
    if (res.ok) {
      const p_aportes = comprobados(o.sueltos);
      if (p_aportes.length) await llamar("cuenta_vincular", { p_clave, p_aportes }).catch(() => null); // la cuenta ya existe: no se pierde por esto
      await abrirCuenta(clave);
      return responder({ clave: separar(clave) }, 201);
    }
    if ((await res.text()).includes("limite_diario")) return responder({ error: "Hoy ya se crearon muchas cuentas desde esta conexión. Intente mañana o con otra conexión." }, 429);
    console.error("cuenta: la base respondió", res.status);
  } catch (e) {
    console.error("cuenta: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: SIN_BASE }, 503);
}

/** Guardar el perfil. Lo que llega vacío se borra. */
export const PUT = (r: Request) => conCuenta(r, async (p_clave, o) => {
  if (o.municipio && !esMunicipio(o.municipio)) return responder({ error: "Elija un municipio de la lista." }, 400);
  const p_perfil = Object.fromEntries(PERFIL.map((c) => [c, o[c] ?? null]));
  return segun(await llamar("cuenta_perfil", { p_clave, p_perfil }), () => responder({ ok: true }));
});

/** Cambiar la clave. La anterior deja de servir en todas partes. */
export const PATCH = (r: Request) => conCuenta(r, async (p_clave) => {
  const nueva = claveNueva();
  return segun(await llamar("cuenta_clave", { p_clave, p_nueva: resumen(nueva) }), async () => {
    await abrirCuenta(nueva);
    return responder({ clave: separar(nueva) });
  });
});

/** Retirar un aporte sin revisar, o borrar la cuenta */
export const DELETE = (r: Request) => conCuenta(r, async (p_clave, o) => {
  if (typeof o.aporte === "string" && /^[0-9a-f-]{36}$/.test(o.aporte)) {
    return segun(await llamar("cuenta_retirar", { p_clave, p_aporte: o.aporte }), () => responder({ ok: true }), () => responder({ error: "Ese aporte ya se revisó o ya no está. Vuelva a cargar la página." }, 409));
  }
  if (o.cuenta !== true) return responder({ error: "Datos no válidos." }, 400);
  return segun(await llamar("cuenta_borrar", { p_clave }), async () => { await cerrarCuenta(); return responder({ ok: true }); });
});
