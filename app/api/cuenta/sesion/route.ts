import { llamar } from "@/lib/base";
import { abrirCuenta, cerrarCuenta, comprobados, cuentasDisponibles, resumen } from "@/lib/cuenta";
import { normalizar } from "@/lib/perfil";
import { direccion, leerObjeto, mismoOrigen, responder, tope } from "@/lib/peticion";

// La clave tiene 20 caracteres al azar y no se adivina probando: el tope solo cuida la base
const { excedido } = tope();

export async function POST(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  if (excedido(direccion(r), 30)) return responder({ error: "Demasiados intentos. Espere 15 minutos." }, 429);
  const o = await leerObjeto(r, 4096), clave = normalizar(o?.clave);
  if (!clave) return responder({ error: "La clave tiene 20 letras y números. Revise que esté completa." }, 400);
  try {
    if (!(await cuentasDisponibles())) return responder({ error: "Las cuentas todavía no están habilitadas." }, 503);
    const p_clave = resumen(clave), res = await llamar("cuenta_id", { p_clave });
    if (res.ok) {
      if (!(await res.json())) return responder({ error: "Esa clave no abre ninguna cuenta." }, 401);
      const p_aportes = comprobados(o?.sueltos);
      if (p_aportes.length) await llamar("cuenta_vincular", { p_clave, p_aportes }).catch(() => null);
      await abrirCuenta(clave);
      return responder({ ok: true });
    }
    console.error("cuenta: la base respondió", res.status);
  } catch (e) {
    console.error("cuenta: sin conexión con la base", (e as Error).name);
  }
  return responder({ error: "No pudimos conectar con la base. Intente de nuevo en unos minutos." }, 503);
}

export async function DELETE(r: Request) {
  if (!mismoOrigen(r)) return responder({ error: "Solicitud no permitida." }, 403);
  await cerrarCuenta();
  return responder({ ok: true });
}
