/*
    Caché de carátulas.

    La primera vez que alguien guarda un libro, el servidor descarga su
    carátula de Open Library y la guarda en la tabla `portadas`. Después se
    sirve siempre desde /api/portadas/[book_key], sin volver a Open Library.
    Como la tabla usa book_key como clave, si 100 usuarios guardan el mismo
    libro, la imagen se descarga y se guarda una sola vez.

    Versión para Neon/PostgreSQL: leerPortada ahora es async.

    Solo para código de servidor.
*/
import { consultar, una, fechaServidor } from "./db";

// se puede cambiar con una variable de entorno (útil para pruebas)
const BASE_COVERS = process.env.OPENLIBRARY_COVERS_URL ?? "https://covers.openlibrary.org";
const TAMANO = "M";                        // S | M | L  (M ≈ 180px de ancho, ~10-30 KB)
const MAX_BYTES = 2 * 1024 * 1024;         // no guardamos nada de más de 2 MB
const TIMEOUT_MS = 8000;
const REINTENTAR_SIN_PORTADA_DIAS = 7;     // si no tenía carátula, volvemos a preguntar después de esto

// solo aceptamos IDs con el formato de Open Library (ej. OL7353617M)
export function bookKeyValida(bookKey) {
    return typeof bookKey === "string" && /^OL\d+[MW]$/.test(bookKey);
}

export async function leerPortada(bookKey) {
    return una("SELECT * FROM portadas WHERE book_key = $1", [bookKey]);
}

function haySinPortadaReciente(fila) {
    if (fila?.estado !== "no_existe") return false;
    const dias = (Date.now() - new Date(fila.descargado_en).getTime()) / 86_400_000;
    return dias < REINTENTAR_SIN_PORTADA_DIAS;
}

async function descargarDeOpenLibrary(bookKey) {
    // default=false hace que Open Library responda 404 en vez de una imagen en blanco
    const url = `${BASE_COVERS}/b/olid/${bookKey}-${TAMANO}.jpg?default=false`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });

    if (res.status === 404) {
        await consultar(
            `INSERT INTO portadas (book_key, estado, descargado_en) VALUES ($1, 'no_existe', $2)
             ON CONFLICT (book_key) DO UPDATE SET
                 estado = 'no_existe', imagen = NULL, descargado_en = EXCLUDED.descargado_en`,
            [bookKey, fechaServidor()]
        );
        return leerPortada(bookKey);
    }

    const tipo = res.headers.get("content-type") ?? "";
    if (!res.ok || !tipo.startsWith("image/")) {
        throw new Error(`Open Library respondió ${res.status} (${tipo})`);
    }

    const imagen = Buffer.from(await res.arrayBuffer());
    if (imagen.length === 0 || imagen.length > MAX_BYTES) {
        throw new Error(`Tamaño de carátula no válido: ${imagen.length} bytes`);
    }

    // `imagen` (un Buffer) se guarda en la columna BYTEA
    await consultar(
        `INSERT INTO portadas (book_key, estado, imagen, content_type, bytes, descargado_en)
         VALUES ($1, 'ok', $2, $3, $4, $5)
         ON CONFLICT (book_key) DO UPDATE SET
             estado = 'ok', imagen = EXCLUDED.imagen, content_type = EXCLUDED.content_type,
             bytes = EXCLUDED.bytes, descargado_en = EXCLUDED.descargado_en`,
        [bookKey, imagen, tipo, imagen.length, fechaServidor()]
    );

    return leerPortada(bookKey);
}

// Evita descargas repetidas SOLO dentro de una misma instancia del servidor.
// En Vercel pueden existir varias instancias a la vez, así que dos usuarios
// podrían descargar el mismo libro a la vez; no pasa nada malo, porque el
// INSERT ... ON CONFLICT deja una sola fila por libro.
const descargasEnCurso = new Map();

/*
    Devuelve la fila de la portada (estado 'ok' o 'no_existe').
    Solo va a Open Library si todavía no la tenemos guardada.
    Si Open Library falla, lanza un error (y se reintenta la próxima vez).
*/
export async function asegurarPortada(bookKey) {
    if (!bookKeyValida(bookKey)) return null;

    const guardada = await leerPortada(bookKey);
    if (guardada?.estado === "ok" || haySinPortadaReciente(guardada)) return guardada;

    if (!descargasEnCurso.has(bookKey)) {
        const promesa = descargarDeOpenLibrary(bookKey).finally(() => descargasEnCurso.delete(bookKey));
        descargasEnCurso.set(bookKey, promesa);
    }
    return descargasEnCurso.get(bookKey);
}