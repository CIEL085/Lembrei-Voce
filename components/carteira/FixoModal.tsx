'use client'

import { useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn, parseCurrency } from '@/lib/utils'
import { toast } from '@/hooks/use-toast'
import type { Banco, Fixo } from '@/lib/types'
import type { NovoFixo } from '@/hooks/useCarteira'
import { BancoAvatar, CampoValor, Sheet, paraCampo } from './base'

interface Props {
  aberto: boolean
  onFechar: () => void
  bancos: Banco[]
  /** Fixo existente para editar; sem ele, cria um novo. */
  fixo?: Fixo | null
  tipoInicial?: 'entrada' | 'saida'
  criar: (f: NovoFixo) => Promise<{ error: string | null }>
  atualizar: (id: string, f: Partial<Fixo>) => Promise<{ error: string | null }>
  excluir: (id: string) => Promise<{ error: string | null }>
}

export function FixoModal({ aberto, onFechar, bancos, fixo, tipoInicial = 'entrada', criar, atualizar, excluir }: Props) {
  const [tipo, setTipo] = useState<'entrada' | 'saida'>('entrada')
  const [descricao, setDescricao] = useState('')
  const [valor, setValor] = useState('')
  const [dia, setDia] = useState('')
  const [bancoId, setBancoId] = useState('')
  const [ativo, setAtivo] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!aberto) return
    setTipo(fixo?.tipo ?? tipoInicial)
    setDescricao(fixo?.descricao ?? '')
    setValor(paraCampo(fixo?.valor ?? 0))
    setDia(fixo ? String(fixo.dia) : '')
    setBancoId(fixo?.banco_id ?? bancos[0]?.id ?? '')
    setAtivo(fixo?.ativo ?? true)
    setErro(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  const salvar = async () => {
    setErro(null)
    const v = parseCurrency(valor)
    const d = parseInt(dia)
    if (!descricao.trim()) return setErro(tipo === 'entrada' ? 'Dê um nome, ex.: Salário.' : 'Dê um nome, ex.: Apple.')
    if (v <= 0) return setErro('Digite o valor.')
    if (!d || d < 1 || d > 31) return setErro('O dia precisa ser de 1 a 31.')
    if (!bancoId) return setErro('Escolha o banco.')

    setSalvando(true)
    const dados = { tipo, descricao: descricao.trim(), valor: v, dia: d, banco_id: bancoId }
    const r = fixo ? await atualizar(fixo.id, { ...dados, ativo }) : await criar(dados)
    setSalvando(false)
    if (r.error) return setErro(r.error)
    toast({ title: fixo ? 'Fixo atualizado' : 'Fixo criado', description: `${dados.descricao} · todo dia ${d}` })
    onFechar()
  }

  const apagar = async () => {
    if (!fixo) return
    if (!window.confirm(`Apagar "${fixo.descricao}"? O que já foi lançado no extrato continua lá.`)) return
    setSalvando(true)
    const r = await excluir(fixo.id)
    setSalvando(false)
    if (r.error) return setErro(r.error)
    toast({ title: 'Fixo apagado' })
    onFechar()
  }

  const sugestoes = tipo === 'entrada' ? ['Salário', 'Adiantamento', 'Aluguel recebido'] : ['Apple', 'Netflix', 'Spotify', 'Aluguel', 'Internet']

  return (
    <Sheet
      aberto={aberto}
      onFechar={onFechar}
      titulo={fixo ? 'Editar fixo' : tipo === 'entrada' ? 'Nova entrada fixa' : 'Nova saída fixa'}
      subtitulo="Todo mês, no dia, o site pergunta se caiu."
      rodape={
        <div className="flex gap-2">
          {fixo && (
            <Button variant="outline" size="icon" className="h-12 w-12 rounded-2xl text-rose-500 shrink-0" onClick={apagar} disabled={salvando} aria-label="Apagar fixo">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button onClick={salvar} disabled={salvando} className="flex-1 h-12 text-base rounded-2xl">
            {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
            Salvar
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
          {(['entrada', 'saida'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTipo(t)}
              className={cn(
                'py-2 rounded-xl text-sm font-semibold transition-all',
                tipo === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              )}
            >
              {t === 'entrada' ? 'Entra todo mês' : 'Sai todo mês'}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="fixo-desc">Nome</Label>
          <Input
            id="fixo-desc"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder={tipo === 'entrada' ? 'Ex.: Salário' : 'Ex.: Apple (débito automático)'}
            maxLength={60}
          />
          {!fixo && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {sugestoes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setDescricao(s)}
                  className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-[1fr_96px] gap-3">
          <div className="space-y-1.5">
            <Label>Valor</Label>
            <CampoValor valor={valor} onChange={setValor} tamanho="normal" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fixo-dia">Todo dia</Label>
            <Input
              id="fixo-dia"
              inputMode="numeric"
              value={dia}
              onChange={(e) => setDia(e.target.value.replace(/\D/g, '').slice(0, 2))}
              placeholder="dia"
              className="h-[42px] text-center text-base font-semibold"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>{tipo === 'entrada' ? 'Cai no banco' : 'Sai do banco'}</Label>
          <div className="flex flex-wrap gap-2">
            {bancos.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBancoId(b.id)}
                className={cn(
                  'flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border text-sm font-medium transition-all',
                  bancoId === b.id
                    ? 'border-violet-500 bg-violet-50 text-violet-800 ring-2 ring-violet-100'
                    : 'border-slate-200 text-slate-600'
                )}
              >
                <BancoAvatar nome={b.nome} cor={b.cor} tamanho={24} />
                {b.nome}
              </button>
            ))}
          </div>
        </div>

        {fixo && (
          <label className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3 cursor-pointer">
            <span>
              <span className="block text-sm font-medium text-slate-800">Ativo</span>
              <span className="block text-xs text-slate-400">Desligue para pausar sem apagar</span>
            </span>
            <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} className="h-5 w-5 accent-violet-600" />
          </label>
        )}

        {erro && <p className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{erro}</p>}
      </div>
    </Sheet>
  )
}
