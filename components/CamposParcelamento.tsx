'use client'

import { CalendarCheck } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { dataLocal, diaFechamento, fechamentoInformado, formatMesCurto, mesDaFatura, mesInicioAtual } from '@/lib/parcelas'
import { hojeISO } from '@/lib/carteira'

export type Parcelamento = {
  /** 'data': compra nova, pela data. 'parcela': compra antiga, pela parcela da fatura deste mês. */
  modo: 'data' | 'parcela'
  data: string
  total: string
  parcela: string
}

export const parcelamentoVazio = (): Parcelamento => ({ modo: 'data', data: hojeISO(), total: '1', parcela: '' })

type CartaoDias = { dia_vencimento: number | null; dia_fechamento?: number | null }

/** Converte o que foi digitado no que vai para o banco (ou devolve o erro). */
export function resolverParcelamento(
  cartao: CartaoDias,
  p: Parcelamento
):
  | { error: string }
  | { error: null; parcela_atual: number; total_parcelas: number; mes_inicio: string; data_compra: string | null } {
  const total = parseInt(p.total)
  if (!total || total < 1) return { error: 'Em quantas vezes? (1 se foi à vista)' }
  if (p.modo === 'data') {
    if (!p.data) return { error: 'Informe a data da compra.' }
    return {
      error: null,
      parcela_atual: 1,
      total_parcelas: total,
      mes_inicio: mesInicioAtual(mesDaFatura(cartao, dataLocal(p.data))),
      data_compra: p.data,
    }
  }
  const parcela = parseInt(p.parcela)
  if (!parcela || parcela < 1) return { error: 'Informe a parcela que está na fatura deste mês.' }
  if (parcela > total) return { error: 'A parcela não pode ser maior que o total.' }
  return { error: null, parcela_atual: parcela, total_parcelas: total, mes_inicio: mesInicioAtual(), data_compra: null }
}

/** Frase explicando em qual fatura a compra cai. */
function previa(cartao: CartaoDias, p: Parcelamento): string | null {
  const total = parseInt(p.total) || 1
  if (p.modo === 'parcela') {
    const parcela = parseInt(p.parcela)
    if (!parcela) return null
    const hoje = new Date()
    const fim = new Date(hoje.getFullYear(), hoje.getMonth() + (total - parcela), 1)
    return parcela >= total ? 'Última parcela é a deste mês' : `Termina na fatura de ${formatMesCurto(fim)}`
  }
  if (!p.data) return null
  const inicio = mesDaFatura(cartao, dataLocal(p.data))
  const fim = new Date(inicio.getFullYear(), inicio.getMonth() + total - 1, 1)
  const venc = cartao.dia_vencimento ? ` (vence dia ${cartao.dia_vencimento})` : ''
  if (total === 1) return `Cai na fatura de ${formatMesCurto(inicio)}${venc}`
  return `1ª parcela na fatura de ${formatMesCurto(inicio)}${venc}, última em ${formatMesCurto(fim)}`
}

export function CamposParcelamento({
  cartao,
  valor,
  onChange,
  compacto = false,
}: {
  cartao: CartaoDias
  valor: Parcelamento
  onChange: (p: Parcelamento) => void
  compacto?: boolean
}) {
  const altura = compacto ? 'h-8 text-sm' : 'h-9 text-sm'
  const set = (patch: Partial<Parcelamento>) => onChange({ ...valor, ...patch })
  const texto = previa(cartao, valor)
  const fecha = diaFechamento(cartao)

  return (
    <div className="space-y-2">
      {valor.modo === 'data' ? (
        <div className="grid grid-cols-[1fr_96px] gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Data da compra</Label>
            <Input type="date" value={valor.data} max={hojeISO()} onChange={(e) => set({ data: e.target.value })} className={altura} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs whitespace-nowrap">Parcelas</Label>
            <Input
              inputMode="numeric"
              value={valor.total}
              onChange={(e) => set({ total: e.target.value.replace(/\D/g, '').slice(0, 3) })}
              placeholder="1"
              className={altura}
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-xs">Parcela na fatura deste mês</Label>
            <Input
              inputMode="numeric"
              value={valor.parcela}
              onChange={(e) => set({ parcela: e.target.value.replace(/\D/g, '').slice(0, 3) })}
              placeholder="Ex.: 4"
              className={altura}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">De quantas</Label>
            <Input
              inputMode="numeric"
              value={valor.total}
              onChange={(e) => set({ total: e.target.value.replace(/\D/g, '').slice(0, 3) })}
              placeholder="Ex.: 10"
              className={altura}
            />
          </div>
        </div>
      )}

      {texto && (
        <p className="flex items-start gap-1.5 text-xs text-violet-700 bg-violet-50 rounded-lg px-2.5 py-1.5">
          <CalendarCheck className="h-3.5 w-3.5 mt-px shrink-0" />
          <span>
            {texto}
            {valor.modo === 'data' && fecha && (
              <span className="text-violet-500">
                {' '}
                · fatura fecha dia {fecha}
                {!fechamentoInformado(cartao) && ' (estimado)'}
              </span>
            )}
          </span>
        </p>
      )}

      <button
        type="button"
        onClick={() => set(valor.modo === 'data' ? { modo: 'parcela', parcela: '', total: '' } : { modo: 'data', total: '1', parcela: '' })}
        className={cn('text-xs font-medium text-violet-600 hover:underline')}
      >
        {valor.modo === 'data' ? 'Compra antiga? Informar a parcela atual' : 'Informar pela data da compra'}
      </button>
    </div>
  )
}
