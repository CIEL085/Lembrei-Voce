import type { MetadataRoute } from 'next'

// Permite instalar o site como aplicativo (Chrome/Edge no PC, Android e iPhone).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Lembrei Você — Controle Financeiro',
    short_name: 'Lembrei Você',
    description: 'Controle de contas, parcelas e salário',
    id: '/',
    start_url: '/dashboard/calculo',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#7c3aed',
    lang: 'pt-BR',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Adicionar conta', url: '/dashboard/adicionar' },
      { name: 'Minhas contas', url: '/dashboard/contas' },
    ],
  }
}
