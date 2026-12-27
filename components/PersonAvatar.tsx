'use client'
/* Avatar de una persona: su foto (avatar_url) y, si no hay o no carga, las
   iniciales. Decorativo (el nombre va al lado), por eso sin texto alternativo.
   Lo demás (p. ej. data-team, para el color de su equipo) va al contenedor. */
import { useEffect, useState, type HTMLAttributes } from 'react'

export default function PersonAvatar({ url, initials, className, ...resto }: { url?: string | null; initials: string; className?: string } & HTMLAttributes<HTMLSpanElement>) {
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [url])
  return (
    <span {...resto} className={className} aria-hidden>
      {url && !failed
        ? <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : initials}
    </span>
  )
}
