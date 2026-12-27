'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatCurrencyInput, parseCurrency } from '@/lib/utils'
import { CamposParcelamento, parcelamentoVazio, resolverParcelamento, type Parcelamento } from '@/components/CamposParcelamento'
import type { CategoriaType } from '@/lib/types'
import type { CompraInput } from '@/hooks/useCompras'
import { Loader2, Plus, Trash2 } from 'lucide-react'

interface CompraRow {
  _key: number
  descricao: string
  valor: number
  valorDisplay: string
  parcelamento: Parcelamento
}

interface ContaFormProps {
  onSubmit: (
    banco: { nome_banco: string; categoria: CategoriaType; dia_vencimento: number | null; dia_fechamento: number | null },
    compras: CompraInput[]
  ) => Promise<{ error: string | null }>
}

const CATEGORIAS: CategoriaType[] = ['Cartão', 'Financiamento', 'Empréstimo', 'Assinatura', 'Outro']

let _keyCounter = 0
const newCompraRow = (): CompraRow => ({
  _key: ++_keyCounter,
  descricao: '',
  valor: 0,
  valorDisplay: '',
  parcelamento: parcelamentoVazio(),
})

export function ContaForm({ onSubmit }: ContaFormProps) {
  const [nomeBanco, setNomeBanco] = useState('')
  const [categoria, setCategoria] = useState<CategoriaType>('Cartão')
  const [diaVencimento, setDiaVencimento] = useState('')
  const [diaFechamento, setDiaFechamento] = useState('')
  const [compras, setCompras] = useState<CompraRow[]>([newCompraRow()])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateCompra = (key: number, patch: Partial<CompraRow>) => {
    setCompras((prev) => prev.map((c) => (c._key === key ? { ...c, ...patch } : c)))
  }

  const handleValorChange = (key: number, raw: string) => {
    const display = formatCurrencyInput(raw)
    const valor = parseCurrency(display)
    updateCompra(key, { valorDisplay: display, valor })
  }

  const addCompra = () => setCompras((prev) => [...prev, newCompraRow()])

  const removeCompra = (key: number) => {
    setCompras((prev) => prev.filter((c) => c._key !== key))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!nomeBanco.trim()) return setError('Informe o nome do banco.')
    if (diaVencimento) {
      const d = parseInt(diaVencimento)
      if (!d || d < 1 || d > 31) return setError('O dia de vencimento deve ser entre 1 e 31.')
    }
    if (diaFechamento) {
      const d = parseInt(diaFechamento)
      if (!d || d < 1 || d > 31) return setError('O dia em que a fatura fecha deve ser entre 1 e 31.')
    }
    if (compras.length === 0) return setError('Adicione ao menos uma compra.')

    const dia = diaVencimento ? parseInt(diaVencimento) : null
    const fecha = diaFechamento ? parseInt(diaFechamento) : null
    const cartao = { dia_vencimento: dia, dia_fechamento: fecha }
    const linhas: CompraInput[] = []
    for (const c of compras) {
      if (!c.descricao.trim()) return setError('Informe a descrição de cada compra.')
      if (c.valor <= 0) return setError('Informe um valor válido em cada compra.')
      const r = resolverParcelamento(cartao, c.parcelamento)
      if (r.error !== null) return setError(`${c.descricao.trim()}: ${r.error}`)
      const { error: _, ...parcelas } = r
      linhas.push({ descricao: c.descricao.trim(), valor: c.valor, ...parcelas })
    }

    setLoading(true)
    const result = await onSubmit(
      { nome_banco: nomeBanco.trim(), categoria, dia_vencimento: dia, dia_fechamento: fecha },
      linhas
    )
    setLoading(false)

    if (result.error) {
      setError(result.error)
    } else {
      setNomeBanco('')
      setCategoria('Cartão')
      setDiaVencimento('')
      setDiaFechamento('')
      setCompras([newCompraRow()])
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Banco */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="nomeBanco">Nome do banco / credor</Label>
          <Input
            id="nomeBanco"
            placeholder="Ex: Nubank, Itaú..."
            value={nomeBanco}
            onChange={(e) => setNomeBanco(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="categoria">Categoria</Label>
          <Select value={categoria} onValueChange={(v) => setCategoria(v as CategoriaType)}>
            <SelectTrigger id="categoria">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIAS.map((cat) => (
                <SelectItem key={cat} value={cat}>{cat}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="diaVencimento">
            Dia que a fatura vence <span className="text-slate-400 font-normal">(opcional)</span>
          </Label>
          <Input
            id="diaVencimento"
            type="number"
            min={1}
            max={31}
            placeholder="Ex: 20"
            value={diaVencimento}
            onChange={(e) => setDiaVencimento(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="diaFechamento">
            Dia que a fatura fecha <span className="text-slate-400 font-normal">(opcional)</span>
          </Label>
          <Input
            id="diaFechamento"
            type="number"
            min={1}
            max={31}
            placeholder="Ex: 10"
            value={diaFechamento}
            onChange={(e) => setDiaFechamento(e.target.value)}
          />
        </div>
        <p className="text-xs text-slate-400 sm:col-span-2 -mt-2">
          Compras a partir do dia que a fatura fecha só entram na fatura seguinte. Está no app do banco, em
          &quot;melhor dia de compra&quot;.
        </p>
      </div>

      {/* Compras */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-sm font-semibold text-slate-700">Compras</Label>
          <button
            type="button"
            onClick={addCompra}
            className="flex items-center gap-1 text-xs font-medium text-violet-600 hover:text-violet-700 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar compra
          </button>
        </div>

        <p className="text-xs text-slate-400 -mt-1">
          À vista? Deixe 1 vez. As parcelas avançam sozinhas a cada mês.
        </p>

        <div className="space-y-3">
          {compras.map((compra, idx) => (
            <div key={compra._key} className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-slate-500">Compra {idx + 1}</span>
                {compras.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeCompra(compra._key)}
                    className="text-slate-300 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Descrição</Label>
                  <Input
                    placeholder="Ex: Geladeira, iPhone..."
                    value={compra.descricao}
                    onChange={(e) => updateCompra(compra._key, { descricao: e.target.value })}
                    className="h-8 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">Valor da parcela (R$)</Label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">R$</span>
                    <Input
                      className="pl-8 h-8 text-sm"
                      placeholder="0,00"
                      value={compra.valorDisplay}
                      onChange={(e) => handleValorChange(compra._key, e.target.value)}
                      inputMode="numeric"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <CamposParcelamento
                    compacto
                    cartao={{
                      dia_vencimento: diaVencimento ? parseInt(diaVencimento) || null : null,
                      dia_fechamento: diaFechamento ? parseInt(diaFechamento) || null : null,
                    }}
                    valor={compra.parcelamento}
                    onChange={(p) => updateCompra(compra._key, { parcelamento: p })}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-sm text-rose-500 bg-rose-50 border border-rose-100 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Salvando...</> : 'Salvar conta'}
      </Button>
    </form>
  )
}
