'use client'

import { useCallback, useSyncExternalStore } from 'react'

const CHAVE = 'lv:ocultar-valores'
const EVENTO = 'lv:privacidade'

function ler(): boolean {
  try {
    return localStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

function assinar(cb: () => void) {
  window.addEventListener(EVENTO, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(EVENTO, cb)
    window.removeEventListener('storage', cb)
  }
}

/** Olhinho dos bancos: esconde os valores na tela e lembra a escolha. */
export function usePrivacidade() {
  const oculto = useSyncExternalStore(assinar, ler, () => false)

  const alternar = useCallback(() => {
    try {
      localStorage.setItem(CHAVE, ler() ? '0' : '1')
    } catch {}
    window.dispatchEvent(new Event(EVENTO))
  }, [])

  return { oculto, alternar }
}
