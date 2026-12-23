# INFO104-G3

## Base de datos (usuarios, accesos, biblioteca y reseñas)

- Se usa Neon (PostgreSQL), para instalar driver `npm install @neondatabase/serverless`, esto nos permite
comunicar con Neon a través de **HTTP** sin depender de un disco, por lo que lo hace ideal en un entorno
como Vercel.
- La comunicación gira alrededor de `src/lib/db.js`, un módulo cuyo propósito es ejecutarse en el servidor.
- Las operaciones usan async y await, porque las consultas devuelven promesas
- Todas las fechas las pone el servidor, en UTC (ISO 8601).
- La estructura se ejecuta una **única** vez y vive en `db/schema.sql`.

| Ruta | Método | Qué hace |
|---|---|---|
| `/api/auth/registro` | POST | crea usuario `{ username, password }` e inicia sesión |
| `/api/auth/login` | POST | inicia sesión (cookie `sesion`, dura 7 días) |
| `/api/auth/logout` | POST | cierra sesión |
| `/api/auth/yo` | GET | usuario con la sesión actual |
| `/api/accesos` | POST | registra una visita `{ ruta }` (solo escribe, no se puede leer desde la web) |
| `/api/biblioteca` | GET / POST / DELETE | mis libros / añadir libro / quitar con `?book_key=` |
| `/api/portadas/[book_key]` | GET | carátula guardada en la base (ver abajo) |
| `/api/resenas` | GET / POST | mis reseñas (o `?book_key=` para ver todas las de un libro) / crear o actualizar |

### Ver el log de accesos (solo devs)

El log **no** es visible para los usuarios ni existe ninguna ruta web para leerlo. Se revisa desde la terminal, en la máquina donde corre la app:

```bash
npm run accesos                      # últimos 50
npm run accesos -- --usuario isi     # de un usuario
npm run accesos -- --tipo login      # registro | login | logout | visita
npm run accesos -- --resumen         # totales por usuario
```

### Carátulas guardadas

Cuando alguien añade un libro a su biblioteca, el servidor descarga la carátula de Open Library **una sola vez** y la guarda en la tabla `portadas` (una por libro, compartida entre todos los usuarios). Mi Biblioteca la carga desde `/api/portadas/[book_key]` y el navegador la guarda en caché por un año.

- Si Open Library no tiene carátula, se guarda como `no_existe`, se muestra `public/sin-portada.svg` y se vuelve a intentar en 7 días.
- Si Open Library está caído al añadir el libro, este se guarda igual y la carátula se descarga la próxima vez que alguien la pida.
- La búsqueda (`/resultados`) sigue usando Open Library directamente, porque esos libros todavía no están guardados.

### Inicio: publicaciones recientes y ranking

Ambos salen de la base de datos (`src/app/api/comunidad/comunidad.js`); `public/post_test.json` y `public/ranking_test.json` ya no se usan.

- **Publicaciones recientes:** las últimas 10 reseñas de todos los usuarios, de la más nueva a la más antigua. Si alguien edita su reseña, sube al principio.
- **Ranking:** los 3 libros con más lectores distintos. Cuenta como lector cualquiera que haya añadido el libro a su biblioteca o lo haya reseñado; si hizo las dos cosas, cuenta una vez.
