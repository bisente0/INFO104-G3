"use client";

import { useEffect, useState } from "react";
import Portada from "./portada";
import styles from "./slider.module.css";

const POR_PAGINA = 3;
const INTERVALO_MS = 5000;

export default function SliderResenas({ posts }) {
  const total = posts.length;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const [pagina, setPagina] = useState(0);
  const [pausado, setPausado] = useState(false);

  // Rotación automática (se pausa al pasar el mouse / enfocar)
  useEffect(() => {
    if (pausado || paginas <= 1) return;
    const id = setInterval(() => {
      setPagina((p) => (p + 1) % paginas);
    }, INTERVALO_MS);
    return () => clearInterval(id);
  }, [pausado, paginas, pagina]);

  if (total === 0) {
    return <p>Nadie ha reseñado todavía. ¡Sé el primero!</p>;
  }

  // Si la última página queda incompleta, se rellena volviendo al inicio
  // para que siempre se vean 3 reseñas (cuando existen al menos 3).
  const visibles = Array.from(
    { length: Math.min(POR_PAGINA, total) },
    (_, k) => posts[(pagina * POR_PAGINA + k) % total]
  );

  const ir = (delta) => setPagina((p) => (p + delta + paginas) % paginas);

  return (
    <div
      className={styles.slider}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
    >
      <div className={styles.fila} key={pagina}>
        {visibles.map((post, i) => (
          <article className={styles.post} key={`${post.user}-${post.book_key}-${i}`}>
            <Portada
              bookKey={post.book_key}
              titulo={post.book_name}
              className={styles.portada}
            />
            <strong className={styles.libro} title={post.book_name}>
              {post.book_name}
            </strong>
            <span className={styles.usuario}>@{post.user}</span>
            <span className={styles.meta}>
              {"★".repeat(post.puntuacion ?? 0)} · {post.fecha}
            </span>
            <p className={styles.msg}>{post.msg}</p>
          </article>
        ))}
      </div>

      {paginas > 1 && (
        <div className={styles.controles}>
          <button
            type="button"
            className="beveled-button"
            onClick={() => ir(-1)}
            aria-label="Reseñas anteriores"
          >
            ◀
          </button>
          <div className={styles.puntos}>
            {Array.from({ length: paginas }, (_, i) => (
              <button
                type="button"
                key={i}
                className={`${styles.punto} ${i === pagina ? styles.puntoActivo : ""}`}
                onClick={() => setPagina(i)}
                aria-label={`Ir a la página ${i + 1}`}
                aria-current={i === pagina}
              />
            ))}
          </div>
          <button
            type="button"
            className="beveled-button"
            onClick={() => ir(1)}
            aria-label="Reseñas siguientes"
          >
            ▶
          </button>
        </div>
      )}
    </div>
  );
}
