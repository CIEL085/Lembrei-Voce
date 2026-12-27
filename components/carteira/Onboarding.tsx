'use client'

import { useState } from 'react'
import { ArrowLeft, Check, Loader2, Plus, Trash2, Landmark, Wallet, CalendarClock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, formatCurrency, parseCurrency } from '@/lib/utils'
import { BANCOS_PRESET, corDoBanco } from '@/lib/carteira'
import type { BancoInicial, NovoFixo } from '@/hooks/useCarteira'
import { BancoAvatar, CampoValor } from './base'

type BancoEscolhido = { nome: string; cor: string; saldo: string; cofre: string }
type EntradaFixa = { descricao: string; valor: string; dia: string; bancoIndex: number }

interface Props {
  nome?: string
  onConcluir: (
    bancos: BancoInicial[],
    fixos: (Omit<NovoFixo, 'banco_id'> & { bancoIndex: number })[]
  ) => Promise<{ error: string | null }>
}

const PASSOS = [
  { icone: Landmark, titulo: 'Seus bancos' },
  { icone: Wallet, titulo: 'Saldos' },
  { icone: CalendarClock, titulo: 'Salário' },
]

/** Primeiro acesso: quais bancos, quanto tem em cada um e o que entra todo mês. */
export function Onboarding({ nome, onConcluir }: Props) {
  const [passo, setPasso] = useState(0)
  const [escolhidos, setEscolhidos] = useState<BancoEscolhido[]>([])
  const [outro, setOutro] = useState('')
  const [entradas, setEntradas] = useState<EntradaFixa[]>([{ descricao: 'Salário', valor: '', dia: '', bancoIndex: 0 }])
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const alternar = (b: { nome: string; cor: string }) => {
    setEscolhidos((atual) =>
      atual.some((x) => x.nome === b.nome)
        ? atual.filter((x) => x.nome !== b.nome)
        : [...atual, { ...b, saldo: '', cofre: '' }]
    )
  }

  const adicionarOutro = () => {
    const n = outro.trim()
    if (!n || escolhidos.some((x) => x.nome.toLowerCase() === n.toLowerCase())) return
    setEscolhidos((a) => [...a, { nome: n, cor: corDoBanco(n), saldo: '', cofre: '' }])
    setOutro('')
  }

  const mudarBanco = (i: number, campo: 'saldo' | 'cofre', v: string) =>
    setEscolhidos((a) => a.map((x, j) => (j === i ? { ...x, [campo]: v } : x)))

  const mudarEntrada = (i: number, dados: Partial<EntradaFixa>) =>
    setEntradas((a) => a.map((x, j) => (j === i ? { ...x, ...dados } : x)))

  const totalInformado = escolhidos.reduce((s, b) => s + parseCurrency(b.saldo), 0)
  const extras = escolhidos.filter((b) => !BANCOS_PRESET.some((p) => p.nome === b.nome))

  const concluir = async (comEntradas: boolean) => {
    setErro(null)
    const fixos = comEntradas
      ? entradas
          .filter((e) => parseCurrency(e.valor) > 0)
          .map((e) => ({
            tipo: 'entrada' as const,
            descricao: e.descricao.trim() || 'Salário',
            valor: parseCurrency(e.valor),
            dia: Math.min(31, Math.max(1, parseInt(e.dia) || 1)),
            bancoIndex: Math.min(e.bancoIndex, escolhidos.length - 1),
          }))
      : []
    if (comEntradas && entradas.some((e) => parseCurrency(e.valor) > 0 && !(parseInt(e.dia) >= 1 && parseInt(e.dia) <= 31)))
      return setErro('Coloque o dia (1 a 31) em que cada entrada cai.')

    setSalvando(true)
    const r = await onConcluir(
      escolhidos.map((b) => ({ nome: b.nome, cor: b.cor, saldo: parseCurrency(b.saldo), cofre: parseCurrency(b.cofre) })),
      fixos
    )
    setSalvando(false)
    if (r.error) setErro(r.error)
  }

  return (
    <div className="max-w-lg mx-auto">
      {/* Cabeçalho */}
      <div className="mb-6">
        <p className="text-sm text-violet-600 font-semibold">Bem-vindo{nome ? `, ${nome}` : ''} 👋</p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Vamos montar sua conta</h1>
        <p className="text-sm text-slate-500 mt-1">
          Tudo que você fizer aqui, repita nos seus bancos. Assim o saldo daqui fica sempre igual ao de lá.
        </p>
        <div className="flex items-center gap-2 mt-5">
          {PASSOS.map((p, i) => (
            <div key={p.titulo} className="flex-1">
              <div className={cn('h-1.5 rounded-full transition-colors', i <= passo ? 'bg-violet-600' : 'bg-slate-200')} />
              <p className={cn('text-[11px] mt-1.5 font-medium', i === passo ? 'text-violet-700' : 'text-slate-400')}>
                {i + 1}. {p.titulo}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5">
        {passo === 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-bold text-slate-900">Em quais bancos você tem conta?</h2>
              <p className="text-sm text-slate-500">Toque em todos que você usa.</p>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {[...BANCOS_PRESET, ...extras].map((b) => {
                const ativo = escolhidos.some((x) => x.nome === b.nome)
                return (
                  <button
                    key={b.nome}
                    type="button"
                    onClick={() => alternar(b)}
                    className={cn(
                      'relative flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition-all',
                      ativo ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-100' : 'border-slate-200 hover:border-slate-300'
                    )}
                  >
                    {ativo && (
                      <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-violet-600 flex items-center justify-center">
                        <Check className="h-2.5 w-2.5 text-white" />
                      </span>
                    )}
                    <BancoAvatar nome={b.nome} cor={b.cor} tamanho={36} />
                    <span className="text-[11px] font-medium text-slate-700 leading-tight">{b.nome}</span>
                  </button>
                )
              })}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="Outro banco"
                value={outro}
                onChange={(e) => setOutro(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && adicionarOutro()}
                maxLength={40}
              />
              <Button variant="outline" onClick={adicionarOutro} disabled={!outro.trim()}>
                <Plus className="h-4 w-4" />
                Adicionar
              </Button>
            </div>
            <Button className="w-full h-12 rounded-2xl text-base" disabled={escolhidos.length === 0} onClick={() => setPasso(1)}>
              Continuar{escolhidos.length > 0 && ` com ${escolhidos.length} banco${escolhidos.length > 1 ? 's' : ''}`}
            </Button>
          </div>
        )}

        {passo === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-bold text-slate-900">Quanto tem em cada um hoje?</h2>
              <p className="text-sm text-slate-500">Abra o app de cada banco e copie o saldo. Se tiver caixinha ou porquinho, coloque em &quot;Guardado&quot;.</p>
            </div>
            <div className="space-y-3">
              {escolhidos.map((b, i) => (
                <div key={b.nome} className="rounded-2xl border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <BancoAvatar nome={b.nome} cor={b.cor} tamanho={28} />
                    <span className="text-sm font-semibold text-slate-800">{b.nome}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[11px] font-medium text-slate-400 mb-1">Saldo em conta</p>
                      <CampoValor valor={b.saldo} onChange={(v) => mudarBanco(i, 'saldo', v)} tamanho="normal" />
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-400 mb-1">Guardado (cofre)</p>
                      <CampoValor valor={b.cofre} onChange={(v) => mudarBanco(i, 'cofre', v)} tamanho="normal" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="text-sm text-slate-500 text-center">
              Total em conta: <span className="font-bold text-slate-900">{formatCurrency(totalInformado)}</span>
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="h-12 rounded-2xl" onClick={() => setPasso(0)}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Button className="flex-1 h-12 rounded-2xl text-base" onClick={() => setPasso(2)}>
                Continuar
              </Button>
            </div>
          </div>
        )}

        {passo === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-bold text-slate-900">O que entra todo mês?</h2>
              <p className="text-sm text-slate-500">
                Ex.: R$ 1.000 no dia 1 e R$ 1.000 no dia 20. No dia, o site pergunta se caiu e você confirma.
              </p>
            </div>
            <div className="space-y-3">
              {entradas.map((e, i) => (
                <div key={i} className="rounded-2xl border border-slate-200 p-3 space-y-2">
                  <div className="flex gap-2">
                    <Input value={e.descricao} onChange={(ev) => mudarEntrada(i, { descricao: ev.target.value })} placeholder="Salário" maxLength={60} />
                    {entradas.length > 1 && (
                      <Button variant="ghost" size="icon" className="shrink-0 text-slate-400" onClick={() => setEntradas((a) => a.filter((_, j) => j !== i))} aria-label="Remover">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-[1fr_72px] gap-2">
                    <CampoValor valor={e.valor} onChange={(v) => mudarEntrada(i, { valor: v })} tamanho="normal" />
                    <Input
                      inputMode="numeric"
                      placeholder="Dia"
                      value={e.dia}
                      onChange={(ev) => mudarEntrada(i, { dia: ev.target.value.replace(/\D/g, '').slice(0, 2) })}
                      className="h-[42px] text-center font-semibold"
                      aria-label="Dia do mês"
                    />
                  </div>
                  {escolhidos.length > 1 && (
                    <div className="flex flex-wrap gap-1.5">
                      {escolhidos.map((b, j) => (
                        <button
                          key={b.nome}
                          type="button"
                          onClick={() => mudarEntrada(i, { bancoIndex: j })}
                          className={cn(
                            'flex items-center gap-1.5 text-xs pl-1 pr-2.5 py-1 rounded-full border transition-all',
                            e.bancoIndex === j ? 'border-violet-500 bg-violet-50 text-violet-800' : 'border-slate-200 text-slate-500'
                          )}
                        >
                          <BancoAvatar nome={b.nome} cor={b.cor} tamanho={18} />
                          {b.nome}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEntradas((a) => [...a, { descricao: a[0]?.descricao || 'Salário', valor: '', dia: '', bancoIndex: a[0]?.bancoIndex ?? 0 }])}
              className="w-full flex items-center justify-center gap-1.5 text-sm font-medium text-violet-600 py-2.5 rounded-2xl border border-dashed border-violet-300 hover:bg-violet-50"
            >
              <Plus className="h-4 w-4" />
              Outra entrada (ex.: dia 20)
            </button>

            {erro && <p className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{erro}</p>}

            <div className="flex gap-2">
              <Button variant="outline" className="h-12 rounded-2xl" onClick={() => setPasso(1)} disabled={salvando}>
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <Button className="flex-1 h-12 rounded-2xl text-base" onClick={() => concluir(true)} disabled={salvando}>
                {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
                Pronto, abrir minha conta
              </Button>
            </div>
            <button type="button" onClick={() => concluir(false)} disabled={salvando} className="w-full text-sm text-slate-400 hover:text-slate-600">
              Pular, coloco depois
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
