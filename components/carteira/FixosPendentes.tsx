'use client'

import { useState } from 'react'
import { Check, Loader2, BellRing } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, parseCurrency } from '@/lib/utils'
import { toast } from '@/hooks/use-toast'
import type { Banco, Fixo } from '@/lib/types'
import { BancoAvatar, CampoValor, Valor, paraCampo } from './base'

/** Os fixos cujo dia chegou: "caiu?" / "saiu?", com opção de outro valor ou pular o mês. */
export function FixosPendentes({
  pendentes,
  bancos,
  onConfirmar,
  onPular,
}: {
  pendentes: Fixo[]
  bancos: Banco[]
  onConfirmar: (f: Fixo, ajustes?: { valor?: number }) => Promise<{ error: string | null }>
  onPular: (f: Fixo) => Promise<{ error: string | null }>
}) {
  const [editando, setEditando] = useState<string | null>(null)
  const [valorEdit, setValorEdit] = useState('')
  const [ocupado, setOcupado] = useState<string | null>(null)

  if (pendentes.length === 0) return null

  const confirmar = async (f: Fixo, valor?: number) => {
    setOcupado(f.id)
    const r = await onConfirmar(f, valor ? { valor } : undefined)
    setOcupado(null)
    if (r.error) return toast({ title: 'Não deu para lançar', description: r.error, variant: 'destructive' })
    setEditando(null)
    toast({ title: f.tipo === 'entrada' ? 'Entrada lançada' : 'Saída lançada', description: f.descricao })
  }

  const pular = async (f: Fixo) => {
    setOcupado(f.id)
    const r = await onPular(f)
    setOcupado(null)
    if (r.error) toast({ title: 'Não deu para pular', description: r.error, variant: 'destructive' })
  }

  return (
    <section className="rounded-3xl border border-amber-200 bg-gradient-to-b from-amber-50 to-white p-4 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <span className="w-7 h-7 rounded-full bg-amber-100 flex items-center justify-center">
          <BellRing className="h-3.5 w-3.5 text-amber-600" />
        </span>
        <h2 className="text-sm font-semibold text-slate-800">
          Para confirmar <span className="text-amber-600">({pendentes.length})</span>
        </h2>
      </div>
      <div className="space-y-2">
        {pendentes.map((f) => {
          const banco = bancos.find((b) => b.id === f.banco_id)
          const entrada = f.tipo === 'entrada'
          return (
            <div key={f.id} className="rounded-2xl bg-white border border-slate-100 p-3">
              <div className="flex items-center gap-3">
                {banco && <BancoAvatar nome={banco.nome} cor={banco.cor} tamanho={34} />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800 truncate">
                    {f.descricao} <span className="font-normal text-slate-400">{entrada ? 'caiu?' : 'saiu?'}</span>
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    Dia {f.dia} · {banco?.nome ?? 'banco removido'}
                  </p>
                </div>
                <Valor
                  valor={entrada ? f.valor : -f.valor}
                  sinal
                  className={cn('text-sm font-bold shrink-0', entrada ? 'text-emerald-600' : 'text-slate-900')}
                />
              </div>

              {editando === f.id ? (
                <div className="mt-3 space-y-2">
                  <CampoValor valor={valorEdit} onChange={setValorEdit} tamanho="normal" autoFocus />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={ocupado === f.id || parseCurrency(valorEdit) <= 0}
                      onClick={() => confirmar(f, parseCurrency(valorEdit))}
                    >
                      {ocupado === f.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Lançar este valor
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditando(null)}>
                      Voltar
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <Button
                    size="sm"
                    className={cn('flex-1', entrada && 'bg-emerald-600 hover:bg-emerald-700')}
                    disabled={ocupado === f.id}
                    onClick={() => confirmar(f)}
                  >
                    {ocupado === f.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    {entrada ? 'Caiu' : 'Saiu'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={ocupado === f.id}
                    onClick={() => {
                      setValorEdit(paraCampo(f.valor))
                      setEditando(f.id)
                    }}
                  >
                    Outro valor
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-slate-500"
                    disabled={ocupado === f.id}
                    onClick={() => pular(f)}
                  >
                    {entrada ? 'Não veio' : 'Não saiu'}
                  </Button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
