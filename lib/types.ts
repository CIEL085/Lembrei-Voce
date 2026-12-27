export type CategoriaType =
  | 'Cartão'
  | 'Financiamento'
  | 'Empréstimo'
  | 'Assinatura'
  | 'Outro'

export interface Profile {
  id: string
  user_id: string
  nome: string
  telefone: string | null
  whatsapp: string | null
  cpf: string | null
  data_nascimento: string | null
  avatar_url: string | null
  notif_whatsapp: boolean
  created_at: string
}

export interface Conta {
  id: string
  user_id: string
  nome_banco: string
  categoria: CategoriaType
  dia_vencimento: number | null
  /** Dia em que a fatura fecha: compras a partir dele vão para a fatura seguinte. */
  dia_fechamento?: number | null
  created_at: string
}

export interface Compra {
  id: string
  conta_id: string
  user_id: string
  descricao: string
  valor: number
  parcela_atual: number
  total_parcelas: number
  /** Mês (YYYY-MM-01) em que parcela_atual foi informada. Nulo em compras antigas. */
  mes_inicio?: string | null
  /** Dia em que a compra foi feita (YYYY-MM-DD). Nulo em compras antigas. */
  data_compra?: string | null
  created_at: string
}

export interface Salario {
  id: string
  user_id: string
  valor: number
  mes_referencia: string
  created_at: string
}

export interface ResumoFinanceiro {
  salario: number
  totalContas: number
  saldoDisponivel: number
  percentualComprometido: number
}

export type TipoMovimento =
  | 'entrada'
  | 'saida'
  | 'guardar'
  | 'resgatar'
  | 'ajuste'
  | 'ajuste_cofre'
  | 'transf_saida'
  | 'transf_entrada'

/** Banco onde o usuário tem conta (Nubank, C6...). O saldo vem das movimentações. */
export interface Banco {
  id: string
  user_id: string
  nome: string
  cor: string
  ordem: number
  created_at: string
}

/** Entrada ou saída que se repete todo mês no mesmo dia. */
export interface Fixo {
  id: string
  user_id: string
  banco_id: string
  tipo: 'entrada' | 'saida'
  descricao: string
  valor: number
  dia: number
  ativo: boolean
  /** Último mês (YYYY-MM) em que o fixo foi confirmado ou pulado. */
  ultimo_mes: string | null
  created_at: string
}

export interface Movimentacao {
  id: string
  user_id: string
  banco_id: string
  tipo: TipoMovimento
  valor: number
  descricao: string
  /** YYYY-MM-DD */
  data: string
  fixo_id: string | null
  conta_id: string | null
  mes_ref: string | null
  grupo: string | null
  created_at: string
}
