import { NextResponse } from "next/server";
import { buscarUsuario, passwordCorrecta, iniciarSesion, registrarAcceso } from "@/lib/auth";

// POST /api/auth/login  { username, password }
export async function POST(request) {
    const { username, password } = await request.json().catch(() => ({}));

    const usuario = typeof username === "string" ? await buscarUsuario(username) : null;
    if (!usuario || typeof password !== "string" || !passwordCorrecta(password, usuario.password_hash, usuario.salt)) {
        return NextResponse.json({ error: "Usuario o contraseña incorrectos" }, { status: 401 });
    }

    await iniciarSesion(usuario.id);
    await registrarAcceso(usuario.id, "login");

    return NextResponse.json({ id: usuario.id, username: usuario.username });
}
