"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./resultados.module.css";
import Link from "next/link";
import Bar from "../components/bar";

// si el servidor dice que no hay sesión, mandamos al login y luego de vuelta aquí
function irALogin(router) {
  const actual = window.location.pathname + window.location.search;
  router.push(`/login?next=${encodeURIComponent(actual)}`);
}

export default function Resultados() {
  // useSearchParams necesita un <Suspense> alrededor para que `next build` funcione
  return (
    <Suspense fallback={<><Bar /><main className={styles.main}><p>Buscando ↺</p></main></>}>
      <ContenidoResultados />
    </Suspense>
  );
}

function ContenidoResultados() {
  const router = useRouter();
  const q = (useSearchParams().get("q") ?? "").trim(); // la búsqueda vive en la URL (?q=...)

  // resultado de la última búsqueda que terminó
  const [resultado, setResultado] = useState({ q: null, libros: [], error: "" });
  const cargando = q !== "" && resultado.q !== q;
  const libros = cargando ? [] : resultado.libros;
  const error = cargando ? "" : resultado.error;

  const [mensajes, setMensajes] = useState({});     // { [book_key]: "texto" }
  const [resenando, setResenando] = useState(null); // book_key del formulario abierto
  const [textoResena, setTextoResena] = useState("");
  const [puntuacion, setPuntuacion] = useState(5);
  const inputRef = useRef(null);                    // la barra de búsqueda
  const [listas, setListas] = useState([]);
  const [eligiendoLista, setEligiendoLista] = useState(null); 
  const [listaSeleccionada, setListaSeleccionada] = useState("");

  useEffect(() => {
    fetch("/api/listas")
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        setListas(data);
        if (data.length > 0) setListaSeleccionada(String(data[0].id));
      })
      .catch(() => console.error("No se pudieron cargar las listas"));
  }, []);
  // cada vez que cambia ?q= en la URL se piden los libros (sin recargar la página)
  useEffect(() => {
    if (!q) return;
    let cancelada = false; // si se busca otra cosa antes de que llegue la respuesta, se ignora

    fetch(`/api/libros/busqueda?q=${encodeURIComponent(q)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Error al buscar libros");
        return res.json();
      })
      .then((data) => { if (!cancelada) setResultado({ q, libros: data, error: "" }); })
      .catch(() => { if (!cancelada) setResultado({ q, libros: [], error: "No se pudieron cargar los libros :(" }); });

    return () => { cancelada = true; };
  }, [q]);

  // atajo: tecla "/" para saltar a la barra de búsqueda desde cualquier parte
  useEffect(() => {
    function alPresionar(e) {
      const escribiendo = ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName);
      if (e.key === "/" && !escribiendo) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }
    window.addEventListener("keydown", alPresionar);
    return () => window.removeEventListener("keydown", alPresionar);
  }, []);

  function nuevaBusqueda(e) {
    e.preventDefault();
    const nueva = inputRef.current?.value.trim() ?? "";
    if (!nueva) return;
    setResenando(null);
    setMensajes({});
    // cambia la URL sin recargar; el efecto de arriba hace la búsqueda.
    // Así los botones atrás/adelante del navegador vuelven a búsquedas anteriores.
    router.push(`/resultados?q=${encodeURIComponent(nueva)}`);
  }

  function irABuscar() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }

  function avisar(bookKey, texto) {
    setMensajes((prev) => ({ ...prev, [bookKey]: texto }));
  }

  function datosLibro(libro) {
    return {
      book_key: libro.book_key,
      book_name: libro.book_name,
      book_author: libro.book_author,
      book_first_publish: libro.book_first_publish,
    };
  }

  function abrirSelectorLista(libro) {
    setResenando(null);
    setEligiendoLista(eligiendoLista === libro.book_key ? null : libro.book_key);
    if (listas.length > 0 && !listaSeleccionada) {
      setListaSeleccionada(String(listas[0].id));
    }
  }

  async function anadirALista(e, libro) {
    e.preventDefault();
    const res = await fetch("/api/biblioteca", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...datosLibro(libro), 
        lista_id: listaSeleccionada ? Number(listaSeleccionada) : null,
    }),
  });
    if (res.status === 401) return irALogin(router);
    const data = await res.json();
    avisar(libro.book_key, res.ok ? `✔ ${data.mensaje}` : `⚠ ${data.error}`);
  }

  function abrirResena(libro) {
    setEligiendoLista(null);
    setResenando(resenando === libro.book_key ? null : libro.book_key);
    setTextoResena("");
    setPuntuacion(5);
  }

  async function guardarResena(e, libro) {
    e.preventDefault();
    const res = await fetch("/api/resenas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...datosLibro(libro), texto: textoResena, puntuacion }),
    });
    if (res.status === 401) return irALogin(router);
    const data = await res.json();
    if (res.ok) setResenando(null);
    avisar(libro.book_key, res.ok ? `✔ ${data.mensaje}` : `⚠ ${data.error}`);
  }

  return (
    <>
      <Bar />
    <main className={styles.main}>
      <section className={`beveled-box ${styles.card}`}>
        <h1 className={styles.titulo}>☆ RESULTADOS DE BÚSQUEDA ☆</h1>
      </section>

      {/* barra fija: queda visible arriba aunque bajes por la lista */}
      <form onSubmit={nuevaBusqueda} className={`beveled-box ${styles.barraBusqueda}`}>
        <input
          ref={inputRef}
          key={q}            /* se rellena con la búsqueda actual, también al ir atrás/adelante */
          defaultValue={q}
          type="search"
          placeholder="Buscar otro libro... (atajo: tecla /)"
          aria-label="Buscar libros"
        />
        <button className="beveled-button" disabled={cargando}>
          {cargando ? "↺" : "BUSCAR 🔍"}
        </button>
      </form>

      {!cargando && q && !error && (
        <p className={styles.resumen}>
          {libros.length} {libros.length === 1 ? "resultado" : "resultados"} para “{q}”
        </p>
      )}

      {cargando && <p>Buscando ↺</p>}
      {error && <p>{error}</p>}

      {!cargando && q && !error && libros.length === 0 && (
        <p>No se encontraron libros</p>
      )}

      <section className={styles.libros}>
        {libros.map((libro) => (
          <article className={`beveled-box ${styles.libro}`}
            key={libro.book_key}>
              {libro.book_key && (
                <img
                  src={`https://covers.openlibrary.org/b/OLID/${libro.book_key}-L.jpg`}
                  alt={`Portada de ${libro.book_name}`}
                  className={styles.libroCover}
                />
              )}
            <div className={styles.libroInfo}>
              <h2>{libro.book_name}</h2>
              <p>Autor: {libro.book_author}</p>
              <p>
                Primera publicación:{" "}
                {libro.book_first_publish ?? "Desconocida"}
              </p>
              <p>
                KEY: {libro.book_key}
              </p>

              {mensajes[libro.book_key] && (
                <p className={styles.mensaje}>{mensajes[libro.book_key]}</p>
              )}

              {eligiendoLista === libro.book_key && (
                <form className={styles.formResena} onSubmit={(e) => anadirALista(e, libro)}>
                  <label>
                    ¿En qué lista lo guardas?{" "}
                    <select
                      value={listaSeleccionada}
                      onChange={(e) => setListaSeleccionada(e.target.value)}
                    >
                      {listas.length === 0 && <option value="">Sin lista (general)</option>}
                      {listas.map((lista) => (
                        <option key={lista.id} value={lista.id}>
                          📁 {lista.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div style={{ display: "flex", gap: "8px", marginTop: "8px" }}>
                    <button type="submit" className="beveled-button">
                      GUARDAR
                    </button>
                    <button
                      type="button"
                      className="beveled-button"
                      onClick={() => setEligiendoLista(null)}
                    >
                      CANCELAR
                    </button>
                  </div>
                </form>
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
                    <select value={puntuacion} onChange={(e) => setPuntuacion(Number(e.target.value))}>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{"★".repeat(n)}</option>
                      ))}
                    </select>
                  </label>
                  <button className="beveled-button">GUARDAR RESEÑA</button>
                </form>
              )}
            </div>

          <div className={styles.botones}>
            <button
              type="button"
              onClick={() => abrirSelectorLista(libro)}
              className={`beveled-button ${styles.botonAnadir}`}>
              {eligiendoLista === libro.book_key ? "CANCELAR" : "AÑADIR 📚"}
            </button>

            <button
              type="button"
              onClick={() => abrirResena(libro)}
              className={`beveled-button ${styles.botonAnadir}`}>
                RESEÑAR 🤔
            </button>
            </div>
          </article>
        ))}
      </section>

      {!cargando && libros.length > 0 && (
        <div className={styles.finLista}>
          <button type="button" className="beveled-button" onClick={irABuscar}>
            ⬆ NUEVA BÚSQUEDA
          </button>
        </div>
      )}
    </main>
    </>
  );
}
