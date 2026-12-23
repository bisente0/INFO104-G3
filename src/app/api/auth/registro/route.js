import { NextResponse } from "next/server";
import { validarCredenciales, crearUsuario, iniciarSesion, registrarAcceso } from "@/lib/auth";

// POST /api/auth/registro  { username, password }
export async function POST(request) {
    const { username, password } = await request.json().catch(() => ({}));

    const error = validarCredenciales(username, password);
    if (error) return NextResponse.json({ error }, { status: 400 });


    const usuario = await crearUsuario(username, password);
    if (!usuario) {
        return NextResponse.json({ error: "Ese nombre de usuario ya existe" }, { status: 409 });
    }

    await iniciarSesion(usuario.id);
    await registrarAcceso(usuario.id, "registro");

    return NextResponse.json(usuario, { status: 201 });
}