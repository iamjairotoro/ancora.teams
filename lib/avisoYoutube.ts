import { extraerIdYoutube } from '@/lib/youtube'

// Punto 55: AL GUARDAR, el enlace de YouTube se comprueba (¿es de YouTube?, ¿existe?, ¿se puede incrustar?) por el servidor (oEmbed).
// Solo AVISA: quien administra decide si guarda igual. No guarda nada nuevo ni bloquea si YouTube no responde.
export async function avisoDelEnlaceYoutube(enlace: string): Promise<string | null> {
  if (!extraerIdYoutube(enlace)) return 'Este enlace no parece ser de YouTube. En el portal solo se muestran videos de YouTube: este no se va a ver.'
  try {
    const res = await fetch('/api/admin/youtube-oembed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: enlace }) })
    const r = res.ok ? await res.json() : null
    if (r?.estado === 'no_existe') return 'YouTube dice que este video no existe o es privado.'
    if (r?.estado === 'no_incrustable') return 'El dueño del video no permite incrustarlo: en el portal se verá la miniatura y «Abrir en YouTube», pero no se reproducirá dentro de la app.'
  } catch { /* sin conexión con la comprobación: no se bloquea nada */ }
  return null
}
