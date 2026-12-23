import { NextResponse } from "next/server";
import db, { fechaServidor } from "@/lib/db";
import { obtenerUsuarioActual } from "@/lib/auth";

const SIN_SESION = () => NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

export async function GET() {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const listas = db.prepare(`
        SELECT id, nombre, creada_en
        FROM listas
        WHERE usuario_id = ?
        ORDER BY creada_en DESC
    `).all(usuario.id);

    return NextResponse.json(listas);
}

export async function POST(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const body = await request.json().catch(() => ({}));
    const nombre = String(body.nombre ?? "").trim();

    if (!nombre) {
        return NextResponse.json({ error: "Falta el nombre de la lista" }, { status: 400 });
    }

    const creada_en = fechaServidor();
    const resultado = db.prepare(`
        INSERT OR IGNORE INTO listas (usuario_id, nombre, creada_en)
        VALUES (?, ?, ?)
    `).run(usuario.id, nombre, creada_en);

    if (resultado.changes === 0) {
        return NextResponse.json({ error: "Ya tienes una lista con ese nombre" }, { status: 409 });
    }

    return NextResponse.json(
        { id: resultado.lastInsertRowid, nombre, creada_en },
        { status: 201 }
    );
}

export async function DELETE(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const id = new URL(request.url).searchParams.get("id");
    db.prepare("DELETE FROM listas WHERE usuario_id = ? AND id = ?").run(usuario.id, id);
    return NextResponse.json({ ok: true });
}

