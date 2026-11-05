import { obtenerUsuarioActual, registrarAcceso } from "@/lib/auth";

/*
    POST /api/accesos { ruta } -> registra una visita a una página.
    La fecha la pone el servidor; el navegador solo manda la ruta.
    Si no hay sesión se guarda igual, como visita anónima.

    Esta ruta SOLO escribe. El log no se puede leer desde la web:
    los devs lo revisan con `npm run accesos` (ver scripts/ver-accesos.mjs).
*/
export async function POST(request) {
    const { ruta } = await request.json().catch(() => ({}));
    const usuario = await obtenerUsuarioActual();
    const rutaLimpia = typeof ruta === "string" ? ruta.slice(0, 200) : null;

    await registrarAcceso(usuario?.id ?? null, "visita", rutaLimpia);
    return new Response(null, { status: 204 });
}
