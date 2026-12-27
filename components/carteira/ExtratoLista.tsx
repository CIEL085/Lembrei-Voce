'use client'

import { useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  ArrowLeftRight,
  SlidersHorizontal,
  Repeat,
  CreditCard,
  Trash2,
  Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { ROTULO_TIPO, agruparPorDia, dataDeISO, efeito, rotuloDia } from '@/lib/carteira'
import { toast } from '@/hooks/use-toast'
import type { Banco, Conta, Movimentacao, TipoMovimento } from '@/lib/types'
import { Valor } from './base'

const ICONE: Record<TipoMovimento, { icone: typeof ArrowDownLeft; classe: string }> = {
  entrada: { icone: ArrowDownLeft, classe: 'bg-emerald-50 text-emerald-600' },
  saida: { icone: ArrowUpRight, classe: 'bg-slate-100 text-slate-600' },
  guardar: { icone: PiggyBank, classe: 'bg-violet-50 text-violet-600' },
  resgatar: { icone: PiggyBank, classe: 'bg-amber-50 text-amber-600' },
  ajuste: { icone: SlidersHorizontal, classe: 'bg-sky-50 text-sky-600' },
  ajuste_cofre: { icone: SlidersHorizontal, classe: 'bg-sky-50 text-sky-600' },
  transf_saida: { icone: ArrowLeftRight, classe: 'bg-slate-100 text-slate-600' },
  transf_entrada: { icone: ArrowLeftRight, classe: 'bg-emerald-50 text-emerald-600' },
}

function valorExibido(m: Movimentacao): { valor: number; classe: string; nota?: string } {
  if (m.tipo === 'guardar') return { valor: -m.valor, classe: 'text-violet-700', nota: 'para o cofre' }
  if (m.tipo === 'resgatar') return { valor: m.valor, classe: 'text-amber-700', nota: 'do cofre' }
  if (m.tipo === 'ajuste_cofre') return { valor: m.valor, classe: 'text-sky-700', nota: 'no cofre' }
  const e = efeito(m).conta
  return { valor: e, classe: e >= 0 ? 'text-emerald-600' : 'text-slate-900' }
}

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

function dataPorExtenso(iso: string): string {
  const d = dataDeISO(iso)
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`
}

export function ExtratoLista({
  movimentacoes,
  bancos,
  contas = [],
  onExcluir,
  vazio = 'Nenhuma movimentação ainda.',
  mostrarBanco = true,
}: {
  movimentacoes: Movimentacao[]
  bancos: Banco[]
  contas?: Conta[]
  onExcluir?: (m: Movimentacao) => Promise<{ error: string | null }>
  vazio?: string
  mostrarBanco?: boolean
}) {
  const [aberto, setAberto] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)

  if (movimentacoes.length === 0) {
    return <p className="text-sm text-slate-400 text-center py-8">{vazio}</p>
  }

  const excluir = async (m: Movimentacao) => {
    if (!onExcluir) return
    const aviso = m.grupo
      ? 'Apagar esta transferência? As duas pontas saem do extrato e os saldos voltam.'
      : 'Apagar este lançamento? O saldo volta a ser como era antes dele.'
    if (!window.confirm(aviso)) return
    setExcluindo(m.id)
    const r = await onExcluir(m)
    setExcluindo(null)
    if (r.error) toast({ title: 'Não deu para apagar', description: r.error, variant: 'destructive' })
    else {
      setAberto(null)
      toast({ title: 'Lançamento apagado' })
    }
  }

  return (
    <div className="space-y-4">
      {agruparPorDia(movimentacoes).map(({ dia, itens }) => (
        <div key={dia}>
          <p className="text-xs font-semibold text-slate-400 px-1 mb-1.5">{rotuloDia(dia)}</p>
          <div className="bg-white rounded-2xl border border-slate-100 divide-y divide-slate-100 overflow-hidden">
            {itens.map((m) => {
              const banco = bancos.find((b) => b.id === m.banco_id)
              const conta = m.conta_id ? contas.find((c) => c.id === m.conta_id) : null
              const { icone: Icone, classe } = ICONE[m.tipo]
              const exib = valorExibido(m)
              const expandido = aberto === m.id
              const titulo = m.descricao || ROTULO_TIPO[m.tipo]
              return (
                <div key={m.id}>
                  <button
                    type="button"
                    onClick={() => setAberto(expandido ? null : m.id)}
                    className="w-full flex items-center gap-3 px-3.5 py-3 text-left hover:bg-slate-50/70 transition-colors"
                  >
                    <span className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', classe)}>
                      <Icone className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-slate-800 truncate">{titulo}</span>
                        {m.fixo_id && <Repeat className="h-3 w-3 text-slate-400 shrink-0" aria-label="Fixo" />}
                        {m.conta_id && <CreditCard className="h-3 w-3 text-slate-400 shrink-0" aria-label="Fatura" />}
                      </span>
                      <span className="block text-xs text-slate-400 truncate">
                        {mostrarBanco && banco ? `${banco.nome} · ` : ''}
                        {m.tipo === 'transf_saida' || m.tipo === 'transf_entrada' ? 'Transferência' : ROTULO_TIPO[m.tipo]}
                      </span>
                    </span>
                    <span className="text-right shrink-0">
                      <Valor valor={exib.valor} sinal className={cn('text-sm font-semibold', exib.classe)} />
                      {exib.nota && <span className="block text-[11px] text-slate-400">{exib.nota}</span>}
                    </span>
                  </button>

                  {expandido && (
                    <div className="px-3.5 pb-3.5 pt-1 bg-slate-50/70 animate-in fade-in slide-in-from-top-1 duration-150">
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs rounded-xl bg-white border border-slate-100 p-3">
                        <div>
                          <dt className="text-slate-400">Tipo</dt>
                          <dd className="text-slate-700 font-medium">{ROTULO_TIPO[m.tipo]}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Data</dt>
                          <dd className="text-slate-700 font-medium">{dataPorExtenso(m.data)}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Banco</dt>
                          <dd className="text-slate-700 font-medium">{banco?.nome ?? '—'}</dd>
                        </div>
                        <div>
                          <dt className="text-slate-400">Origem</dt>
                          <dd className="text-slate-700 font-medium">
                            {m.fixo_id ? 'Fixo do mês' : conta ? `Fatura ${conta.nome_banco}` : m.grupo ? 'Transferência' : 'Lançado por você'}
                          </dd>
                        </div>
                      </dl>
                      {onExcluir && (
                        <button
                          type="button"
                          onClick={() => excluir(m)}
                          disabled={excluindo === m.id}
                          className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 px-1 py-1"
                        >
                          {excluindo === m.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          Apagar lançamento
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
