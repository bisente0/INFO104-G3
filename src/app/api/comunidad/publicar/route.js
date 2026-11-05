import { NextResponse } from "next/server";
import { obtenerPosts } from "../comunidad";

export const dynamic = "force-dynamic";

/*
    GET /api/comunidad/publicar -> publicaciones recientes (últimas reseñas).

    Para PUBLICAR ahora se usa POST /api/resenas, que toma el usuario de la
    sesión (antes el usuario venía en el formulario y cualquiera podía
    publicar a nombre de otro).
*/
export async function GET() {
    return NextResponse.json(obtenerPosts());
}
