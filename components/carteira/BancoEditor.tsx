'use client'

import { useEffect, useState } from 'react'
import { Check, Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn, formatCurrency, parseCurrency } from '@/lib/utils'
import { BANCOS_PRESET, CORES_LIVRES, corDoBanco, type Saldo } from '@/lib/carteira'
import { toast } from '@/hooks/use-toast'
import type { Banco } from '@/lib/types'
import type { BancoInicial } from '@/hooks/useCarteira'
import { BancoAvatar, CampoValor, Sheet, paraCampo } from './base'

interface Props {
  aberto: boolean
  onFechar: () => void
  /** Banco existente; sem ele, cadastra um novo. */
  banco?: Banco | null
  saldo?: Saldo
  bancosExistentes: Banco[]
  criar: (b: BancoInicial) => Promise<{ error: string | null }>
  atualizar: (id: string, d: Partial<Pick<Banco, 'nome' | 'cor'>>) => Promise<{ error: string | null }>
  ajustarSaldo: (id: string, onde: 'conta' | 'cofre', valor: number) => Promise<{ error: string | null }>
  excluir: (id: string) => Promise<{ error: string | null }>
}

export function BancoEditor({ aberto, onFechar, banco, saldo, bancosExistentes, criar, atualizar, ajustarSaldo, excluir }: Props) {
  const [nome, setNome] = useState('')
  const [cor, setCor] = useState('#7c3aed')
  const [corManual, setCorManual] = useState(false)
  const [valorConta, setValorConta] = useState('')
  const [valorCofre, setValorCofre] = useState('')
  const [inicial, setInicial] = useState({ conta: '', cofre: '' })
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!aberto) return
    setNome(banco?.nome ?? '')
    setCor(banco?.cor ?? '#7c3aed')
    setCorManual(!!banco)
    const c = paraCampo(saldo?.conta ?? 0)
    const k = paraCampo(saldo?.cofre ?? 0)
    setValorConta(c)
    setValorCofre(k)
    setInicial({ conta: c, cofre: k })
    setErro(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  // Escolheu um banco conhecido pelo nome: já pega a cor dele
  const mudarNome = (n: string) => {
    setNome(n)
    if (!corManual) setCor(corDoBanco(n))
  }

  const jaUsados = new Set(bancosExistentes.map((b) => b.nome.toLowerCase()))
  const sugestoes = BANCOS_PRESET.filter((b) => !jaUsados.has(b.nome.toLowerCase()))
  const paleta = Array.from(new Set([corDoBanco(nome), ...CORES_LIVRES]))

  const salvar = async () => {
    setErro(null)
    const n = nome.trim()
    if (!n) return setErro('Digite o nome do banco.')
    const conta = parseCurrency(valorConta)
    const cofre = parseCurrency(valorCofre)
    setSalvando(true)

    if (!banco) {
      const r = await criar({ nome: n, cor, saldo: conta, cofre })
      setSalvando(false)
      if (r.error) return setErro(r.error)
      toast({ title: `${n} adicionado` })
      return onFechar()
    }

    const passos = []
    if (n !== banco.nome || cor !== banco.cor) passos.push(() => atualizar(banco.id, { nome: n, cor }))
    // Só ajusta o que você mexeu (assim um saldo negativo não vira positivo sem querer)
    if (valorConta !== inicial.conta) passos.push(() => ajustarSaldo(banco.id, 'conta', conta))
    if (valorCofre !== inicial.cofre) passos.push(() => ajustarSaldo(banco.id, 'cofre', cofre))
    for (const p of passos) {
      const r = await p()
      if (r.error) {
        setSalvando(false)
        return setErro(r.error)
      }
    }
    setSalvando(false)
    if (passos.length) toast({ title: `${n} atualizado` })
    onFechar()
  }

  const apagar = async () => {
    if (!banco) return
    if (
      !window.confirm(
        `Apagar o ${banco.nome}? Todo o extrato e os fixos dele também somem, e isso não dá para desfazer.`
      )
    )
      return
    setSalvando(true)
    const r = await excluir(banco.id)
    setSalvando(false)
    if (r.error) return setErro(r.error)
    toast({ title: `${banco.nome} apagado` })
    onFechar()
  }

  const mudouSaldo = !!banco && !!saldo && valorConta !== inicial.conta

  return (
    <Sheet
      aberto={aberto}
      onFechar={onFechar}
      titulo={banco ? banco.nome : 'Adicionar banco'}
      subtitulo={banco ? 'Nome, cor e saldo igual ao do app do banco' : 'Copie o saldo que aparece no app do banco'}
      rodape={
        <div className="flex gap-2">
          {banco && (
            <Button variant="outline" size="icon" className="h-12 w-12 rounded-2xl text-rose-500 shrink-0" onClick={apagar} disabled={salvando} aria-label="Apagar banco">
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <Button onClick={salvar} disabled={salvando} className="flex-1 h-12 text-base rounded-2xl">
            {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
            {banco ? 'Salvar' : 'Adicionar'}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <BancoAvatar nome={nome || '?'} cor={cor} tamanho={48} />
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="banco-nome">Banco</Label>
            <Input id="banco-nome" value={nome} onChange={(e) => mudarNome(e.target.value)} placeholder="Ex.: Nubank" maxLength={40} />
          </div>
        </div>

        {!banco && sugestoes.length > 0 && (
          <div className="flex flex-wrap gap-1.5 -mt-2">
            {sugestoes.slice(0, 8).map((b) => (
              <button
                key={b.nome}
                type="button"
                onClick={() => {
                  setNome(b.nome)
                  setCor(b.cor)
                }}
                className="flex items-center gap-1.5 text-xs pl-1 pr-2.5 py-1 rounded-full bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-violet-700"
              >
                <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: b.cor }} />
                {b.nome}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-1.5">
          <Label>Cor</Label>
          <div className="flex flex-wrap gap-2">
            {paleta.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCor(c)
                  setCorManual(true)
                }}
                className={cn('w-8 h-8 rounded-full flex items-center justify-center ring-offset-2 transition-all', cor === c && 'ring-2 ring-violet-500')}
                style={{ backgroundColor: c }}
                aria-label={`Cor ${c}`}
              >
                {cor === c && <Check className="h-4 w-4 text-white mix-blend-difference" />}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Saldo em conta</Label>
          <CampoValor valor={valorConta} onChange={setValorConta} tamanho="normal" />
          {banco && saldo && saldo.conta < 0 && !mudouSaldo && (
            <p className="text-xs text-rose-600">Saldo negativo: {formatCurrency(saldo.conta)}</p>
          )}
          {mudouSaldo && saldo && (
            <p className="text-xs text-slate-500">
              Hoje está {formatCurrency(saldo.conta)} aqui. Vai entrar um ajuste de{' '}
              {formatCurrency(parseCurrency(valorConta) - saldo.conta)} no extrato.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Guardado no cofre (caixinha)</Label>
          <CampoValor valor={valorCofre} onChange={setValorCofre} tamanho="normal" />
        </div>

        {erro && <p className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{erro}</p>}
      </div>
    </Sheet>
  )
}
