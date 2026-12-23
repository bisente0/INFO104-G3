/*
    Base de datos de la app: PostgreSQL en Neon, usando el driver serverless
    (@neondatabase/serverless), que habla con Neon por HTTP.

    archivo importable desde api o componnentns pero nno use client
*/
import { neon } from "@neondatabase/serverless";

let cliente = null;

// el cliente se crea la primera vez que se usa (no al importar el archivo),
function obtenerCliente() {
    if (!cliente) {
        if (!process.env.DATABASE_URL) {
            throw new Error("Falta la variable de entorno DATABASE_URL (cadena de conexión de Neon)");
        }
        cliente = neon(process.env.DATABASE_URL);
    }
    return cliente;
}

// devuelve TODAS las filas: [{...}, {...}] (o [] si no hay ninguna)
export async function consultar(texto, params = []) {
    return obtenerCliente().query(texto, params);
}

// devuelve la PRIMERA fila, o null si no hay ninguna
export async function una(texto, params = []) {
    const filas = await consultar(texto, params);
    return filas[0] ?? null;
}

// fecha y hora actual según el servidor
export function fechaServidor() {
    return new Date().toISOString();
}