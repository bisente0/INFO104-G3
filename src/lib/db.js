/*
    Base de datos de la app (SQLite, usando el módulo node:sqlite que viene
    con Node 22+, no hay que instalar nada).

    El archivo se crea solo en data/superpagina.db la primera vez que se usa.
    Todas las fechas las pone el SERVIDOR (nunca el navegador), en formato
    ISO UTC, ej: "2026-11-04T15:08:00.000Z".

    OJO: este archivo solo se puede importar desde código de servidor
    (rutas /api o server components), nunca desde un "use client".
*/
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const CARPETA = path.join(process.cwd(), "data");
const RUTA_DB = path.join(CARPETA, "superpagina.db");

const ESQUEMA = `

CREATE TABLE IF NOT EXISTS usuarios (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    salt          TEXT NOT NULL,
    creado_en     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    nombre TEXT NOT NULL,
    creada_en TEXT NOT NULL,
    UNIQUE(usuario_id, nombre)
);

CREATE TABLE IF NOT EXISTS biblioteca (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id         INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    lista_id           INTEGER REFERENCES listas(id) ON DELETE SET NULL,
    book_key           TEXT NOT NULL,
    book_name          TEXT NOT NULL,
    book_author        TEXT,
    book_first_publish INTEGER,
    agregado_en        TEXT NOT NULL,
    UNIQUE (usuario_id, book_key)
);



CREATE TABLE IF NOT EXISTS sesiones (
    token       TEXT PRIMARY KEY,
    usuario_id  INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    creado_en   TEXT NOT NULL,
    expira_en   TEXT NOT NULL
);

-- log de accesos: cada login, logout, registro y visita a una página
CREATE TABLE IF NOT EXISTS accesos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id  INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    tipo        TEXT NOT NULL,          -- 'registro' | 'login' | 'logout' | 'visita'
    ruta        TEXT,
    ip          TEXT,
    user_agent  TEXT,
    fecha       TEXT NOT NULL
);

-- una reseña por usuario y libro (si reseña de nuevo, se actualiza)
CREATE TABLE IF NOT EXISTS resenas (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id     INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    book_key       TEXT NOT NULL,
    book_name      TEXT NOT NULL,
    book_author    TEXT,
    texto          TEXT NOT NULL,
    puntuacion     INTEGER CHECK (puntuacion BETWEEN 1 AND 5),
    creado_en      TEXT NOT NULL,
    actualizado_en TEXT NOT NULL,
    UNIQUE (usuario_id, book_key)
);

-- carátulas descargadas de Open Library, UNA por libro (compartida entre usuarios)
CREATE TABLE IF NOT EXISTS portadas (
    book_key      TEXT PRIMARY KEY,
    estado        TEXT NOT NULL,        -- 'ok' | 'no_existe' (Open Library no tiene carátula)
    imagen        BLOB,
    content_type  TEXT,
    bytes         INTEGER,
    descargado_en TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_accesos_usuario ON accesos(usuario_id, fecha);
`;

function abrir() {
    fs.mkdirSync(CARPETA, { recursive: true });
    const db = new DatabaseSync(RUTA_DB);
    db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    db.exec(ESQUEMA);
    try {
    db.exec("ALTER TABLE biblioteca ADD COLUMN lista_id INTEGER;");
    } catch (err) {
    if (!String(err.message).includes("duplicate column name")) {
        console.error("Error agregando lista_id:", err.message);
    }
}
    return db;
}

// se guarda en globalThis para no abrir la base de nuevo en cada recarga de `next dev`
const db = globalThis.__superpaginaDB ?? (globalThis.__superpaginaDB = abrir());

export default db;

// fecha y hora actual según el servidor
export function fechaServidor() {
    return new Date().toISOString();
}
