"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Bar from "../components/bar";
import styles from "../biblioteca/biblio.module.css";

function mostrarFecha(iso) {
  return new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago" });
}

export default function Listas() {
  return (
    <Suspense fallback={<><Bar /><main className={styles.main}><p>Cargando ↺</p></main></>}>
      <ContenidoLista />
    </Suspense>
  );
}

function ContenidoLista() {
  const searchParams = useSearchParams();
  const idLista = searchParams.get("id");
  const nombreLista = searchParams.get("nombre") || "LISTA";

  const [libros, setLibros] = useState([]);
  const [estado, setEstado] = useState("cargando"); // "cargando" | "listo" | "error"
  const [resenando, setResenando] = useState(null);
  const [textoResena, setTextoResena] = useState("");
  const [puntuacion, setPuntuacion] = useState(5);
  const [mensajes, setMensajes] = useState({});

  // Aquí es donde se hace la conexión con /api/biblioteca filtrando por lista_id
  useEffect(() => {
    if (!idLista) {
      setEstado("listo");
      return;
    }

    fetch(`/api/biblioteca?lista_id=${idLista}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setLibros(await res.json());
        setEstado("listo");
      })
      .catch(() => setEstado("error"));
  }, [idLista]);

  async function quitar(bookKey) {
    await fetch(`/api/biblioteca?book_key=${encodeURIComponent(bookKey)}`, { method: "DELETE" });
    setLibros((prev) => prev.filter((libro) => libro.book_key !== bookKey));
  }

  function abrirResena(libro) {
    if (resenando === libro.book_key) return setResenando(null);
    setResenando(libro.book_key);
    setTextoResena(libro.resena ?? "");
    setPuntuacion(libro.puntuacion ?? 5);
  }

  async function guardarResena(e, libro) {
    e.preventDefault();
    const res = await fetch("/api/resenas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        book_key: libro.book_key,
        book_name: libro.book_name,
        book_author: libro.book_author,
        texto: textoResena,
        puntuacion,
      }),
    });
    const data = await res.json();

    if (res.ok) {
      setLibros((prev) =>
        prev.map((l) =>
          l.book_key === libro.book_key ? { ...l, resena: textoResena.trim(), puntuacion } : l
        )
      );
      setResenando(null);
    }
    setMensajes((prev) => ({
      ...prev,
      [libro.book_key]: res.ok ? `✔ ${data.mensaje}` : `⚠ ${data.error}`,
    }));
  }

  return (
    <>
      <Bar />
      <main className={styles.main}>
        <section className={`beveled-box ${styles.card} ${styles.hero}`}>
          <h1 className={styles.titulopixel}>📁 {nombreLista}</h1>
        </section>

        <div style={{ margin: "12px 0" }}>
          <Link href="/biblioteca" className="beveled-button">
            ← VOLVER A MI BIBLIOTECA
          </Link>
        </div>

        {estado === "cargando" && <p>Cargando ↺</p>}
        {estado === "error" && <p>No se pudieron cargar los libros de esta lista :(</p>}

        {estado === "listo" && libros.length === 0 && (
          <p>Todavía no tienes libros en esta lista.</p>
        )}

        {estado === "listo" && libros.length > 0 && (
          <>
            <p className={styles.contador} style= {{marginTop: 16}}>
              {libros.length} {libros.length === 1 ? "libro" : "libros"} en esta lista
            </p>
            <section className={styles.lista}>
              {libros.map((libro) => (
                <article key={libro.book_key} className={`beveled-box ${styles.libro}`}>
                  <img
                    src={`/api/portadas/${libro.book_key}`}
                    alt={`Portada de ${libro.book_name}`}
                    className={styles.portada}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = "/sin-portada.svg";
                    }}
                  />
                  <div className={styles.info}>
                    <h2>{libro.book_name}</h2>
                    <p>{libro.book_author}</p>
                    <p className={styles.fecha}>Añadido: {mostrarFecha(libro.agregado_en)}</p>
                    {libro.resena ? (
                      <blockquote className={styles.resena}>
                        {"★".repeat(libro.puntuacion ?? 0)} — {libro.resena}
                      </blockquote>
                    ) : (
                      <p className={styles.fecha}>Sin reseña todavía</p>
                    )}

                    {mensajes[libro.book_key] && (
                      <p className={styles.mensaje}>{mensajes[libro.book_key]}</p>
                    )}

                    {resenando === libro.book_key && (
                      <form className={styles.formResena} onSubmit={(e) => guardarResena(e, libro)}>
                        <textarea
                          value={textoResena}
                          onChange={(e) => setTextoResena(e.target.value)}
                          placeholder="¿Qué te pareció este libro?"
                          maxLength={2000}
                          rows={4}
                          required
                        />
                        <label>
                          Puntuación:{" "}
                          <select
                            value={puntuacion}
                            onChange={(e) => setPuntuacion(Number(e.target.value))}
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {"★".repeat(n)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button className="beveled-button">GUARDAR RESEÑA</button>
                      </form>
                    )}

                    <div className={styles.acciones}>
                      <button
                        type="button"
                        className="beveled-button"
                        onClick={() => abrirResena(libro)}
                      >
                        {resenando === libro.book_key
                          ? "CANCELAR"
                          : libro.resena
                          ? "EDITAR RESEÑA ✏️"
                          : "RESEÑAR 🤔"}
                      </button>
                      <button
                        type="button"
                        className="beveled-button"
                        onClick={() => quitar(libro.book_key)}
                      >
                        QUITAR ✖
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </main>
    </>
  );
}

