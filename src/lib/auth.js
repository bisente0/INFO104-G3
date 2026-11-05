/*
    Autenticación: contraseñas con hash (scrypt + salt) y sesión con una
    cookie httpOnly que guarda un token aleatorio. El token se busca en la
    tabla `sesiones` para saber quién es el usuario.

    Solo para código de servidor.
*/
import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import db, { fechaServidor } from "./db";

const COOKIE = "sesion";
const DURACION_DIAS = 7;

// ---------- contraseñas ----------

export function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
    const hash = crypto.scryptSync(password, salt, 64).toString("hex");
    return { hash, salt };
}

export function passwordCorrecta(password, hashGuardado, salt) {
    const { hash } = hashPassword(password, salt);
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(hashGuardado, "hex"));
}

// ---------- usuarios ----------

export function validarCredenciales(username, password) {
    if (typeof username !== "string" || !/^[a-zA-Z0-9_.-]{3,20}$/.test(username)) {
        return "El usuario debe tener entre 3 y 20 caracteres (letras, números, _ . -)";
    }
    if (typeof password !== "string" || password.length < 6) {
        return "La contraseña debe tener al menos 6 caracteres";
    }
    return null;
}

export function buscarUsuario(username) {
    return db.prepare("SELECT * FROM usuarios WHERE username = ?").get(username);
}

export function crearUsuario(username, password) {
    const { hash, salt } = hashPassword(password);
    const resultado = db
        .prepare("INSERT INTO usuarios (username, password_hash, salt, creado_en) VALUES (?, ?, ?, ?)")
        .run(username, hash, salt, fechaServidor());
    return { id: Number(resultado.lastInsertRowid), username };
}

// ---------- sesiones ----------

export async function iniciarSesion(usuarioId) {
    const token = crypto.randomBytes(32).toString("hex");
    const ahora = new Date();
    const expira = new Date(ahora.getTime() + DURACION_DIAS * 24 * 60 * 60 * 1000);

    db.prepare("INSERT INTO sesiones (token, usuario_id, creado_en, expira_en) VALUES (?, ?, ?, ?)")
        .run(token, usuarioId, ahora.toISOString(), expira.toISOString());

    // `secure` solo si la página se pidió por HTTPS: si no, el navegador
    // descarta la cookie al entrar por IP con http:// (ej. http://192.168.1.10:3000)
    const h = await headers();
    const esHttps = h.get("x-forwarded-proto") === "https" || process.env.COOKIE_SECURE === "true";

    const jar = await cookies();
    jar.set(COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: esHttps,
        path: "/",
        expires: expira,
    });
}

export async function cerrarSesion() {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (token) db.prepare("DELETE FROM sesiones WHERE token = ?").run(token);
    jar.delete(COOKIE);
}

// devuelve { id, username } o null si no hay sesión válida
export async function obtenerUsuarioActual() {
    const jar = await cookies();
    const token = jar.get(COOKIE)?.value;
    if (!token) return null;

    const fila = db.prepare(`
        SELECT u.id, u.username
        FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
        WHERE s.token = ? AND s.expira_en > ?
    `).get(token, fechaServidor());

    return fila ? { id: fila.id, username: fila.username } : null;
}

// ---------- log de accesos ----------

export async function registrarAcceso(usuarioId, tipo, ruta = null) {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? null;
    const userAgent = h.get("user-agent")?.slice(0, 300) ?? null;
    const fecha = fechaServidor();

    db.prepare("INSERT INTO accesos (usuario_id, tipo, ruta, ip, user_agent, fecha) VALUES (?, ?, ?, ?, ?, ?)")
        .run(usuarioId, tipo, ruta, ip, userAgent, fecha);

    return fecha;
}
