/*
    Datos de la comunidad para el inicio, ahora sacados de la base de datos
    (antes salían de public/post_test.json).

    - Publicaciones recientes = las últimas reseñas de todos los usuarios.
    - Ranking = libros con más lectores distintos, contando a cualquiera que
      lo haya AÑADIDO a su biblioteca o lo haya RESEÑADO (sin contar doble
      si hizo las dos cosas).

    Solo para código de servidor.
*/
import db from "@/lib/db";

export function obtenerPosts(cantidad = 10) {
    return db.prepare(`
        SELECT u.username AS user,
               r.book_key, r.book_name, r.book_author,
               r.texto AS msg, r.puntuacion,
               r.actualizado_en AS date
        FROM resenas r JOIN usuarios u ON u.id = r.usuario_id
        ORDER BY r.actualizado_en DESC
        LIMIT ?
    `).all(cantidad);
}

// sistema ranking
export function obtenerTopLibros(cantidad = 3) {
    const filas = db.prepare(`
        WITH actividad AS (
            SELECT usuario_id, book_key FROM biblioteca
            UNION                        -- UNION (sin ALL) elimina duplicados usuario+libro
            SELECT usuario_id, book_key FROM resenas
        ),
        nombres AS (
            SELECT book_key, book_name, book_author FROM biblioteca
            UNION ALL
            SELECT book_key, book_name, book_author FROM resenas
        )
        SELECT a.book_key,
               (SELECT book_name   FROM nombres n WHERE n.book_key = a.book_key LIMIT 1) AS book_name,
               (SELECT book_author FROM nombres n WHERE n.book_key = a.book_key LIMIT 1) AS book_author,
               COUNT(*) AS total,
               (SELECT COUNT(*) FROM biblioteca b WHERE b.book_key = a.book_key) AS guardados,
               (SELECT COUNT(*) FROM resenas r WHERE r.book_key = a.book_key)    AS resenas,
               (SELECT ROUND(AVG(puntuacion), 1) FROM resenas r WHERE r.book_key = a.book_key) AS promedio,
               GROUP_CONCAT(u.username) AS lectores
        FROM actividad a JOIN usuarios u ON u.id = a.usuario_id
        GROUP BY a.book_key
        ORDER BY total DESC, resenas DESC, book_name
        LIMIT ?
    `).all(cantidad);

    return filas.map((f) => ({ ...f, lectores: f.lectores ? f.lectores.split(",") : [] }));
}
