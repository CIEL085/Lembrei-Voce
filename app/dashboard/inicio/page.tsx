'use client'

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, PiggyBank, Plus, ChevronRight, CreditCard, CalendarClock, ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useCarteira } from '@/hooks/useCarteira'
import { useContas } from '@/hooks/useContas'
import { useCompras } from '@/hooks/useCompras'
import { useProfile } from '@/hooks/useProfile'
import { usePrivacidade } from '@/hooks/usePrivacidade'
import { cn, formatMesReferencia, getMesReferencia } from '@/lib/utils'
import { corTexto, faturasDoMes, fixosDoMes, previsaoFimDoMes, resumoDoMes } from '@/lib/carteira'
import { AvisoSql, ErroCarga, BancoAvatar, Carregando, Valor } from '@/components/carteira/base'
import { ACOES, MovimentoModal, type PresetMovimento } from '@/components/carteira/MovimentoModal'
import { ExtratoLista } from '@/components/carteira/ExtratoLista'
import { FixosPendentes } from '@/components/carteira/FixosPendentes'
import { BancoEditor } from '@/components/carteira/BancoEditor'
import { Onboarding } from '@/components/carteira/Onboarding'

export default function InicioPage() {
  const carteira = useCarteira()
  const { contas } = useContas()
  const { compras } = useCompras()
  const { profile } = useProfile()
  const { oculto, alternar } = usePrivacidade()

  const [movAberto, setMovAberto] = useState(false)
  const [preset, setPreset] = useState<PresetMovimento | undefined>()
  const [novoBanco, setNovoBanco] = useState(false)

  const abrirMov = useCallback((p?: PresetMovimento) => {
    setPreset(p)
    setMovAberto(true)
  }, [])
  const fecharMov = useCallback(() => setMovAberto(false), [])
  const fecharNovoBanco = useCallback(() => setNovoBanco(false), [])

  const { bancos, movimentacoes, fixos, saldos, total } = carteira
  const mes = getMesReferencia()
  const resumo = useMemo(() => resumoDoMes(movimentacoes, mes), [movimentacoes, mes])
  const { pendentes, proximos } = useMemo(() => fixosDoMes(fixos), [fixos])
  const faturas = useMemo(() => faturasDoMes(contas, compras, movimentacoes), [contas, compras, movimentacoes])
  const faturasAPagar = faturas.filter((f) => f.status !== 'paga')
  const previsao = useMemo(
    () => previsaoFimDoMes({ saldoContas: total.conta, fixos, faturas }),
    [total.conta, fixos, faturas]
  )

  if (carteira.loading) return <Carregando />
  if (carteira.semTabelas) return <AvisoSql />
  if (carteira.erro) return <ErroCarga erro={carteira.erro} onTentar={() => carteira.refetch()} />
  if (bancos.length === 0)
    return <Onboarding nome={profile?.nome?.split(' ')[0]} onConcluir={carteira.configurarInicio} />

  const primeiroNome = profile?.nome?.split(' ')[0]

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Saldo total */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-900 via-slate-900 to-violet-950 text-white p-6 shadow-xl shadow-violet-950/10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -left-10 bottom-0 h-40 w-40 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <p className="text-sm text-white/60">{primeiroNome ? `Olá, ${primeiroNome}` : 'Sua conta'}</p>
            <button
              onClick={alternar}
              className="p-2 -mr-2 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
              aria-label={oculto ? 'Mostrar valores' : 'Esconder valores'}
            >
              {oculto ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          <p className="text-xs uppercase tracking-widest text-white/50 mt-3">Saldo em conta</p>
          <Valor valor={total.conta} className="block text-4xl font-bold tracking-tight mt-1" />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 px-3.5 py-3">
              <p className="flex items-center gap-1.5 text-[11px] text-white/50">
                <PiggyBank className="h-3.5 w-3.5" /> Guardado no cofre
              </p>
              <Valor valor={total.cofre} className="block text-lg font-semibold mt-0.5" />
            </div>
            <div className="rounded-2xl bg-white/5 ring-1 ring-white/10 px-3.5 py-3">
              <p className="text-[11px] text-white/50">Patrimônio total</p>
              <Valor valor={total.conta + total.cofre} className="block text-lg font-semibold mt-0.5" />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-4 text-xs text-white/60">
            <span className="flex items-center gap-1">
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" /> Entrou <Valor valor={resumo.entrou} className="text-white/90 font-medium" />
            </span>
            <span className="flex items-center gap-1">
              <ArrowUpRight className="h-3.5 w-3.5 text-rose-300" /> Saiu <Valor valor={resumo.saiu} className="text-white/90 font-medium" />
            </span>
            <span className="ml-auto hidden sm:inline">{formatMesReferencia(mes)}</span>
          </div>
        </div>
      </section>

      {/* Ações rápidas */}
      <section className="grid grid-cols-5 gap-2">
        {ACOES.map(({ id, rotulo, icone: Icone }) => (
          <button
            key={id}
            onClick={() => abrirMov({ acao: id })}
            className="group flex flex-col items-center gap-1.5"
          >
            <span
              className={cn(
                'w-14 h-14 rounded-2xl flex items-center justify-center bg-white border border-slate-200 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:shadow-md group-active:scale-95',
                id === 'entrada' && 'text-emerald-600',
                id === 'saida' && 'text-slate-700',
                id === 'guardar' && 'text-violet-600',
                id === 'resgatar' && 'text-amber-600',
                id === 'transferir' && 'text-sky-600'
              )}
            >
              <Icone className="h-5 w-5" />
            </span>
            <span className="text-xs font-medium text-slate-600">{rotulo}</span>
          </button>
        ))}
      </section>

      <FixosPendentes
        pendentes={pendentes}
        bancos={bancos}
        onConfirmar={carteira.confirmarFixo}
        onPular={carteira.pularFixo}
      />

      {/* Faturas a pagar */}
      {faturasAPagar.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-violet-500" />
            <h2 className="text-sm font-semibold text-slate-800">Faturas deste mês</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {faturasAPagar.map((f) => (
              <div key={f.conta.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-800 truncate">{f.conta.nome_banco}</p>
                  <p className={cn('text-xs', f.status === 'vencida' ? 'text-rose-500 font-medium' : 'text-slate-400')}>
                    {f.dia ? (f.status === 'vencida' ? `Venceu dia ${f.dia}` : `Vence dia ${f.dia}`) : 'Sem dia de vencimento'}
                    {f.pago > 0 && ' · parte paga'}
                  </p>
                </div>
                <Valor valor={f.falta} className="text-sm font-semibold text-slate-900" />
                <button
                  onClick={() =>
                    abrirMov({
                      acao: 'saida',
                      valor: f.falta,
                      descricao: `Fatura ${f.conta.nome_banco}`,
                      conta_id: f.conta.id,
                      mes_ref: mes,
                      titulo: `Pagar fatura ${f.conta.nome_banco}`,
                    })
                  }
                  className="text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 px-3 py-1.5 rounded-full"
                >
                  Pagar
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bancos */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-sm font-semibold text-slate-800">Suas contas</h2>
          <Link href="/dashboard/bancos" className="text-xs font-medium text-violet-600 hover:underline">
            Gerenciar
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {bancos.map((b) => {
            const s = saldos[b.id] ?? { conta: 0, cofre: 0 }
            const texto = corTexto(b.cor)
            return (
              <Link
                key={b.id}
                href={`/dashboard/extrato?banco=${b.id}`}
                className="relative overflow-hidden rounded-3xl p-4 min-h-[128px] flex flex-col justify-between shadow-sm transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
                style={{
                  background: `linear-gradient(135deg, ${b.cor} 0%, ${b.cor}dd 60%, ${b.cor}b3 100%)`,
                  color: texto,
                }}
              >
                <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-white/10" />
                <div className="relative flex items-center justify-between">
                  <span className="text-sm font-semibold truncate">{b.nome}</span>
                  <ChevronRight className="h-4 w-4 opacity-60 shrink-0" />
                </div>
                <div className="relative">
                  <Valor valor={s.conta} className="block text-xl font-bold" />
                  <span className="flex items-center gap-1 text-[11px] opacity-75 mt-0.5">
                    <PiggyBank className="h-3 w-3" />
                    Cofre <Valor valor={s.cofre} />
                  </span>
                </div>
              </Link>
            )
          })}
          <button
            onClick={() => setNovoBanco(true)}
            className="rounded-3xl border-2 border-dashed border-slate-200 min-h-[128px] flex flex-col items-center justify-center gap-1.5 text-slate-400 hover:border-violet-300 hover:text-violet-600 hover:bg-violet-50/50 transition-colors"
          >
            <Plus className="h-5 w-5" />
            <span className="text-xs font-medium">Adicionar banco</span>
          </button>
        </div>
      </section>

      {/* Previsão */}
      <Link
        href="/dashboard/calculo"
        className="flex items-center gap-3 bg-white rounded-3xl border border-slate-200 shadow-sm px-4 py-4 hover:border-violet-200 transition-colors"
      >
        <span className="w-10 h-10 rounded-2xl bg-violet-50 flex items-center justify-center shrink-0">
          <CalendarClock className="h-5 w-5 text-violet-600" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-800">Fim do mês deve sobrar</span>
          <span className="block text-xs text-slate-400 truncate">
            Com o que ainda vai entrar, sair e as faturas abertas
          </span>
        </span>
        <Valor
          valor={previsao.sobra}
          className={cn('text-base font-bold shrink-0', previsao.sobra >= 0 ? 'text-emerald-600' : 'text-rose-600')}
        />
        <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
      </Link>

      {/* Próximos fixos */}
      {proximos.length > 0 && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 pt-4 pb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-800">Ainda este mês</h2>
            <Link href="/dashboard/bancos#fixos" className="text-xs font-medium text-violet-600 hover:underline">
              Fixos
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {proximos.slice(0, 5).map((f) => {
              const banco = bancos.find((b) => b.id === f.banco_id)
              const entrada = f.tipo === 'entrada'
              return (
                <div key={f.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-10 text-center shrink-0">
                    <span className="block text-[10px] uppercase text-slate-400 leading-none">dia</span>
                    <span className="block text-lg font-bold text-slate-800 leading-tight">{f.dia}</span>
                  </span>
                  {banco && <BancoAvatar nome={banco.nome} cor={banco.cor} tamanho={28} />}
                  <span className="min-w-0 flex-1 text-sm text-slate-700 truncate">{f.descricao}</span>
                  <Valor
                    valor={entrada ? f.valor : -f.valor}
                    sinal
                    className={cn('text-sm font-semibold shrink-0', entrada ? 'text-emerald-600' : 'text-slate-900')}
                  />
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Últimas movimentações */}
      <section>
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-sm font-semibold text-slate-800">Últimas movimentações</h2>
          <Link href="/dashboard/extrato" className="text-xs font-medium text-violet-600 hover:underline">
            Ver extrato
          </Link>
        </div>
        <ExtratoLista
          movimentacoes={movimentacoes.slice(0, 8)}
          bancos={bancos}
          contas={contas}
          onExcluir={carteira.excluirMovimento}
          vazio="Quando entrar ou sair dinheiro, lance aqui com os botões acima."
        />
      </section>

      <MovimentoModal
        aberto={movAberto}
        onFechar={fecharMov}
        bancos={bancos}
        saldos={saldos}
        preset={preset}
        lancar={carteira.lancar}
        transferir={carteira.transferir}
      />
      <BancoEditor
        aberto={novoBanco}
        onFechar={fecharNovoBanco}
        bancosExistentes={bancos}
        criar={carteira.criarBanco}
        atualizar={carteira.atualizarBanco}
        ajustarSaldo={carteira.ajustarSaldo}
        excluir={carteira.excluirBanco}
      />
    </div>
  )
}
