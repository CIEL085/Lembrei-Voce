'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { useCarteira } from '@/hooks/useCarteira'
import { useContas } from '@/hooks/useContas'
import { useCompras } from '@/hooks/useCompras'
import { cn, formatMesReferencia, getMesReferencia } from '@/lib/utils'
import { formatMesCurto, mesUltimaParcela, proximosMeses, saldoDevedor, statusNoMes, totalNoMes } from '@/lib/parcelas'
import { faturasDoMes, previsaoFimDoMes, resumoDoMes, totalFixos } from '@/lib/carteira'
import { AvisoSql, ErroCarga, Carregando, Valor } from '@/components/carteira/base'
import {
  Calculator,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Hourglass,
  BarChart3,
  Repeat,
  Landmark,
} from 'lucide-react'

function Linha({
  rotulo,
  valor,
  sinal,
  classe,
  dica,
}: {
  rotulo: string
  valor: number
  sinal?: '+' | '−'
  classe?: string
  dica?: string
}) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0">
      <div>
        <span className="text-slate-600 text-sm block">{rotulo}</span>
        {dica && <span className="text-[11px] text-slate-400">{dica}</span>}
      </div>
      <span className={cn('font-semibold text-sm tabular-nums', classe)}>
        {sinal && `${sinal} `}
        <Valor valor={valor} />
      </span>
    </div>
  )
}

export default function CalculoPage() {
  const carteira = useCarteira()
  const { contas, loading: loadingContas } = useContas()
  const { compras, loading: loadingCompras } = useCompras()
  const { bancos, fixos, movimentacoes, total } = carteira

  const mes = getMesReferencia()
  const faturas = useMemo(() => faturasDoMes(contas, compras, movimentacoes), [contas, compras, movimentacoes])
  const previsao = useMemo(
    () => previsaoFimDoMes({ saldoContas: total.conta, fixos, faturas }),
    [total.conta, fixos, faturas]
  )
  const resumo = useMemo(() => resumoDoMes(movimentacoes, mes), [movimentacoes, mes])

  const entraMes = totalFixos(fixos, 'entrada')
  const saiMes = totalFixos(fixos, 'saida')
  const parcelasMes = faturas.reduce((s, f) => s + f.valor, 0)
  const comprometido = entraMes > 0 ? Math.round(((saiMes + parcelasMes) / entraMes) * 100) : 0
  const alerta = comprometido > 30

  // Próximos meses: o que entra fixo menos o que sai fixo e as parcelas já marcadas
  const meses = proximosMeses(6).map((d) => {
    const parcelas = totalNoMes(compras, d)
    return { d, parcelas, sobra: entraMes - saiMes - parcelas }
  })
  const maior = Math.max(entraMes, ...meses.map((m) => m.parcelas + saiMes), 1)

  const emAndamento = compras
    .filter((c) => statusNoMes(c) === 'ativa' && c.total_parcelas > 1)
    .map((c) => ({
      compra: c,
      banco: contas.find((ct) => ct.id === c.conta_id)?.nome_banco ?? '',
      falta: saldoDevedor(c),
      fim: mesUltimaParcela(c),
    }))
    .sort((a, b) => a.fim.getTime() - b.fim.getTime())
  const faltaPagarTotal = emAndamento.reduce((s, e) => s + e.falta, 0)

  if (carteira.loading || loadingContas || loadingCompras) return <Carregando />
  if (carteira.semTabelas) return <AvisoSql />
  if (carteira.erro) return <ErroCarga erro={carteira.erro} onTentar={() => carteira.refetch()} />

  const positivo = previsao.sobra >= 0

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Calculator className="h-5 w-5 text-violet-600" />
          <h1 className="text-xl font-bold text-slate-900">O que vai sobrar?</h1>
        </div>
        <p className="text-slate-500 text-sm">{formatMesReferencia(mes)} · do saldo de hoje até o fim do mês</p>
      </div>

      {bancos.length === 0 ? (
        <Link
          href="/dashboard/inicio"
          className="block text-center py-8 text-slate-500 bg-white rounded-3xl border border-dashed border-violet-300 hover:bg-violet-50"
        >
          <Landmark className="h-8 w-8 mx-auto mb-2 text-violet-400" />
          <p className="text-sm">Cadastre seus bancos e saldos para ver a previsão</p>
        </Link>
      ) : (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
          <Linha rotulo="Saldo em conta hoje" valor={total.conta} classe="text-slate-900" dica="Soma de todos os bancos, sem o cofre" />
          <Linha rotulo="Ainda vai entrar" valor={previsao.aEntrar} sinal="+" classe="text-emerald-600" dica="Entradas fixas que não caíram este mês" />
          <Linha rotulo="Ainda vai sair" valor={previsao.aSair} sinal="−" classe="text-rose-500" dica="Saídas fixas que não saíram este mês" />
          <Linha rotulo="Faturas a pagar" valor={previsao.faturasAbertas} sinal="−" classe="text-rose-500" dica="Parcelas deste mês que ainda não foram pagas" />
          <div className={cn('mt-3 flex items-center justify-between py-3.5 px-4 rounded-2xl', positivo ? 'bg-emerald-50' : 'bg-rose-50')}>
            <div className="flex items-center gap-2">
              {positivo ? <TrendingUp className="h-4 w-4 text-emerald-600" /> : <TrendingDown className="h-4 w-4 text-rose-500" />}
              <span className={cn('font-semibold text-sm', positivo ? 'text-emerald-700' : 'text-rose-700')}>Deve sobrar no fim do mês</span>
            </div>
            <Valor valor={previsao.sobra} className={cn('text-xl font-bold', positivo ? 'text-emerald-700' : 'text-rose-600')} />
          </div>
          <p className="text-[11px] text-slate-400 mt-3 text-center">
            O cofre (<Valor valor={total.cofre} />) fica de fora: é dinheiro guardado.
          </p>
        </div>
      )}

      {/* Este mês até agora */}
      {bancos.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3">
            <p className="text-[11px] text-slate-400">Entrou este mês</p>
            <Valor valor={resumo.entrou} className="block text-lg font-bold text-emerald-600" />
          </div>
          <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3">
            <p className="text-[11px] text-slate-400">Saiu este mês</p>
            <Valor valor={resumo.saiu} className="block text-lg font-bold text-slate-900" />
          </div>
        </div>
      )}

      {entraMes === 0 && bancos.length > 0 && (
        <Link
          href="/dashboard/bancos#fixos"
          className="flex items-center gap-3 p-4 bg-white rounded-3xl border border-dashed border-violet-300 hover:bg-violet-50"
        >
          <Repeat className="h-5 w-5 text-violet-500 shrink-0" />
          <p className="text-sm text-slate-600">
            Cadastre seu salário como entrada fixa (ex.: dia 1 e dia 20) para ver quanto do que entra já está comprometido.
          </p>
        </Link>
      )}

      {/* Comprometido */}
      {entraMes > 0 && saiMes + parcelasMes > 0 && (
        <div className={cn('flex items-start gap-3 p-4 rounded-3xl border', alerta ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200')}>
          {alerta ? <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />}
          <div>
            <p className={cn('text-sm font-semibold', alerta ? 'text-amber-700' : 'text-emerald-700')}>
              {comprometido}% do que entra por mês já tem destino
            </p>
            <p className={cn('text-xs mt-0.5', alerta ? 'text-amber-600' : 'text-emerald-600')}>
              Saídas fixas (<Valor valor={saiMes} />) e parcelas do mês (<Valor valor={parcelasMes} />) sobre{' '}
              <Valor valor={entraMes} /> de entradas fixas.
              {alerta ? ' Acima de 30% fica apertado: vale revisar.' : ' Dentro dos 30% recomendados.'}
            </p>
          </div>
        </div>
      )}

      {/* Faturas do mês */}
      {faturas.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-violet-500" />
            <h2 className="text-sm font-semibold text-slate-700">Faturas deste mês</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {faturas.map((f) => (
              <div key={f.conta.id} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">{f.conta.nome_banco}</p>
                  <p
                    className={cn(
                      'text-xs font-medium',
                      f.status === 'paga' ? 'text-emerald-600' : f.status === 'vencida' ? 'text-rose-500' : 'text-slate-400'
                    )}
                  >
                    {f.status === 'paga'
                      ? 'Paga'
                      : f.dia
                        ? `${f.status === 'vencida' ? 'Venceu' : 'Vence'} dia ${f.dia}${f.pago > 0 ? ' · parte paga' : ''}`
                        : 'Sem dia de vencimento'}
                  </p>
                </div>
                <Valor
                  valor={f.status === 'paga' ? f.valor : f.falta}
                  className={cn('font-semibold text-sm shrink-0 ml-2', f.status === 'paga' ? 'text-slate-400 line-through' : 'text-slate-900')}
                />
              </div>
            ))}
          </div>
          <p className="px-4 py-2.5 text-[11px] text-slate-400 bg-slate-50/70">
            Pague pelo Início: a fatura sai do banco que você escolher.
          </p>
        </div>
      )}

      {/* Próximos meses */}
      {(entraMes > 0 || meses.some((m) => m.parcelas > 0)) && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-violet-500" />
            <h2 className="text-sm font-semibold text-slate-700">Próximos 6 meses</h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">Saídas fixas + parcelas já marcadas, e quanto sobra das entradas fixas</p>
          <div className="space-y-3">
            {meses.map(({ d, parcelas, sobra }, i) => {
              const gasto = parcelas + saiMes
              return (
                <div key={d.toISOString()} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className={cn('font-medium', i === 0 ? 'text-violet-700' : 'text-slate-600')}>
                      {formatMesCurto(d)}
                      {i === 0 && ' (atual)'}
                    </span>
                    <span className="text-slate-500">
                      <Valor valor={gasto} />
                      {entraMes > 0 && (
                        <span className={cn('ml-2 font-semibold', sobra >= 0 ? 'text-emerald-600' : 'text-rose-500')}>
                          sobra <Valor valor={sobra} />
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={cn('h-full rounded-full', entraMes > 0 && gasto > entraMes ? 'bg-rose-400' : 'bg-violet-400')}
                      style={{ width: `${Math.min(100, (gasto / maior) * 100)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Ainda falta pagar */}
      {emAndamento.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-violet-500" />
              <h2 className="text-sm font-semibold text-slate-700">Ainda falta pagar</h2>
            </div>
            <Valor valor={faltaPagarTotal} className="text-sm font-bold text-slate-900" />
          </div>
          <div className="divide-y divide-slate-100">
            {emAndamento.map(({ compra, banco, falta, fim }) => (
              <div key={compra.id} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800 truncate">{compra.descricao}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {banco} · termina em {formatMesCurto(fim)}
                  </p>
                </div>
                <Valor valor={falta} className="text-sm font-semibold text-slate-900 shrink-0 ml-2" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
