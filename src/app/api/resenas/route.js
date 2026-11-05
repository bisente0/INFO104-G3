import { NextResponse } from "next/server";
import db, { fechaServidor } from "@/lib/db";
import { obtenerUsuarioActual } from "@/lib/auth";
import { asegurarPortada } from "@/lib/portadas";

// GET /api/resenas            -> reseñas del usuario con sesión
// GET /api/resenas?book_key=X -> todas las reseñas de ese libro (público)
export async function GET(request) {
    const bookKey = new URL(request.url).searchParams.get("book_key");

    if (bookKey) {
        const resenas = db.prepare(`
            SELECT u.username, r.texto, r.puntuacion, r.actualizado_en
            FROM resenas r JOIN usuarios u ON u.id = r.usuario_id
            WHERE r.book_key = ? ORDER BY r.actualizado_en DESC
        `).all(bookKey);
        return NextResponse.json(resenas);
    }

    const usuario = await obtenerUsuarioActual();
    if (!usuario) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

    const resenas = db.prepare(`
        SELECT book_key, book_name, book_author, texto, puntuacion, creado_en, actualizado_en
        FROM resenas WHERE usuario_id = ? ORDER BY actualizado_en DESC
    `).all(usuario.id);
    return NextResponse.json(resenas);
}

// POST /api/resenas { book_key, book_name, book_author, texto, puntuacion }
// Si el usuario ya reseñó ese libro, se actualiza la reseña.
export async function POST(request) {
    const usuario = await obtenerUsuarioActual();
    if (!usuario) return NextResponse.json({ error: "Debes iniciar sesión" }, { status: 401 });

    const datos = await request.json().catch(() => ({}));
    const texto = typeof datos.texto === "string" ? datos.texto.trim() : "";
    const puntuacion = Number(datos.puntuacion);

    if (!datos.book_key || !datos.book_name || !texto) {
        return NextResponse.json({ error: "Faltan book_key, book_name o texto" }, { status: 400 });
    }
    if (texto.length > 2000) {
        return NextResponse.json({ error: "La reseña es muy larga (máx. 2000 caracteres)" }, { status: 400 });
    }
    if (!Number.isInteger(puntuacion) || puntuacion < 1 || puntuacion > 5) {
        return NextResponse.json({ error: "La puntuación debe ser de 1 a 5" }, { status: 400 });
    }

    const ahora = fechaServidor();
    db.prepare(`
        INSERT INTO resenas (usuario_id, book_key, book_name, book_author, texto, puntuacion, creado_en, actualizado_en)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (usuario_id, book_key)
        DO UPDATE SET texto = excluded.texto, puntuacion = excluded.puntuacion, actualizado_en = excluded.actualizado_en
    `).run(usuario.id, String(datos.book_key), String(datos.book_name), datos.book_author ?? null, texto, puntuacion, ahora, ahora);

    // la reseña aparece en "publicaciones recientes", así que dejamos su carátula guardada
    try {
        await asegurarPortada(String(datos.book_key));
    } catch (error) {
        console.error(`[portadas] no se pudo descargar ${datos.book_key}:`, error.message);
    }

    return NextResponse.json({ mensaje: "Reseña guardada", fecha: ahora }, { status: 201 });
}
