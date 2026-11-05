"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "./bar.module.css";

// array de objetos, href a medias jaja
const enlaces = [
    { texto : "INICIO", href : "/" },
    { texto : "BÚSQUEDA", href : "/busqueda" },
    { texto : "MI BIBLIOTECA", href : "/biblioteca" },
    { texto : "LOGROS", href : "/logros" }
]

// evita registrar dos veces la misma visita (React en modo dev ejecuta los efectos 2 veces)
let ultimaVisitaRegistrada = null;

export default function Bar()
{
    const pathname = usePathname();
    const [usuario, setUsuario] = useState(null);

    // quién tiene la sesión iniciada
    useEffect(() => {
        fetch("/api/auth/yo")
            .then((res) => res.json())
            .then((data) => setUsuario(data.usuario))
            .catch(() => setUsuario(null));
    }, []);

    // log de acceso: cada vez que se entra a una página. La fecha la pone el servidor.
    useEffect(() => {
        if (ultimaVisitaRegistrada === pathname) return;
        ultimaVisitaRegistrada = pathname;
        fetch("/api/accesos", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ruta: pathname }),
        }).catch(() => {});
    }, [pathname]);

    async function salir() {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.href = "/";
    }

    return (
        <header className={styles.header}>
            <div className={styles.marquesina}>
                <span className="marquesina-texto">
                   ★ HOLA {usuario ? usuario.username.toUpperCase() : "A TODOS LOS MUCHACHOS"}!!!! ★
                </span>
            </div>
        <nav className={styles.nav}>

            {enlaces.map((enlace) => (
                <Link
                    key={enlace.href}
                    href={enlace.href}
                    className={`beveled-button ${styles.navBoton}`}
                    >
                        {enlace.texto}
                    </Link>
            ))}

            <div className={styles.sesion}>
                {usuario ? (
                    <>
                        <span className={styles.usuario}>👤 {usuario.username}</span>
                        <button type="button" onClick={salir} className={`beveled-button ${styles.navBoton}`}>
                            SALIR
                        </button>
                    </>
                ) : (
                    <Link href="/login" className={`beveled-button ${styles.navBoton}`}>
                        ENTRAR 🔑
                    </Link>
                )}
            </div>
        </nav>
        </header>
    );
}
