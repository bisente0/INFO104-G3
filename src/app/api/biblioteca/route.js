import { NextResponse } from "next/server";
import db, { fechaServidor } from "@/lib/db";
import { obtenerUsuarioActual } from "@/lib/auth";
import { asegurarPortada } from "@/lib/portadas";

const SIN_SESION = () => NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

// GET /api/biblioteca -> libros del usuario (con su reseña si tiene)
export async function GET() {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const libros = db.prepare(`
        SELECT b.book_key, b.book_name, b.book_author, b.book_first_publish, b.agregado_en,
               r.texto AS resena, r.puntuacion
        FROM biblioteca b
        LEFT JOIN resenas r ON r.usuario_id = b.usuario_id AND r.book_key = b.book_key
        WHERE b.usuario_id = ?
        ORDER BY b.agregado_en DESC
    `).all(usuario.id);

    return NextResponse.json(libros);
}

// POST /api/biblioteca { book_key, book_name, book_author, book_first_publish }
export async function POST(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const libro = await request.json().catch(() => ({}));
    if (!libro.book_key || !libro.book_name) {
        return NextResponse.json({ error: "Faltan book_key o book_name" }, { status: 400 });
    }

    const resultado = db.prepare(`
        INSERT OR IGNORE INTO biblioteca (usuario_id, book_key, book_name, book_author, book_first_publish, agregado_en)
        VALUES (?, ?, ?, ?, ?, ?)
    `).run(
        usuario.id,
        String(libro.book_key),
        String(libro.book_name),
        libro.book_author ?? null,
        Number.isInteger(libro.book_first_publish) ? libro.book_first_publish : null,
        fechaServidor()
    );

    // guarda la carátula en nuestra base (si ya estaba, no hace nada).
    // Si Open Library falla, el libro se guarda igual y la carátula se baja más tarde.
    try {
        await asegurarPortada(String(libro.book_key));
    } catch (error) {
        console.error(`[portadas] no se pudo descargar ${libro.book_key}:`, error.message);
    }

    if (resultado.changes === 0) {
        return NextResponse.json({ mensaje: "Ya estaba en tu biblioteca" }, { status: 200 });
    }
    return NextResponse.json({ mensaje: "Añadido a tu biblioteca" }, { status: 201 });
}

// DELETE /api/biblioteca?book_key=XXX
export async function DELETE(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const bookKey = new URL(request.url).searchParams.get("book_key");
    db.prepare("DELETE FROM biblioteca WHERE usuario_id = ? AND book_key = ?").run(usuario.id, bookKey);
    return NextResponse.json({ ok: true });
}
