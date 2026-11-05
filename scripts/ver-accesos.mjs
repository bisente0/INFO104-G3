/*
    Log de accesos SOLO PARA DEVS. Lee la base directo desde el disco del
    servidor, así que no existe ninguna ruta web que lo exponga.

    Uso:
      npm run accesos                         -> últimos 50 accesos
      npm run accesos -- --usuario isi        -> solo de ese usuario
      npm run accesos -- --tipo login         -> solo un tipo (registro | login | logout | visita)
      npm run accesos -- --limite 200         -> cambiar cuántos se muestran
      npm run accesos -- --resumen            -> totales por usuario
*/
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

const RUTA_DB = path.join(process.cwd(), "data", "superpagina.db");
if (!fs.existsSync(RUTA_DB)) {
    console.error("No existe data/superpagina.db todavía. Corre la app (npm run dev) al menos una vez.");
    process.exit(1);
}

const { values } = parseArgs({
    options: {
        usuario: { type: "string" },
        tipo: { type: "string" },
        limite: { type: "string", default: "50" },
        resumen: { type: "boolean", default: false },
    },
});

const db = new DatabaseSync(RUTA_DB, { readOnly: true });

// las fechas se guardan en UTC; aquí se muestran en hora de Chile
const hora = (iso) => new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago" });

if (values.resumen) {
    const filas = db.prepare(`
        SELECT COALESCE(u.username, '(anónimo)') AS usuario,
               COUNT(*) AS total,
               SUM(a.tipo = 'login') AS logins,
               SUM(a.tipo = 'visita') AS visitas,
               MAX(a.fecha) AS ultimo
        FROM accesos a LEFT JOIN usuarios u ON u.id = a.usuario_id
        GROUP BY a.usuario_id ORDER BY ultimo DESC
    `).all();
    console.table(filas.map((f) => ({ ...f, ultimo: hora(f.ultimo) })));
} else {
    const filtros = [];
    const params = [];
    if (values.usuario) { filtros.push("u.username = ? COLLATE NOCASE"); params.push(values.usuario); }
    if (values.tipo) { filtros.push("a.tipo = ?"); params.push(values.tipo); }

    const filas = db.prepare(`
        SELECT a.fecha, COALESCE(u.username, '(anónimo)') AS usuario, a.tipo, a.ruta, a.ip
        FROM accesos a LEFT JOIN usuarios u ON u.id = a.usuario_id
        ${filtros.length ? "WHERE " + filtros.join(" AND ") : ""}
        ORDER BY a.fecha DESC LIMIT ?
    `).all(...params, Number(values.limite) || 50);

    console.table(filas.map((f) => ({ ...f, fecha: hora(f.fecha) })));
}
