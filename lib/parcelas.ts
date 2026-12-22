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
