/*
    dependiente de cadena de conexión!!

    Uso:
      npm run accesos                         -> últimos 50 accesos
      npm run accesos -- --usuario isi        -> solo de ese usuario
      npm run accesos -- --tipo login         -> solo un tipo (registro | login | logout | visita)
      npm run accesos -- --limite 200         -> cambiar cuántos se muestran
      npm run accesos -- --resumen            -> totales por usuario
*/
import { neon } from "@neondatabase/serverless";
import { parseArgs } from "node:util";

if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL. Revisa que esté en .env.local y que package.json use --env-file=.env.local");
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

const sql = neon(process.env.DATABASE_URL);

// las fechas se guardan en UTC; aquí se muestran en hora de Chile
const hora = (fecha) => new Date(fecha).toLocaleString("es-CL", { timeZone: "America/Santiago" });

if (values.resumen) {

    const filas = await sql.query(`
        SELECT COALESCE(u.username, '(anónimo)') AS usuario,
               COUNT(*)::int AS total,
               COUNT(*) FILTER (WHERE a.tipo = 'login')::int AS logins,
               COUNT(*) FILTER (WHERE a.tipo = 'visita')::int AS visitas,
               MAX(a.fecha::timestamptz) AS ultimo
        FROM accesos a LEFT JOIN usuarios u ON u.id = a.usuario_id
        GROUP BY a.usuario_id, u.username
        ORDER BY ultimo DESC
    `);
    console.table(filas.map((f) => ({ ...f, ultimo: hora(f.ultimo) })));
} else {
    const filtros = [];
    const params = [];
    // cada filtro agrega su valor a `params` y usa su número ($1, $2, ...)
    if (values.usuario) {
        params.push(values.usuario);
        filtros.push(`lower(u.username) = lower($${params.length})`);
    }
    if (values.tipo) {
        params.push(values.tipo);
        filtros.push(`a.tipo = $${params.length}`);
    }
    params.push(Number(values.limite) || 50);

    const filas = await sql.query(
        `SELECT a.fecha, COALESCE(u.username, '(anónimo)') AS usuario, a.tipo, a.ruta, a.ip
         FROM accesos a LEFT JOIN usuarios u ON u.id = a.usuario_id
         ${filtros.length ? "WHERE " + filtros.join(" AND ") : ""}
         ORDER BY a.fecha::timestamptz DESC LIMIT $${params.length}`,
        params
    );

    console.table(filas.map((f) => ({ ...f, fecha: hora(f.fecha) })));
}