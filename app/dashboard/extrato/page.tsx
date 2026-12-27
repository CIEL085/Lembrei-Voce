'use client'

import { Suspense, useCallback, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, Pencil, Plus, ReceiptText, PiggyBank } from 'lucide-react'
import { useCarteira } from '@/hooks/useCarteira'
import { useContas } from '@/hooks/useContas'
import { cn, formatMesReferencia, getMesReferencia } from '@/lib/utils'
import { corTexto, resumoDoMes } from '@/lib/carteira'
import { AvisoSql, ErroCarga, BancoAvatar, Carregando, Valor } from '@/components/carteira/base'
import { ExtratoLista } from '@/components/carteira/ExtratoLista'
import { ACOES, MovimentoModal, type PresetMovimento } from '@/components/carteira/MovimentoModal'
import { BancoEditor } from '@/components/carteira/BancoEditor'

function mesDeslocado(mes: string, delta: number): string {
  const [y, m] = mes.split('-').map(Number)
  return getMesReferencia(new Date(y, m - 1 + delta, 1))
}

function Extrato() {
  const router = useRouter()
  const params = useSearchParams()
  const bancoId = params.get('banco') ?? ''
  const carteira = useCarteira()
  const { contas } = useContas()
  const [mes, setMes] = useState(getMesReferencia())
  const [movAberto, setMovAberto] = useState(false)
  const [preset, setPreset] = useState<PresetMovimento | undefined>()
  const [editando, setEditando] = useState(false)

  const fecharMov = useCallback(() => setMovAberto(false), [])
  const fecharEditor = useCallback(() => setEditando(false), [])

  const { bancos, movimentacoes, saldos, total } = carteira
  const banco = bancos.find((b) => b.id === bancoId) ?? null

  const doFiltro = useMemo(
    () => movimentacoes.filter((m) => !banco || m.banco_id === banco.id),
    [movimentacoes, banco]
  )
  const doMes = useMemo(() => doFiltro.filter((m) => m.data.startsWith(mes)), [doFiltro, mes])
  const resumo = useMemo(() => resumoDoMes(doFiltro, mes), [doFiltro, mes])
  const mesAtual = getMesReferencia()

  if (carteira.loading) return <Carregando />
  if (carteira.semTabelas) return <AvisoSql />
  if (carteira.erro) return <ErroCarga erro={carteira.erro} onTentar={() => carteira.refetch()} />

  const escolher = (id: string) => router.replace(id ? `/dashboard/extrato?banco=${id}` : '/dashboard/extrato', { scroll: false })
  const saldo = banco ? saldos[banco.id] ?? { conta: 0, cofre: 0 } : total

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center gap-2">
        <ReceiptText className="h-5 w-5 text-violet-600" />
        <h1 className="text-xl font-bold text-slate-900">Extrato</h1>
      </div>

      {/* Filtro por banco */}
      <div className="flex gap-2 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 pb-1">
        <button
          onClick={() => escolher('')}
          className={cn(
            'px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap border transition-colors',
            !banco ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
          )}
        >
          Todos
        </button>
        {bancos.map((b) => (
          <button
            key={b.id}
            onClick={() => escolher(b.id)}
            className={cn(
              'flex items-center gap-2 pl-1.5 pr-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap border transition-colors',
              banco?.id === b.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'
            )}
          >
            <BancoAvatar nome={b.nome} cor={b.cor} tamanho={24} />
            {b.nome}
          </button>
        ))}
      </div>

      {/* Saldo do banco escolhido (ou de todos) */}
      <section
        className="rounded-[28px] p-5 shadow-sm"
        style={
          banco
            ? { background: `linear-gradient(135deg, ${banco.cor} 0%, ${banco.cor}cc 100%)`, color: corTexto(banco.cor) }
            : { background: 'linear-gradient(135deg, #0f172a 0%, #2e1065 100%)', color: '#fff' }
        }
      >
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs uppercase tracking-widest opacity-60">{banco ? banco.nome : 'Todos os bancos'}</p>
            <Valor valor={saldo.conta} className="block text-3xl font-bold mt-1" />
            <p className="flex items-center gap-1 text-xs opacity-75 mt-1">
              <PiggyBank className="h-3.5 w-3.5" /> No cofre <Valor valor={saldo.cofre} className="font-semibold" />
            </p>
          </div>
          {banco && (
            <button
              onClick={() => setEditando(true)}
              className="flex items-center gap-1.5 text-xs font-semibold rounded-full px-3 py-1.5 bg-white/15 hover:bg-white/25 transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" /> Ajustar
            </button>
          )}
        </div>
        <div className="mt-4 grid grid-cols-5 gap-1.5">
          {ACOES.filter((a) => a.id !== 'transferir' || bancos.length > 1).map(({ id, rotulo, icone: Icone }) => (
            <button
              key={id}
              onClick={() => {
                setPreset({ acao: id, bancoId: banco?.id })
                setMovAberto(true)
              }}
              className="flex flex-col items-center gap-1 rounded-2xl py-2 bg-white/10 hover:bg-white/20 transition-colors"
            >
              <Icone className="h-4 w-4" />
              <span className="text-[11px] font-medium">{rotulo}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Mês */}
      <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-2 py-1.5">
        <button onClick={() => setMes(mesDeslocado(mes, -1))} className="p-2 rounded-xl hover:bg-slate-100" aria-label="Mês anterior">
          <ChevronLeft className="h-4 w-4 text-slate-500" />
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold text-slate-800">{formatMesReferencia(mes)}</p>
          <p className="text-[11px] text-slate-400">
            <span className="text-emerald-600">+ <Valor valor={resumo.entrou} /></span>
            {'  ·  '}
            <span>− <Valor valor={resumo.saiu} /></span>
          </p>
        </div>
        <button
          onClick={() => setMes(mesDeslocado(mes, 1))}
          disabled={mes >= mesAtual}
          className="p-2 rounded-xl hover:bg-slate-100 disabled:opacity-30"
          aria-label="Próximo mês"
        >
          <ChevronRight className="h-4 w-4 text-slate-500" />
        </button>
      </div>

      <ExtratoLista
        movimentacoes={doMes}
        bancos={bancos}
        contas={contas}
        mostrarBanco={!banco}
        onExcluir={carteira.excluirMovimento}
        vazio={`Nada lançado em ${formatMesReferencia(mes).toLowerCase()}.`}
      />

      <button
        onClick={() => {
          setPreset({ acao: 'saida', bancoId: banco?.id })
          setMovAberto(true)
        }}
        className="lg:hidden fixed right-4 bottom-24 z-40 w-14 h-14 rounded-full bg-violet-600 text-white shadow-lg shadow-violet-600/30 flex items-center justify-center active:scale-95"
        aria-label="Lançar movimentação"
      >
        <Plus className="h-6 w-6" />
      </button>

      <MovimentoModal
        aberto={movAberto}
        onFechar={fecharMov}
        bancos={bancos}
        saldos={saldos}
        preset={preset}
        lancar={carteira.lancar}
        transferir={carteira.transferir}
      />
      {banco && (
        <BancoEditor
          aberto={editando}
          onFechar={fecharEditor}
          banco={banco}
          saldo={saldos[banco.id]}
          bancosExistentes={bancos}
          criar={carteira.criarBanco}
          atualizar={carteira.atualizarBanco}
          ajustarSaldo={carteira.ajustarSaldo}
          excluir={async (id) => {
            const r = await carteira.excluirBanco(id)
            if (!r.error) escolher('')
            return r
          }}
        />
      )}
    </div>
  )
}

export default function ExtratoPage() {
  return (
    <Suspense fallback={<Carregando />}>
      <Extrato />
    </Suspense>
  )
}
