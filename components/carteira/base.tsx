'use client'

import { useEffect, type ReactNode } from 'react'
import { X, Database } from 'lucide-react'
import { cn, formatCurrency, formatCurrencyInput } from '@/lib/utils'
import { corTexto, iniciaisBanco } from '@/lib/carteira'
import { usePrivacidade } from '@/hooks/usePrivacidade'

/** Valor em reais que respeita o olhinho de esconder valores. */
export function Valor({
  valor,
  className,
  sinal = false,
}: {
  valor: number
  className?: string
  /** Mostra + ou − na frente. */
  sinal?: boolean
}) {
  const { oculto } = usePrivacidade()
  if (oculto) return <span className={className}>R$ ••••</span>
  if (!sinal) return <span className={cn('tabular-nums', className)}>{formatCurrency(valor)}</span>
  return (
    <span className={cn('tabular-nums', className)}>
      {valor < 0 ? '− ' : '+ '}
      {formatCurrency(Math.abs(valor))}
    </span>
  )
}

/** Janela que sobe de baixo no celular e fica no centro no computador. */
export function Sheet({
  aberto,
  onFechar,
  titulo,
  subtitulo,
  children,
  rodape,
}: {
  aberto: boolean
  onFechar: () => void
  titulo: ReactNode
  subtitulo?: ReactNode
  children: ReactNode
  rodape?: ReactNode
}) {
  useEffect(() => {
    if (!aberto) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [aberto, onFechar])

  if (!aberto) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] animate-in fade-in duration-200"
        onClick={onFechar}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-3xl shadow-2xl max-h-[92dvh] flex flex-col animate-in slide-in-from-bottom-6 fade-in duration-200"
      >
        <div className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-200" />
        <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 leading-tight">{titulo}</h2>
            {subtitulo && <p className="text-sm text-slate-500 mt-0.5">{subtitulo}</p>}
          </div>
          <button
            onClick={onFechar}
            aria-label="Fechar"
            className="shrink-0 -mr-1 p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-5 flex-1">{children}</div>
        {rodape && (
          <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-slate-100">
            {rodape}
          </div>
        )}
      </div>
    </div>
  )
}

/** Campo de valor grande, digitado como no app do banco (os centavos vão entrando). */
export function CampoValor({
  valor,
  onChange,
  autoFocus,
  tamanho = 'grande',
  id,
}: {
  valor: string
  onChange: (v: string) => void
  autoFocus?: boolean
  tamanho?: 'grande' | 'normal'
  id?: string
}) {
  return (
    <div
      className={cn(
        'flex items-baseline gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 focus-within:border-violet-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-violet-100 transition-all',
        tamanho === 'grande' ? 'px-4 py-3' : 'px-3 py-2'
      )}
    >
      <span className={cn('font-semibold text-slate-400', tamanho === 'grande' ? 'text-lg' : 'text-sm')}>R$</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder="0,00"
        value={valor}
        onChange={(e) => onChange(formatCurrencyInput(e.target.value))}
        className={cn(
          'w-full bg-transparent outline-none font-bold text-slate-900 placeholder:text-slate-300 tabular-nums',
          tamanho === 'grande' ? 'text-3xl' : 'text-base'
        )}
      />
    </div>
  )
}

/** Valor em reais já formatado para o CampoValor. */
export function paraCampo(v: number): string {
  if (!v) return ''
  return formatCurrencyInput(String(Math.round(Math.abs(v) * 100)))
}

export function BancoAvatar({
  nome,
  cor,
  tamanho = 36,
  className,
}: {
  nome: string
  cor: string
  tamanho?: number
  className?: string
}) {
  return (
    <span
      className={cn('inline-flex items-center justify-center rounded-full font-bold shrink-0 shadow-sm', className)}
      style={{
        backgroundColor: cor,
        color: corTexto(cor),
        width: tamanho,
        height: tamanho,
        fontSize: Math.round(tamanho * 0.36),
      }}
    >
      {iniciaisBanco(nome)}
    </span>
  )
}

export function AvisoSql() {
  return (
    <div className="max-w-lg mx-auto mt-8 bg-white rounded-3xl border border-amber-200 p-6 text-center shadow-sm">
      <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center mx-auto mb-3">
        <Database className="h-6 w-6 text-amber-600" />
      </div>
      <h2 className="font-bold text-slate-900">Falta criar as tabelas dos bancos</h2>
      <p className="text-sm text-slate-500 mt-2">
        Rode o arquivo <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">lib/bancos-e-cofre.sql</code> no
        SQL Editor do Supabase e recarregue esta página.
      </p>
    </div>
  )
}

/** Não deu para carregar (sem internet, por exemplo). Nunca mostra o primeiro acesso nesse caso. */
export function ErroCarga({ erro, onTentar }: { erro: string; onTentar: () => void }) {
  return (
    <div className="max-w-lg mx-auto mt-8 bg-white rounded-3xl border border-rose-200 p-6 text-center shadow-sm">
      <h2 className="font-bold text-slate-900">Não deu para carregar seus bancos</h2>
      <p className="text-sm text-slate-500 mt-2">{erro}</p>
      <button
        onClick={onTentar}
        className="mt-4 px-4 py-2 rounded-xl bg-violet-600 text-white text-sm font-medium hover:bg-violet-700"
      >
        Tentar de novo
      </button>
    </div>
  )
}

export function Carregando() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="h-6 w-6 rounded-full border-2 border-violet-200 border-t-violet-600 animate-spin" />
    </div>
  )
}
