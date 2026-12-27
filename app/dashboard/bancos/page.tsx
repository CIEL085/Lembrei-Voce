'use client'

import { useCallback, useState } from 'react'
import { Landmark, Plus, Repeat, ChevronRight, PiggyBank, CheckCircle2, Clock, PauseCircle } from 'lucide-react'
import { useCarteira } from '@/hooks/useCarteira'
import { cn, getMesReferencia } from '@/lib/utils'
import { diaNoMes, fixoResolvidoNoMes, totalFixos } from '@/lib/carteira'
import { AvisoSql, ErroCarga, BancoAvatar, Carregando, Valor } from '@/components/carteira/base'
import { BancoEditor } from '@/components/carteira/BancoEditor'
import { FixoModal } from '@/components/carteira/FixoModal'
import { Onboarding } from '@/components/carteira/Onboarding'
import type { Banco, Fixo } from '@/lib/types'

function StatusFixo({ fixo }: { fixo: Fixo }) {
  const mes = getMesReferencia()
  if (!fixo.ativo)
    return (
      <span className="flex items-center gap-1 text-[11px] text-slate-400">
        <PauseCircle className="h-3 w-3" /> Pausado
      </span>
    )
  if (fixoResolvidoNoMes(fixo, mes))
    return (
      <span className="flex items-center gap-1 text-[11px] text-emerald-600">
        <CheckCircle2 className="h-3 w-3" /> Resolvido este mês
      </span>
    )
  const chegou = diaNoMes(fixo.dia, mes) <= new Date().getDate()
  return (
    <span className={cn('flex items-center gap-1 text-[11px]', chegou ? 'text-amber-600' : 'text-slate-400')}>
      <Clock className="h-3 w-3" /> {chegou ? 'Esperando confirmar' : `Dia ${fixo.dia}`}
    </span>
  )
}

export default function BancosPage() {
  const carteira = useCarteira()
  const { bancos, fixos, saldos, total } = carteira

  const [bancoAberto, setBancoAberto] = useState<Banco | null>(null)
  const [novoBanco, setNovoBanco] = useState(false)
  const [fixoAberto, setFixoAberto] = useState<Fixo | null>(null)
  const [novoFixo, setNovoFixo] = useState<'entrada' | 'saida' | null>(null)

  const fecharBanco = useCallback(() => {
    setBancoAberto(null)
    setNovoBanco(false)
  }, [])
  const fecharFixo = useCallback(() => {
    setFixoAberto(null)
    setNovoFixo(null)
  }, [])

  if (carteira.loading) return <Carregando />
  if (carteira.semTabelas) return <AvisoSql />
  if (carteira.erro) return <ErroCarga erro={carteira.erro} onTentar={() => carteira.refetch()} />
  if (bancos.length === 0) return <Onboarding onConcluir={carteira.configurarInicio} />

  const entradas = fixos.filter((f) => f.tipo === 'entrada')
  const saidas = fixos.filter((f) => f.tipo === 'saida')
  const entraMes = totalFixos(fixos, 'entrada')
  const saiMes = totalFixos(fixos, 'saida')

  const listaFixos = (lista: Fixo[], tipo: 'entrada' | 'saida') => (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-800">
          {tipo === 'entrada' ? 'Entra todo mês' : 'Sai todo mês'}
        </h3>
        <button
          onClick={() => setNovoFixo(tipo)}
          className="flex items-center gap-1 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-full"
        >
          <Plus className="h-3.5 w-3.5" /> {tipo === 'entrada' ? 'Entrada' : 'Saída'}
        </button>
      </div>
      {lista.length === 0 ? (
        <p className="px-4 pb-4 pt-1 text-sm text-slate-400">
          {tipo === 'entrada'
            ? 'Ex.: salário de R$ 1.000 no dia 1 e outro no dia 20.'
            : 'Ex.: débito automático da Apple, aluguel, internet.'}
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {lista.map((f) => {
            const banco = bancos.find((b) => b.id === f.banco_id)
            return (
              <button
                key={f.id}
                onClick={() => setFixoAberto(f)}
                className={cn('w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50', !f.ativo && 'opacity-60')}
              >
                <span className="w-10 text-center shrink-0">
                  <span className="block text-[10px] uppercase text-slate-400 leading-none">dia</span>
                  <span className="block text-lg font-bold text-slate-800 leading-tight">{f.dia}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-800 truncate">{f.descricao}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 truncate">{banco?.nome}</span>
                    <StatusFixo fixo={f} />
                  </span>
                </span>
                <Valor
                  valor={tipo === 'entrada' ? f.valor : -f.valor}
                  sinal
                  className={cn('text-sm font-semibold shrink-0', tipo === 'entrada' ? 'text-emerald-600' : 'text-slate-900')}
                />
                <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Bancos */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Landmark className="h-5 w-5 text-violet-600" />
            <h1 className="text-xl font-bold text-slate-900">Bancos</h1>
          </div>
          <button
            onClick={() => setNovoBanco(true)}
            className="flex items-center gap-1 text-sm font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 px-3.5 py-2 rounded-full"
          >
            <Plus className="h-4 w-4" /> Banco
          </button>
        </div>
        <p className="text-sm text-slate-500">
          Toque em um banco para mudar o nome, a cor ou deixar o saldo igual ao do app.
        </p>
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
          {bancos.map((b) => {
            const s = saldos[b.id] ?? { conta: 0, cofre: 0 }
            return (
              <button key={b.id} onClick={() => setBancoAberto(b)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left hover:bg-slate-50">
                <BancoAvatar nome={b.nome} cor={b.cor} tamanho={40} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-800 truncate">{b.nome}</span>
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    <PiggyBank className="h-3 w-3" /> Cofre <Valor valor={s.cofre} />
                  </span>
                </span>
                <Valor valor={s.conta} className={cn('text-sm font-bold shrink-0', s.conta < 0 ? 'text-rose-600' : 'text-slate-900')} />
                <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
              </button>
            )
          })}
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50/70">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</span>
            <span className="text-right">
              <Valor valor={total.conta} className="block text-sm font-bold text-slate-900" />
              <span className="text-[11px] text-slate-400">
                + <Valor valor={total.cofre} /> no cofre
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* Fixos */}
      <section id="fixos" className="space-y-3 scroll-mt-20">
        <div className="flex items-center gap-2">
          <Repeat className="h-5 w-5 text-violet-600" />
          <h2 className="text-xl font-bold text-slate-900">Fixos do mês</h2>
        </div>
        <p className="text-sm text-slate-500">
          Salário, débito automático e tudo que se repete. No dia, aparece no Início para você confirmar se caiu.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-100 px-4 py-3">
            <p className="text-[11px] text-emerald-700">Entra por mês</p>
            <Valor valor={entraMes} className="block text-lg font-bold text-emerald-700" />
          </div>
          <div className="rounded-2xl bg-slate-100 border border-slate-200 px-4 py-3">
            <p className="text-[11px] text-slate-500">Sai por mês</p>
            <Valor valor={saiMes} className="block text-lg font-bold text-slate-800" />
          </div>
        </div>
        {listaFixos(entradas, 'entrada')}
        {listaFixos(saidas, 'saida')}
      </section>

      <BancoEditor
        aberto={novoBanco || !!bancoAberto}
        onFechar={fecharBanco}
        banco={bancoAberto}
        saldo={bancoAberto ? saldos[bancoAberto.id] : undefined}
        bancosExistentes={bancos}
        criar={carteira.criarBanco}
        atualizar={carteira.atualizarBanco}
        ajustarSaldo={carteira.ajustarSaldo}
        excluir={carteira.excluirBanco}
      />
      <FixoModal
        aberto={!!novoFixo || !!fixoAberto}
        onFechar={fecharFixo}
        bancos={bancos}
        fixo={fixoAberto}
        tipoInicial={novoFixo ?? 'entrada'}
        criar={carteira.criarFixo}
        atualizar={carteira.atualizarFixo}
        excluir={carteira.excluirFixo}
      />
    </div>
  )
}
