'use client'

import { useEffect, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, PiggyBank, ArrowLeftRight, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn, formatCurrency, parseCurrency } from '@/lib/utils'
import { hojeISO, type Saldo } from '@/lib/carteira'
import { toast } from '@/hooks/use-toast'
import type { Banco } from '@/lib/types'
import type { NovoMovimento } from '@/hooks/useCarteira'
import { BancoAvatar, CampoValor, Sheet, paraCampo } from './base'

export type AcaoMovimento = 'entrada' | 'saida' | 'guardar' | 'resgatar' | 'transferir'

export const ACOES: { id: AcaoMovimento; rotulo: string; icone: typeof ArrowDownLeft }[] = [
  { id: 'entrada', rotulo: 'Entrou', icone: ArrowDownLeft },
  { id: 'saida', rotulo: 'Saiu', icone: ArrowUpRight },
  { id: 'guardar', rotulo: 'Guardar', icone: PiggyBank },
  { id: 'resgatar', rotulo: 'Resgatar', icone: PiggyBank },
  { id: 'transferir', rotulo: 'Transferir', icone: ArrowLeftRight },
]

const TITULO: Record<AcaoMovimento, string> = {
  entrada: 'Entrou dinheiro',
  saida: 'Saiu dinheiro',
  guardar: 'Guardar no cofre',
  resgatar: 'Resgatar do cofre',
  transferir: 'Transferir entre bancos',
}

const DICA_DESCRICAO: Record<AcaoMovimento, string> = {
  entrada: 'Ex.: extra, Pix do João, reembolso',
  saida: 'Ex.: mercado, Uber, farmácia',
  guardar: 'Ex.: reserva de emergência, viagem',
  resgatar: 'Ex.: imprevisto, conta do mês',
  transferir: 'Opcional',
}

export type PresetMovimento = {
  acao?: AcaoMovimento
  bancoId?: string
  valor?: number
  descricao?: string
  conta_id?: string | null
  mes_ref?: string | null
  titulo?: string
}

interface Props {
  aberto: boolean
  onFechar: () => void
  bancos: Banco[]
  saldos: Record<string, Saldo>
  preset?: PresetMovimento
  lancar: (m: NovoMovimento) => Promise<{ error: string | null }>
  transferir: (p: { de: string; para: string; valor: number; descricao?: string; data?: string }) => Promise<{
    error: string | null
  }>
}

function SeletorBanco({
  bancos,
  valor,
  onChange,
  excluir,
}: {
  bancos: Banco[]
  valor: string
  onChange: (id: string) => void
  excluir?: string
}) {
  return (
    <div className="flex gap-2 overflow-x-auto -mx-1 px-1 pb-1">
      {bancos
        .filter((b) => b.id !== excluir)
        .map((b) => {
          const ativo = b.id === valor
          return (
            <button
              key={b.id}
              type="button"
              onClick={() => onChange(b.id)}
              className={cn(
                'flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full border text-sm font-medium whitespace-nowrap transition-all',
                ativo
                  ? 'border-violet-500 bg-violet-50 text-violet-800 ring-2 ring-violet-100'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              )}
            >
              <BancoAvatar nome={b.nome} cor={b.cor} tamanho={24} />
              {b.nome}
            </button>
          )
        })}
    </div>
  )
}

export function MovimentoModal({ aberto, onFechar, bancos, saldos, preset, lancar, transferir }: Props) {
  const [acao, setAcao] = useState<AcaoMovimento>('saida')
  const [valor, setValor] = useState('')
  const [bancoId, setBancoId] = useState('')
  const [paraId, setParaId] = useState('')
  const [descricao, setDescricao] = useState('')
  const [data, setData] = useState(hojeISO())
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // Cada vez que abre, começa do preset (ou do zero)
  useEffect(() => {
    if (!aberto) return
    const inicial = preset?.bancoId ?? bancos[0]?.id ?? ''
    setAcao(preset?.acao ?? 'saida')
    setValor(paraCampo(preset?.valor ?? 0))
    setBancoId(inicial)
    setParaId(bancos.find((b) => b.id !== inicial)?.id ?? '')
    setDescricao(preset?.descricao ?? '')
    setData(hojeISO())
    setErro(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto])

  const v = parseCurrency(valor)
  const banco = bancos.find((b) => b.id === bancoId)
  const para = bancos.find((b) => b.id === paraId)
  const saldo = saldos[bancoId] ?? { conta: 0, cofre: 0 }
  const fixoEmConta = !!preset?.conta_id

  // Prévia de como fica o saldo depois
  let previa: { rotulo: string; antes: number; depois: number }[] = []
  if (banco && v > 0) {
    if (acao === 'entrada') previa = [{ rotulo: banco.nome, antes: saldo.conta, depois: saldo.conta + v }]
    if (acao === 'saida') previa = [{ rotulo: banco.nome, antes: saldo.conta, depois: saldo.conta - v }]
    if (acao === 'guardar')
      previa = [
        { rotulo: banco.nome, antes: saldo.conta, depois: saldo.conta - v },
        { rotulo: `Cofre ${banco.nome}`, antes: saldo.cofre, depois: saldo.cofre + v },
      ]
    if (acao === 'resgatar')
      previa = [
        { rotulo: `Cofre ${banco.nome}`, antes: saldo.cofre, depois: saldo.cofre - v },
        { rotulo: banco.nome, antes: saldo.conta, depois: saldo.conta + v },
      ]
    if (acao === 'transferir' && para) {
      const sp = saldos[para.id] ?? { conta: 0, cofre: 0 }
      previa = [
        { rotulo: banco.nome, antes: saldo.conta, depois: saldo.conta - v },
        { rotulo: para.nome, antes: sp.conta, depois: sp.conta + v },
      ]
    }
  }
  const ficaNegativo = previa.some((p) => p.depois < 0 && !p.rotulo.startsWith('Cofre')) && v > 0
  const cofreInsuficiente = acao === 'resgatar' && v > saldo.cofre

  const salvar = async () => {
    setErro(null)
    if (v <= 0) return setErro('Digite o valor.')
    if (!banco) return setErro('Escolha o banco.')
    if (acao === 'transferir' && (!para || para.id === banco.id)) return setErro('Escolha o banco de destino.')
    if (cofreInsuficiente) return setErro(`No cofre do ${banco.nome} só tem ${formatCurrency(saldo.cofre)}.`)

    setSalvando(true)
    const r =
      acao === 'transferir'
        ? await transferir({ de: banco.id, para: para!.id, valor: v, descricao, data })
        : await lancar({
            banco_id: banco.id,
            tipo: acao,
            valor: v,
            descricao,
            data,
            conta_id: preset?.conta_id ?? null,
            mes_ref: preset?.mes_ref ?? null,
          })
    setSalvando(false)
    if (r.error) return setErro(r.error)

    const texto: Record<AcaoMovimento, string> = {
      entrada: `${formatCurrency(v)} entrou no ${banco.nome}`,
      saida: `${formatCurrency(v)} saiu do ${banco.nome}`,
      guardar: `${formatCurrency(v)} guardado no cofre do ${banco.nome}`,
      resgatar: `${formatCurrency(v)} voltou do cofre para o ${banco.nome}`,
      transferir: `${formatCurrency(v)} foi do ${banco.nome} para o ${para?.nome}`,
    }
    toast({ title: 'Pronto!', description: texto[acao] })
    onFechar()
  }

  return (
    <Sheet
      aberto={aberto}
      onFechar={onFechar}
      titulo={preset?.titulo ?? TITULO[acao]}
      rodape={
        <Button onClick={salvar} disabled={salvando} className="w-full h-12 text-base rounded-2xl">
          {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
          {acao === 'transferir' ? 'Transferir' : fixoEmConta ? 'Pagar' : 'Confirmar'}
        </Button>
      }
    >
      <div className="space-y-5">
        {!fixoEmConta && (
          <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-slate-100">
            {ACOES.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAcao(a.id)}
                className={cn(
                  'py-2 rounded-xl text-xs font-semibold transition-all',
                  acao === a.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                )}
              >
                {a.rotulo}
              </button>
            ))}
          </div>
        )}

        <CampoValor valor={valor} onChange={setValor} autoFocus />

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {acao === 'transferir' ? 'Sai de' : acao === 'entrada' ? 'Em qual banco caiu' : acao === 'saida' ? 'De qual banco saiu' : 'Banco'}
          </p>
          <SeletorBanco bancos={bancos} valor={bancoId} onChange={setBancoId} />
          {banco && (acao === 'guardar' || acao === 'resgatar') && (
            <p className="text-xs text-slate-500">
              Livre: {formatCurrency(saldo.conta)} · No cofre: {formatCurrency(saldo.cofre)}
            </p>
          )}
        </div>

        {acao === 'transferir' && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Vai para</p>
            {bancos.length < 2 ? (
              <p className="text-sm text-slate-500">Cadastre outro banco para transferir.</p>
            ) : (
              <SeletorBanco bancos={bancos} valor={paraId} onChange={setParaId} excluir={bancoId} />
            )}
          </div>
        )}

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Input
            placeholder={DICA_DESCRICAO[acao]}
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            maxLength={80}
          />
          <Input
            type="date"
            value={data}
            max={hojeISO()}
            onChange={(e) => setData(e.target.value || hojeISO())}
            className="w-[150px]"
            aria-label="Data"
          />
        </div>

        {previa.length > 0 && (
          <div className="rounded-2xl bg-slate-50 border border-slate-100 divide-y divide-slate-100">
            {previa.map((p) => (
              <div key={p.rotulo} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-slate-500 truncate">{p.rotulo}</span>
                <span className="tabular-nums text-slate-400 shrink-0 ml-2">
                  {formatCurrency(p.antes)} →{' '}
                  <span className={cn('font-semibold', p.depois < 0 ? 'text-rose-600' : 'text-slate-900')}>
                    {formatCurrency(p.depois)}
                  </span>
                </span>
              </div>
            ))}
          </div>
        )}

        {ficaNegativo && !erro && (
          <p className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            O saldo do banco vai ficar negativo.
          </p>
        )}
        {erro && <p className="text-sm text-rose-600 bg-rose-50 rounded-xl px-3 py-2">{erro}</p>}
      </div>
    </Sheet>
  )
}
