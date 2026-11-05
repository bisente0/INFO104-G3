import { asegurarPortada, bookKeyValida } from "@/lib/portadas";

/*
    GET /api/portadas/OL7353617M -> la carátula guardada en nuestra base.

    Si por alguna razón todavía no está (ej. libros guardados antes de que
    existiera la caché), la descarga una vez y la deja guardada.
    El navegador la guarda en caché un año, así que tampoco la vuelve a pedir.
*/
export async function GET(request, { params }) {
    const { book_key } = await params;
    if (!bookKeyValida(book_key)) return new Response("book_key no válida", { status: 400 });

    let portada;
    try {
        portada = await asegurarPortada(book_key);
    } catch (error) {
        console.error(`[portadas] no se pudo descargar ${book_key}:`, error.message);
        return new Response("Carátula no disponible por ahora", { status: 502 });
    }

    if (portada?.estado !== "ok") {
        return new Response("Este libro no tiene carátula", {
            status: 404,
            headers: { "Cache-Control": "public, max-age=86400" },
        });
    }

    return new Response(portada.imagen, {
        headers: {
            "Content-Type": portada.content_type,
            "Content-Length": String(portada.bytes),
            "Cache-Control": "public, max-age=31536000, immutable",
        },
    });
}
