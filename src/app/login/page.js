"use client";

import { useState } from "react";
import Bar from "../components/bar";
import styles from "./login.module.css";

export default function Login() {
  const [modo, setModo] = useState("login"); // "login" | "registro"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError("");
    setEnviando(true);

    try {
      const res = await fetch(`/api/auth/${modo}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Algo salió mal :(");
        return;
      }

      // vuelve a la página desde donde lo mandaron a iniciar sesión
      const siguiente = new URLSearchParams(window.location.search).get("next");
      window.location.href = siguiente?.startsWith("/") ? siguiente : "/";
    } catch {
      setError("No se pudo conectar con el servidor");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Bar />
      <main className={styles.main}>
        <section className={`beveled-box ${styles.card}`}>
          <h1 className={styles.titulo}>
            {modo === "login" ? "☆ INICIAR SESIÓN ☆" : "☆ CREAR CUENTA ☆"}
          </h1>

          <form onSubmit={enviar} className={styles.formulario}>
            <label>
              USUARIO
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </label>

            <label>
              CONTRASEÑA
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={modo === "login" ? "current-password" : "new-password"}
                required
              />
            </label>

            {error && <p className={styles.error}>⚠ {error}</p>}

            <button className="beveled-button" disabled={enviando}>
              {enviando ? "..." : modo === "login" ? "ENTRAR" : "REGISTRARME"}
            </button>
          </form>

          <button
            type="button"
            className={styles.cambiar}
            onClick={() => { setModo(modo === "login" ? "registro" : "login"); setError(""); }}
          >
            {modo === "login" ? "¿No tienes cuenta? Regístrate aquí" : "¿Ya tienes cuenta? Inicia sesión"}
          </button>
        </section>
      </main>
    </>
  );
}
