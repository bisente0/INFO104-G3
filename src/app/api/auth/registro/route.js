import { NextResponse } from "next/server";
import { validarCredenciales, buscarUsuario, crearUsuario, iniciarSesion, registrarAcceso } from "@/lib/auth";

// POST /api/auth/registro  { username, password }
export async function POST(request) {
    const { username, password } = await request.json().catch(() => ({}));

    const error = validarCredenciales(username, password);
    if (error) return NextResponse.json({ error }, { status: 400 });

    if (buscarUsuario(username)) {
        return NextResponse.json({ error: "Ese nombre de usuario ya existe" }, { status: 409 });
    }

    const usuario = crearUsuario(username, password);
    await iniciarSesion(usuario.id);
    await registrarAcceso(usuario.id, "registro");

    return NextResponse.json(usuario, { status: 201 });
}
