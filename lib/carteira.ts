import type { Banco, Compra, Conta, Fixo, Movimentacao, TipoMovimento } from './types'
import { getMesReferencia } from './utils'
import { totalNoMes } from './parcelas'

// ─── Bancos ────────────────────────────────────────────────────────────────

export const BANCOS_PRESET: { nome: string; cor: string }[] = [
  { nome: 'Nubank', cor: '#820AD1' },
  { nome: 'C6 Bank', cor: '#242424' },
  { nome: 'Itaú', cor: '#EC7000' },
  { nome: 'Inter', cor: '#FF7A00' },
  { nome: 'Bradesco', cor: '#CC092F' },
  { nome: 'Santander', cor: '#EC0000' },
  { nome: 'Banco do Brasil', cor: '#F8D117' },
  { nome: 'Caixa', cor: '#005CA9' },
  { nome: 'PicPay', cor: '#11C76F' },
  { nome: 'Mercado Pago', cor: '#00A6E0' },
  { nome: 'PagBank', cor: '#1BB99A' },
  { nome: 'BTG', cor: '#0D2C54' },
]

export const CORES_LIVRES = ['#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#64748b', '#0f172a']

export function corDoBanco(nome: string): string {
  const n = nome.trim().toLowerCase()
  return BANCOS_PRESET.find((b) => b.nome.toLowerCase() === n)?.cor ?? '#7c3aed'
}

/** Cor do texto que dá leitura em cima da cor do banco. */
export function corTexto(hex: string): string {
  const h = hex.replace('#', '')
  if (h.length !== 6) return '#ffffff'
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return lum > 0.6 ? '#0f172a' : '#ffffff'
}

export function iniciaisBanco(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase()
  return (partes[0][0] + partes[1][0]).toUpperCase()
}

// ─── Saldos ────────────────────────────────────────────────────────────────

export type Saldo = { conta: number; cofre: number }

/** Quanto cada tipo de movimentação mexe no saldo da conta e no cofre. */
export function efeito(m: Pick<Movimentacao, 'tipo' | 'valor'>): Saldo {
  const v = Number(m.valor) || 0
  switch (m.tipo) {
    case 'entrada':
    case 'transf_entrada':
      return { conta: v, cofre: 0 }
    case 'saida':
    case 'transf_saida':
      return { conta: -v, cofre: 0 }
    case 'guardar':
      return { conta: -v, cofre: v }
    case 'resgatar':
      return { conta: v, cofre: -v }
    case 'ajuste':
      return { conta: v, cofre: 0 }
    case 'ajuste_cofre':
      return { conta: 0, cofre: v }
    default:
      return { conta: 0, cofre: 0 }
  }
}

function centavos(n: number): number {
  return Math.round(n * 100) / 100
}

export function saldosPorBanco(bancos: Banco[], movs: Movimentacao[]): Record<string, Saldo> {
  const saldos: Record<string, Saldo> = {}
  for (const b of bancos) saldos[b.id] = { conta: 0, cofre: 0 }
  for (const m of movs) {
    const s = saldos[m.banco_id]
    if (!s) continue
    const e = efeito(m)
    s.conta += e.conta
    s.cofre += e.cofre
  }
  for (const id of Object.keys(saldos)) {
    saldos[id] = { conta: centavos(saldos[id].conta), cofre: centavos(saldos[id].cofre) }
  }
  return saldos
}

export function somaSaldos(saldos: Record<string, Saldo>): Saldo {
  return Object.values(saldos).reduce(
    (acc, s) => ({ conta: centavos(acc.conta + s.conta), cofre: centavos(acc.cofre + s.cofre) }),
    { conta: 0, cofre: 0 }
  )
}

// ─── Movimentações ─────────────────────────────────────────────────────────

export const ROTULO_TIPO: Record<TipoMovimento, string> = {
  entrada: 'Entrada',
  saida: 'Saída',
  guardar: 'Guardou no cofre',
  resgatar: 'Resgatou do cofre',
  ajuste: 'Ajuste de saldo',
  ajuste_cofre: 'Ajuste do cofre',
  transf_saida: 'Transferência enviada',
  transf_entrada: 'Transferência recebida',
}

/** Entradas e saídas de verdade no mês (sem cofre, ajustes e transferências entre bancos). */
export function resumoDoMes(movs: Movimentacao[], mes: string = getMesReferencia()) {
  let entrou = 0
  let saiu = 0
  for (const m of movs) {
    if (!m.data.startsWith(mes)) continue
    if (m.tipo === 'entrada') entrou += Number(m.valor)
    if (m.tipo === 'saida') saiu += Number(m.valor)
  }
  return { entrou: centavos(entrou), saiu: centavos(saiu) }
}

export function hojeISO(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function dataDeISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "Hoje", "Ontem" ou "qui, 24 dez". */
export function rotuloDia(iso: string, hoje: Date = new Date()): string {
  if (iso === hojeISO(hoje)) return 'Hoje'
  const ontem = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 1)
  if (iso === hojeISO(ontem)) return 'Ontem'
  const d = dataDeISO(iso)
  const ano = d.getFullYear() !== hoje.getFullYear() ? ` ${d.getFullYear()}` : ''
  return `${DIAS_SEMANA[d.getDay()]}, ${d.getDate()} ${MESES_CURTOS[d.getMonth()]}${ano}`
}

/** Agrupa por dia, do mais recente para o mais antigo. */
export function agruparPorDia(movs: Movimentacao[]): { dia: string; itens: Movimentacao[] }[] {
  const grupos = new Map<string, Movimentacao[]>()
  const ordenadas = [...movs].sort((a, b) =>
    a.data === b.data ? b.created_at.localeCompare(a.created_at) : b.data.localeCompare(a.data)
  )
  for (const m of ordenadas) {
    const lista = grupos.get(m.data) ?? []
    lista.push(m)
    grupos.set(m.data, lista)
  }
  return Array.from(grupos, ([dia, itens]) => ({ dia, itens }))
}

// ─── Fixos ─────────────────────────────────────────────────────────────────

/** Dia em que o fixo cai no mês (dia 31 vira 30 em novembro, por exemplo). */
export function diaNoMes(dia: number, mes: string): number {
  const [y, m] = mes.split('-').map(Number)
  const ultimo = new Date(y, m, 0).getDate()
  return Math.min(dia, ultimo)
}

export function dataDoFixo(fixo: Pick<Fixo, 'dia'>, mes: string = getMesReferencia()): string {
  return `${mes}-${String(diaNoMes(fixo.dia, mes)).padStart(2, '0')}`
}

export function fixoResolvidoNoMes(fixo: Pick<Fixo, 'ultimo_mes'>, mes: string = getMesReferencia()): boolean {
  return fixo.ultimo_mes != null && fixo.ultimo_mes >= mes
}

/**
 * Fixos do mês que ainda não foram resolvidos:
 * pendentes = o dia já chegou (pergunta se caiu); proximos = ainda vai chegar.
 */
export function fixosDoMes(fixos: Fixo[], hoje: Date = new Date()) {
  const mes = getMesReferencia(hoje)
  const abertos = fixos
    .filter((f) => f.ativo && !fixoResolvidoNoMes(f, mes))
    .sort((a, b) => a.dia - b.dia)
  return {
    pendentes: abertos.filter((f) => diaNoMes(f.dia, mes) <= hoje.getDate()),
    proximos: abertos.filter((f) => diaNoMes(f.dia, mes) > hoje.getDate()),
  }
}

export function totalFixos(fixos: Fixo[], tipo: 'entrada' | 'saida'): number {
  return centavos(fixos.filter((f) => f.ativo && f.tipo === tipo).reduce((s, f) => s + Number(f.valor), 0))
}

// ─── Faturas de cartão ─────────────────────────────────────────────────────

export type FaturaDoMes = {
  conta: Conta
  valor: number
  pago: number
  falta: number
  dia: number | null
  status: 'paga' | 'aberta' | 'vencida'
}

/** Fatura de cada cartão/conta no mês e quanto dela já foi pago pelos bancos. */
export function faturasDoMes(
  contas: Conta[],
  compras: Compra[],
  movs: Movimentacao[],
  hoje: Date = new Date()
): FaturaDoMes[] {
  const mes = getMesReferencia(hoje)
  return contas
    .map((conta) => {
      const valor = centavos(totalNoMes(compras.filter((c) => c.conta_id === conta.id), hoje))
      const pago = centavos(
        movs
          .filter((m) => m.conta_id === conta.id && m.mes_ref === mes && m.tipo === 'saida')
          .reduce((s, m) => s + Number(m.valor), 0)
      )
      const falta = Math.max(0, centavos(valor - pago))
      const dia = conta.dia_vencimento ? diaNoMes(conta.dia_vencimento, mes) : null
      const status: FaturaDoMes['status'] =
        falta === 0 ? 'paga' : dia != null && dia < hoje.getDate() ? 'vencida' : 'aberta'
      return { conta, valor, pago, falta, dia, status }
    })
    .filter((f) => f.valor > 0)
    .sort((a, b) => (a.dia ?? 99) - (b.dia ?? 99))
}

// ─── Previsão ──────────────────────────────────────────────────────────────

/** Quanto deve sobrar nas contas no fim do mês, com o que ainda vai entrar e sair. */
export function previsaoFimDoMes(params: {
  saldoContas: number
  fixos: Fixo[]
  faturas: FaturaDoMes[]
  hoje?: Date
}) {
  const { pendentes, proximos } = fixosDoMes(params.fixos, params.hoje)
  const abertos = [...pendentes, ...proximos]
  const aEntrar = totalFixos(abertos, 'entrada')
  const aSair = totalFixos(abertos, 'saida')
  const faturasAbertas = centavos(params.faturas.reduce((s, f) => s + f.falta, 0))
  return {
    aEntrar,
    aSair,
    faturasAbertas,
    sobra: centavos(params.saldoContas + aEntrar - aSair - faturasAbertas),
  }
}
