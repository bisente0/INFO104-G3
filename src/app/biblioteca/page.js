"use client";

import { useEffect, useState } from "react";
import Bar from "../components/bar";
import styles from "./biblio.module.css";
import Link from "next/link";

// las fechas vienen del servidor en UTC; aquí solo se muestran en hora de Chile
function mostrarFecha(iso) {
  return new Date(iso).toLocaleString("es-CL", { timeZone: "America/Santiago" });
}

export default function Biblioteca(){
  const [biblioteca, setBiblioteca] = useState([]);
  const [estado, setEstado] = useState("cargando"); // "cargando" | "sin-sesion" | "listo" | "error"
  const [resenando, setResenando] = useState(null); // book_key del formulario abierto
  const [textoResena, setTextoResena] = useState("");
  const [puntuacion, setPuntuacion] = useState(5);
  const [mensajes, setMensajes] = useState({});     // { [book_key]: "texto" }
  const [listas, setListas] = useState([]);
  const [mostrarInputLista, setMostrarInputLista] = useState(false);
  const [nombreLista, setNombreLista] = useState("");

  useEffect(() => {
    fetch("/api/biblioteca")
      .then(async (res) => {
        if (res.status === 401) return setEstado("sin-sesion");
        if (!res.ok) throw new Error();
        setBiblioteca(await res.json());
        setEstado("listo");
      })
      .catch(() => setEstado("error"));

    // Cargar las listas desde SQLite
    fetch("/api/listas")
      .then(async (res) => {
        if (!res.ok) return;
        setListas(await res.json());
      })
      .catch(() => console.error("No se pudieron cargar las listas"));
  }, []);

  async function crearLista(e) {
    e.preventDefault();
    const limpio = nombreLista.trim();
    if (!limpio) return;

    const res = await fetch("/api/listas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: limpio }),
    });

    if (res.status === 401) return setEstado("sin-sesion");

    if (res.ok) {
      const nuevaLista = await res.json(); // { id, nombre, creada_en }
      setListas((prev) => [nuevaLista, ...prev]);
      setNombreLista("");
      setMostrarInputLista(false);
    }
  }

  async function quitar(bookKey) {
    await fetch(`/api/biblioteca?book_key=${encodeURIComponent(bookKey)}`, { method: "DELETE" });
    setBiblioteca((prev) => prev.filter((libro) => libro.book_key !== bookKey));
  }

  async function moverALista(bookKey, valor) {
  const listaId = valor ? Number(valor) : null;
  const res = await fetch("/api/biblioteca", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ book_key: bookKey, lista_id: listaId }),
  });
  if (!res.ok) return alert("No se pudo cambiar la lista");

  setBiblioteca((prev) =>
    prev.map((l) => (l.book_key === bookKey ? { ...l, lista_id: listaId } : l))
  );
}

   // abre el formulario; si ya había reseña, la carga para editarla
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
     if (res.status === 401) return setEstado("sin-sesion");
     const data = await res.json();

     if (res.ok) {
       // actualiza la tarjeta sin recargar la página
       setBiblioteca((prev) => prev.map((l) =>
         l.book_key === libro.book_key ? { ...l, resena: textoResena.trim(), puntuacion } : l
       ));
       setResenando(null);
     }
     setMensajes((prev) => ({ ...prev, [libro.book_key]: res.ok ? `✔ ${data.mensaje}` : `⚠ ${data.error}` }));
   }

    return (
    <>
      <Bar />
      <main className={styles.main}>
    <section className={`beveled-box ${styles.card} ${styles.hero}`}>
          <h1 className={styles.titulopixel}>☆ MI BIBLIOTECA ☆</h1>
    </section>

    {estado === "cargando" && <p>Cargando ↺</p>}
    {estado === "error" && <p>No se pudo cargar tu biblioteca :(</p>}
    {estado === "sin-sesion" && (
      <section className={`beveled-box ${styles.aviso}`}>
        <p>Tienes que iniciar sesión para ver tu biblioteca.</p>
        <Link href="/login?next=/biblioteca" className="beveled-button">ENTRAR 🔑</Link>
      </section>
    )}

    {estado === "listo" && (
      <>
        <section className={`${styles.botonAñadir}`}>
            <Link href="/busqueda" className={`beveled-button ${styles.botonAñadir}`}>
              AÑADIR LIBRO 📚
            </Link>
        </section>

        <section className={`${styles.botonAñadirLista}`}>
            {!mostrarInputLista ? (
              <button
                type="button"
                onClick={() => setMostrarInputLista(true)}
                className={`beveled-button ${styles.botonAñadirLista}`}>
                CREAR LISTA 📚
                </button>
              ) : (
                <form onSubmit={crearLista} className={styles.agregaLista}>
                  <input
                    type="text"
                    value={nombreLista}
                    onChange={(e) => setNombreLista(e.target.value)}
                    placeholder="Nombre de la lista..."
                    autoFocus
                  />
                <div className={styles.botonesLista}>
                  <button type="submit" className="beveled-button">
                    GUARDAR
                  </button>
                  <button type="button" className="beveled-button" onClick={() => setMostrarInputLista(false)}>
                    CANCELAR
                  </button>
                  </div>
                </form>
              )}

              {listas.length > 0 && (
                <div className={styles.contenedorListas}>
                  {listas.map((lista) => (
                    <Link
                      key={lista.id}
                      href={`/listas?id=${lista.id}&nombre=${encodeURIComponent(lista.nombre)}`}
                      className={`beveled-button ${styles.botonListaCreada}`}>
                      📁 {lista.nombre}
                    </Link>
                  ))}
                </div>
              )}
            </section>

        {biblioteca.length === 0 && <p>Todavía no tienes libros. ¡Busca uno y añádelo!</p>}
        {biblioteca.length > 0 && (
          <p className={styles.contador}>
            {biblioteca.length} {biblioteca.length === 1 ? "libro" : "libros"} en tu biblioteca
          </p>
        )}

        {biblioteca.length > 0 && (
        <section className={styles.lista}>
          {biblioteca.map((libro) => (
            <article key={libro.book_key} className={`beveled-box ${styles.libro}`}>
              {/* la carátula sale de nuestra base, no de Open Library */}
              <img
                src={`/api/portadas/${libro.book_key}`}
                alt={`Portada de ${libro.book_name}`}
                className={styles.portada}
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/sin-portada.svg"; }}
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
                      <select value={puntuacion} onChange={(e) => setPuntuacion(Number(e.target.value))}>
                        {[5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>{"★".repeat(n)}</option>
                        ))}
                      </select>
                    </label>
                    <button className="beveled-button">GUARDAR RESEÑA</button>
                  </form>
                )}

                <div className={styles.acciones}>
                  <select
                    className="beveled-button"
                    value={libro.lista_id ?? ""}
                    onChange={(e) => moverALista(libro.book_key, e.target.value)}
                  >
                    <option value="">Sin lista</option>
                    {listas.map((lista) => (
                      <option key={lista.id} value={lista.id}>📁 {lista.nombre}</option>
                    ))}
                  </select>
                  
                  <button type="button" className="beveled-button" onClick={() => abrirResena(libro)}>
                    {resenando === libro.book_key ? "CANCELAR" : libro.resena ? "EDITAR RESEÑA ✏️" : "RESEÑAR 🤔"}
                  </button>
                  <button type="button" className="beveled-button" onClick={() => quitar(libro.book_key)}>
                    QUITAR ✖
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
        )}

      </>
    )}
    </main>
    </>
  );
}
