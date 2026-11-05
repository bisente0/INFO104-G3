import { NextResponse } from "next/server";
import { obtenerUsuarioActual } from "@/lib/auth";

// GET /api/auth/yo -> usuario con sesión iniciada, o null
export async function GET() {
    return NextResponse.json({ usuario: await obtenerUsuarioActual() });
}
