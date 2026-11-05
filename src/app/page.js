import styles from "./page.module.css";
import Bar from "./components/bar";
import Link from "next/link";
import Portada from "./components/portada";
import { obtenerPosts, obtenerTopLibros } from "./api/comunidad/comunidad";


export const dynamic = "force-dynamic";

// fechas del servidor (UTC) mostradas en hora de Chile
function mostrarFecha(iso) {
  return new Date(iso).toLocaleDateString("es-CL", { timeZone: "America/Santiago" });
}

export default function Home() {
  const ranking = obtenerTopLibros(3);
  const lectores = obtenerPosts();

  return (
    <>
      <Bar />
      <main className={styles.main}>
        <section className={`beveled-box ${styles.hero} ${styles.card}`}>
          <h1 className={styles.tituloPixel}>SUPERPAGINA!!</h1>
          <p className={styles.subtitulo}>
            <span className="parpadear">  ☆★ ATENCIOOOON ★☆  </span>
            LEE IGNORANTE 🔥🔥🔥🔥
          </p>
          <Link href="/busqueda" className="beveled-button">
            BÚSQUEDA 🔍
          </Link>
        </section>



        <div className={styles.layoutColumnas}>

        <div className={styles.columnaPrincipal}>
        <section className={styles.novedades}>
          <h2 className={styles.tituloSeccion}>
            PUBLICACIONES RECIENTES 
          </h2>
          <div className={styles.slider}>
            <div className={styles.sliderContenido}>
            {lectores.length === 0 && <p>Nadie ha reseñado todavía. ¡Sé el primero!</p>}
            {lectores.map((lector) => (
            <div className={styles.post} key={`${lector.user}-${lector.book_key}`}>

              <h3>{lector.user}</h3>
              <strong>{lector.book_name}</strong>
              <p>{"★".repeat(lector.puntuacion ?? 0)} · {mostrarFecha(lector.date)}</p>
              <p>{lector.msg}</p>

              <Portada bookKey={lector.book_key} titulo={lector.book_name} className={styles.portada} />

              </div>
              ))}
          </div>
          </div>
        </section>
      </div>

      <div className={styles.columnaLateral}>
        <section className={styles.sugerencias}>
          <h2 className={styles.tituloSeccion}>RANKING</h2>
          <div className={styles.grid}>
            {ranking.length === 0 && <p>No hay datos todavía.</p>}
            {ranking.map((libro, i) => (
              <details key={libro.book_key}>
                <summary>
                  {i + 1}. {libro.book_name} ({libro.book_author ?? "Autor desconocido"}) — {libro.total} {libro.total === 1 ? "lector" : "lectores"}
                  </summary>
                  <p>
                    📚 {libro.guardados} en bibliotecas · 🤔 {libro.resenas} reseñas
                    {libro.promedio != null && ` · ★ ${libro.promedio}`}
                  </p>
                  <ul>
                    {libro.lectores.map((usuario) => (
                      <li key={usuario}>{usuario}</li>
                      ))}
                      </ul>
                      </details>
                    ))}
                    </div>
                    </section>
                    </div>
                    </div>


      <footer className={`beveled-box ${styles.footer}`}>
        <p> PROTOTIPO DE APLICACIÓN. ÚLTIMA UPDATE (22/10/2026) </p>
      </footer>

      </main>
    </>

  );
}
