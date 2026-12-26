// La pantalla de entrada avisa que ya tiene algo que mostrar: la apertura del teléfono (lib/apertura/guion.ts) deja de esperar.
import { useEffect } from 'react'
export function useAperturaLista(lista: boolean): void {
  useEffect(() => { if (lista) (window as { __ancLista?: boolean }).__ancLista = true }, [lista])
}
