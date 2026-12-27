import type { Compra } from './types'

// As parcelas avançam sozinhas: "parcela_atual" vale para o mês em que foi
// informada (mes_inicio, ou a data de criação da compra em bancos antigos).
// A cada mês que passa, a parcela do mês sobe uma.

function inicioDoMes(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}

export function mesesEntre(inicio: Date, fim: Date): number {
  return (fim.getFullYear() - inicio.getFullYear()) * 12 + (fim.getMonth() - inicio.getMonth())
}

/** Primeiro dia do mês em que a parcela_atual foi informada. */
export function mesBaseCompra(c: Pick<Compra, 'mes_inicio' | 'created_at'>): Date {
  if (c.mes_inicio) {
    const [y, m] = c.mes_inicio.split('-').map(Number)
    return new Date(y, m - 1, 1)
  }
  return inicioDoMes(new Date(c.created_at))
}

/** Número da parcela que cai no mês de referência (pode passar do total). */
export function parcelaNoMes(c: Compra, ref: Date = new Date()): number {
  return c.parcela_atual + mesesEntre(mesBaseCompra(c), inicioDoMes(ref))
}

export type StatusCompra = 'ativa' | 'quitada' | 'futura'

export function statusNoMes(c: Compra, ref: Date = new Date()): StatusCompra {
  const p = parcelaNoMes(c, ref)
  if (p > c.total_parcelas) return 'quitada'
  if (p < 1) return 'futura'
  return 'ativa'
}

/** Quanto a compra pesa na fatura do mês de referência. */
export function valorNoMes(c: Compra, ref: Date = new Date()): number {
  return statusNoMes(c, ref) === 'ativa' ? Number(c.valor) : 0
}

export function totalNoMes(compras: Compra[], ref: Date = new Date()): number {
  return compras.reduce((sum, c) => sum + valorNoMes(c, ref), 0)
}

/** Parcelas que ainda faltam pagar, contando a do mês atual. */
export function parcelasRestantes(c: Compra, ref: Date = new Date()): number {
  const p = Math.max(1, parcelaNoMes(c, ref))
  return Math.max(0, c.total_parcelas - p + 1)
}

/** Quanto ainda falta pagar dessa compra, contando a parcela do mês. */
export function saldoDevedor(c: Compra, ref: Date = new Date()): number {
  return Number(c.valor) * parcelasRestantes(c, ref)
}

/** Mês da última parcela. */
export function mesUltimaParcela(c: Compra): Date {
  const base = mesBaseCompra(c)
  return new Date(base.getFullYear(), base.getMonth() + (c.total_parcelas - c.parcela_atual), 1)
}

/** Progresso de 0 a 100 considerando a parcela do mês como em andamento. */
export function progressoCompra(c: Compra, ref: Date = new Date()): number {
  const p = Math.min(Math.max(parcelaNoMes(c, ref), 0), c.total_parcelas)
  if (statusNoMes(c, ref) === 'quitada') return 100
  return Math.round((p / c.total_parcelas) * 100)
}

/** "YYYY-MM-01" do mês atual, para gravar em mes_inicio. */
export function mesInicioAtual(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function formatMesCurto(d: Date): string {
  return `${MESES_CURTOS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`
}

/** Próximos N meses a partir do atual (inclusive). */
export function proximosMeses(n: number, ref: Date = new Date()): Date[] {
  return Array.from({ length: n }, (_, i) => new Date(ref.getFullYear(), ref.getMonth() + i, 1))
}

// ─── Fechamento da fatura ──────────────────────────────────────────────────
// Compra feita a partir do dia em que a fatura fecha só entra na fatura seguinte.
// Ex.: fecha dia 10 e vence dia 20 → compra no dia 26/12 cai na fatura que vence 20/01.
// Ex.: fecha dia 26 e vence dia 3 → compra no dia 26/12 cai na fatura que vence 03/02.

type CartaoDias = { dia_vencimento: number | null; dia_fechamento?: number | null }

/** Dia em que a fatura fecha. Sem ele cadastrado, estima 7 dias antes do vencimento. */
export function diaFechamento(c: CartaoDias): number | null {
  if (c.dia_fechamento) return c.dia_fechamento
  if (!c.dia_vencimento) return null
  const estimado = c.dia_vencimento - 7
  return estimado >= 1 ? estimado : estimado + 30
}

/** Fechamento foi informado pelo usuário (true) ou é a estimativa (false). */
export function fechamentoInformado(c: CartaoDias): boolean {
  return !!c.dia_fechamento
}

/** Mês (dia 1) da fatura em que cai a 1ª parcela de uma compra feita nessa data. */
export function mesDaFatura(c: CartaoDias, dataCompra: Date): Date {
  const fecha = diaFechamento(c)
  const base = new Date(dataCompra.getFullYear(), dataCompra.getMonth(), 1)
  if (!fecha || !c.dia_vencimento) return base
  const ultimoDia = new Date(dataCompra.getFullYear(), dataCompra.getMonth() + 1, 0).getDate()
  const fechaNoMes = Math.min(fecha, ultimoDia)
  // Mês em que a fatura dessa compra fecha
  const mesFecha = dataCompra.getDate() >= fechaNoMes ? 1 : 0
  // Vencimento antes (ou no dia) do fechamento: a fatura vence no mês seguinte ao fechamento
  const venceDepois = c.dia_vencimento <= fecha ? 1 : 0
  return new Date(base.getFullYear(), base.getMonth() + mesFecha + venceDepois, 1)
}

/** "YYYY-MM-DD" → Date local. */
export function dataLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}
