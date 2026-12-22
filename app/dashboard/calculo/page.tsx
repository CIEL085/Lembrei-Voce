'use client'

import Link from 'next/link'
import { useSalario } from '@/hooks/useSalario'
import { useContas } from '@/hooks/useContas'
import { useCompras } from '@/hooks/useCompras'
import {
  diasParaVencer,
  formatCurrency,
  formatMesReferencia,
  getCategoriaBadgeColor,
  getMesReferencia,
  proximoVencimento,
} from '@/lib/utils'
import {
  formatMesCurto,
  mesUltimaParcela,
  proximosMeses,
  saldoDevedor,
  statusNoMes,
  totalNoMes,
} from '@/lib/parcelas'
import { textoDiasParaVencer } from '@/components/ContaCard'
import {
  Calculator,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  DollarSign,
  CalendarDays,
  PlusCircle,
  Hourglass,
  BarChart3,
} from 'lucide-react'

export default function CalculoPage() {
  const { salarioVigente, salarioHerdado, loading: loadingSalario } = useSalario()
  const { contas, loading: loadingContas } = useContas()
  const { compras, loading: loadingCompras, getTotalByContaId, totalGeral } = useCompras()

  const loading = loadingSalario || loadingContas || loadingCompras

  const salario = salarioVigente?.valor ?? 0
  const totalContas = totalGeral
  const saldo = salario - totalContas
  const percentualComprometido = salario > 0 ? Math.round((totalContas / salario) * 100) : 0
  const alerta = percentualComprometido > 30

  // Próximos vencimentos: bancos com fatura neste mês, do mais próximo ao mais distante
  const vencimentos = contas
    .filter((c) => c.dia_vencimento != null && getTotalByContaId(c.id) > 0)
    .map((c) => ({
      conta: c,
      dias: diasParaVencer(c.dia_vencimento!),
      data: proximoVencimento(c.dia_vencimento!),
      valor: getTotalByContaId(c.id),
    }))
    .sort((a, b) => a.dias - b.dias)

  // Previsão: quanto das parcelas cai em cada um dos próximos meses
  const previsao = proximosMeses(6).map((mes) => {
    const total = totalNoMes(compras, mes)
    return { mes, total, sobra: salario - total }
  })
  const maiorPrevisao = Math.max(salario, ...previsao.map((p) => p.total), 1)

  // O que ainda falta pagar, das compras parceladas em andamento
  const emAndamento = compras
    .filter((c) => statusNoMes(c) === 'ativa' && c.total_parcelas > 1)
    .map((c) => ({
      compra: c,
      banco: contas.find((ct) => ct.id === c.conta_id)?.nome_banco ?? '',
      falta: saldoDevedor(c),
      fim: mesUltimaParcela(c),
    }))
    .sort((a, b) => a.fim.getTime() - b.fim.getTime())
  const faltaPagarTotal = emAndamento.reduce((sum, e) => sum + e.falta, 0)

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-violet-400" />
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Calculator className="h-5 w-5 text-violet-600" />
          <h1 className="text-xl font-bold text-slate-900">O que vai sobrar?</h1>
        </div>
        <p className="text-slate-500 text-sm">
          {formatMesReferencia(getMesReferencia())} · seu salário menos as parcelas do mês
        </p>
      </div>

      {/* Card principal */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between py-2 border-b border-slate-100">
          <div>
            <span className="text-slate-500 text-sm block">Salário do mês</span>
            {salarioHerdado && salarioVigente && (
              <Link href="/dashboard/salario" className="text-xs text-violet-500 hover:underline">
                usando o de {formatMesReferencia(salarioVigente.mes_referencia)}
              </Link>
            )}
          </div>
          <span className="font-bold text-slate-900">{formatCurrency(salario)}</span>
        </div>
        <div className="flex items-center justify-between py-2 border-b border-slate-100">
          <span className="text-slate-500 text-sm">Parcelas deste mês</span>
          <span className="font-bold text-rose-500">- {formatCurrency(totalContas)}</span>
        </div>
        <div className={`flex items-center justify-between py-3 px-4 rounded-xl ${saldo >= 0 ? 'bg-emerald-50' : 'bg-rose-50'}`}>
          <div className="flex items-center gap-2">
            {saldo >= 0
              ? <TrendingUp className="h-4 w-4 text-emerald-600" />
              : <TrendingDown className="h-4 w-4 text-rose-500" />
            }
            <span className={`font-semibold text-sm ${saldo >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
              Vai sobrar
            </span>
          </div>
          <span className={`text-xl font-bold ${saldo >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            {formatCurrency(saldo)}
          </span>
        </div>
      </div>

      {salario === 0 && (
        <Link
          href="/dashboard/salario"
          className="block text-center py-6 text-slate-500 bg-white rounded-2xl border border-dashed border-violet-300 hover:bg-violet-50 transition-colors"
        >
          <DollarSign className="h-8 w-8 mx-auto mb-2 text-violet-400" />
          <p className="text-sm">Cadastre seu salário para ver quanto vai sobrar</p>
        </Link>
      )}

      {contas.length === 0 && (
        <Link
          href="/dashboard/adicionar"
          className="block text-center py-6 text-slate-500 bg-white rounded-2xl border border-dashed border-violet-300 hover:bg-violet-50 transition-colors"
        >
          <PlusCircle className="h-8 w-8 mx-auto mb-2 text-violet-400" />
          <p className="text-sm">Adicione seu primeiro cartão ou conta</p>
        </Link>
      )}

      {/* Alerta */}
      {salario > 0 && totalContas > 0 && (
        <div className={`flex items-start gap-3 p-4 rounded-2xl border ${alerta ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'}`}>
          {alerta
            ? <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
            : <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" />
          }
          <div>
            <p className={`text-sm font-semibold ${alerta ? 'text-amber-700' : 'text-emerald-700'}`}>
              {percentualComprometido}% do salário comprometido
            </p>
            <p className={`text-xs mt-0.5 ${alerta ? 'text-amber-600' : 'text-emerald-600'}`}>
              {alerta
                ? 'Atenção! Mais de 30% do seu salário está comprometido com parcelas. Considere revisar seus gastos.'
                : 'Ótimo! Você está dentro do limite recomendado de 30% para compromissos fixos.'
              }
            </p>
          </div>
        </div>
      )}

      {/* Próximos vencimentos */}
      {vencimentos.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-violet-500" />
            <h2 className="text-sm font-semibold text-slate-700">Próximos vencimentos</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {vencimentos.map(({ conta, dias, data, valor }) => {
              const cor = dias <= 2 ? 'text-rose-500' : dias <= 7 ? 'text-amber-500' : 'text-slate-400'
              return (
                <div key={conta.id} className="flex items-center justify-between px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{conta.nome_banco}</p>
                    <p className={`text-xs font-medium ${cor}`}>
                      {String(data.getDate()).padStart(2, '0')}/{String(data.getMonth() + 1).padStart(2, '0')} · {textoDiasParaVencer(dias)}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900 text-sm shrink-0 ml-2">{formatCurrency(valor)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Previsão dos próximos meses */}
      {previsao.some((p) => p.total > 0) && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
          <div className="flex items-center gap-2 mb-1">
            <BarChart3 className="h-4 w-4 text-violet-500" />
            <h2 className="text-sm font-semibold text-slate-700">Próximos 6 meses</h2>
          </div>
          <p className="text-xs text-slate-400 mb-4">Parcelas que já estão marcadas para cada mês</p>
          <div className="space-y-3">
            {previsao.map(({ mes, total, sobra }, i) => (
              <div key={mes.toISOString()} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-medium ${i === 0 ? 'text-violet-700' : 'text-slate-600'}`}>
                    {formatMesCurto(mes)}{i === 0 && ' (atual)'}
                  </span>
                  <span className="text-slate-500">
                    {formatCurrency(total)}
                    {salario > 0 && (
                      <span className={`ml-2 font-semibold ${sobra >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                        sobra {formatCurrency(sobra)}
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${salario > 0 && total > salario ? 'bg-rose-400' : 'bg-violet-400'}`}
                    style={{ width: `${Math.min(100, (total / maiorPrevisao) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ainda falta pagar */}
      {emAndamento.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-violet-500" />
              <h2 className="text-sm font-semibold text-slate-700">Ainda falta pagar</h2>
            </div>
            <span className="text-sm font-bold text-slate-900">{formatCurrency(faltaPagarTotal)}</span>
          </div>
          <div className="divide-y divide-slate-100">
            {emAndamento.map(({ compra, banco, falta, fim }) => (
              <div key={compra.id} className="flex items-center justify-between px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-slate-800 truncate">{compra.descricao}</p>
                  <p className="text-xs text-slate-400 truncate">{banco} · termina em {formatMesCurto(fim)}</p>
                </div>
                <span className="text-sm font-semibold text-slate-900 shrink-0 ml-2">{formatCurrency(falta)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detalhamento por banco */}
      {contas.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-700">Fatura deste mês por banco</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {contas.map((conta) => {
              const totalConta = getTotalByContaId(conta.id)
              const ativas = compras.filter((c) => c.conta_id === conta.id && statusNoMes(c) === 'ativa')
              return (
                <div key={conta.id} className="flex items-center justify-between px-4 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full shrink-0 ${getCategoriaBadgeColor(conta.categoria)}`}>
                      {conta.categoria}
                    </span>
                    <span className="text-sm text-slate-700 truncate">{conta.nome_banco}</span>
                    <span className="text-xs text-slate-400 shrink-0">
                      {ativas.length} parcela{ativas.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <span className="font-semibold text-slate-900 text-sm shrink-0 ml-2">{formatCurrency(totalConta)}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
