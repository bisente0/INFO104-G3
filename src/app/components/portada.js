"use client";

// carátula desde nuestra base; si no hay, muestra la imagen "SIN PORTADA"
export default function Portada({ bookKey, titulo, className }) {
    return (
        <img
            src={`/api/portadas/${bookKey}`}
            alt={`Portada de ${titulo}`}
            className={className}
            loading="lazy"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = "/sin-portada.svg"; }}
        />
    );
}
