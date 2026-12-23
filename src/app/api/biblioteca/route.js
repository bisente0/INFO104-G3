import { NextResponse } from "next/server";
import db, { fechaServidor } from "@/lib/db";
import { obtenerUsuarioActual } from "@/lib/auth";
import { asegurarPortada } from "@/lib/portadas";

const SIN_SESION = () => NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

// GET /api/biblioteca -> libros del usuario (con su reseña si tiene)
export async function GET(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const listaId = new URL(request.url).searchParams.get("lista_id");

    const libros = listaId ? db.prepare(`
        SELECT b.book_key, b.book_name, b.book_author, b.book_first_publish, b.agregado_en,
               r.texto AS resena, r.puntuacion
        FROM biblioteca b
        LEFT JOIN resenas r ON r.usuario_id = b.usuario_id AND r.book_key = b.book_key
        WHERE b.usuario_id = ? AND b.lista_id = ?
        ORDER BY b.agregado_en DESC
    `).all(usuario.id, listaId) : db.prepare(`
            SELECT b.book_key, b.book_name, b.book_author, b.book_first_publish, b.agregado_en, b.lista_id,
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

    const listaId = libro.lista_id ? Number(libro.lista_id) : null;

    const resultado = db.prepare(`
        INSERT OR IGNORE INTO biblioteca (usuario_id, lista_id, book_key, book_name, book_author, book_first_publish, agregado_en)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
        usuario.id,
        listaId,
        String(libro.book_key),
        String(libro.book_name),
        libro.book_author ?? null,
        Number.isInteger(libro.book_first_publish) ? libro.book_first_publish : null,
        fechaServidor()
    );

    // si el libro ya estaba en la biblioteca, igual hay que asignarle la lista
    if (resultado.changes === 0 && listaId) {
        db.prepare("UPDATE biblioteca SET lista_id = ? WHERE usuario_id = ? AND book_key = ?")
            .run(listaId, usuario.id, String(libro.book_key));
    }}

// DELETE /api/biblioteca?book_key=XXX
export async function DELETE(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const bookKey = new URL(request.url).searchParams.get("book_key");
    db.prepare("DELETE FROM biblioteca WHERE usuario_id = ? AND book_key = ?").run(usuario.id, bookKey);
    return NextResponse.json({ ok: true });
}

export async function PATCH(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return SIN_SESION();

    const { book_key, lista_id } = await request.json().catch(() => ({}));
    if (!book_key) {
        return NextResponse.json({ error: "Falta book_key" }, { status: 400 });
    }

    const listaId = lista_id ? Number(lista_id) : null;

    if (listaId && !db.prepare("SELECT 1 FROM listas WHERE id = ? AND usuario_id = ?").get(listaId, usuario.id)) {
        return NextResponse.json({ error: "Lista no encontrada" }, { status: 404 });
    }

    db.prepare("UPDATE biblioteca SET lista_id = ? WHERE usuario_id = ? AND book_key = ?")
        .run(listaId, usuario.id, String(book_key));

    return NextResponse.json({ ok: true });
}
