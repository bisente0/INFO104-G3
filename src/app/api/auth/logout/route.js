import { NextResponse } from "next/server";
import { obtenerUsuarioActual, cerrarSesion, registrarAcceso } from "@/lib/auth";

// POST /api/auth/logout
export async function POST() {
    const usuario = await obtenerUsuarioActual();
    if (usuario) await registrarAcceso(usuario.id, "logout");
    await cerrarSesion();
    return NextResponse.json({ ok: true });
}
