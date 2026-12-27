'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { mesBaseCompra, mesInicioAtual, mesesEntre, totalNoMes } from '@/lib/parcelas'
import type { Compra } from '@/lib/types'

export type CompraInput = Omit<Compra, 'id' | 'conta_id' | 'user_id' | 'created_at' | 'mes_inicio' | 'data_compra'> & {
  /** Mês (YYYY-MM-01) da fatura em que parcela_atual cai. Sem ele, o mês atual. */
  mes_inicio?: string
  data_compra?: string | null
}

type CompraUpdate = Partial<Pick<Compra, 'descricao' | 'valor' | 'parcela_atual' | 'total_parcelas'>>

// Enquanto o banco não tiver a coluna mes_inicio (ver lib/atualizar-banco.sql),
// o app continua funcionando sem ela.
function faltaColunaMesInicio(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === 'PGRST204' || /mes_inicio/.test(error.message ?? ''))
}

export function useCompras() {
  const [compras, setCompras] = useState<Compra[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchCompras = useCallback(async () => {
    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('compras')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) {
      setError(error.message)
    } else {
      setCompras((data ?? []).map((c) => ({ ...c, valor: Number(c.valor) })))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchCompras()
  }, [fetchCompras])

  const getComprasByContaId = (contaId: string) =>
    compras.filter((c) => c.conta_id === contaId)

  /** Total da fatura deste mês para o banco (só parcelas em andamento). */
  const getTotalByContaId = (contaId: string) => totalNoMes(getComprasByContaId(contaId))

  /** Total de todas as parcelas que caem neste mês. */
  const totalGeral = totalNoMes(compras)

  const inserir = async (linhas: (CompraInput & { conta_id: string })[]) => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Não autenticado' }

    const completas = linhas.map((c) => ({ ...c, user_id: user.id, mes_inicio: c.mes_inicio ?? mesInicioAtual() }))
    let { error } = await supabase.from('compras').insert(completas)

    // Coluna data_compra ainda não criada (lib/fechamento-fatura.sql): salva sem ela
    if (error && /data_compra/.test(error.message ?? '')) {
      ;({ error } = await supabase
        .from('compras')
        .insert(completas.map(({ data_compra: _, ...c }) => c)))
    }

    if (faltaColunaMesInicio(error)) {
      ;({ error } = await supabase
        .from('compras')
        .insert(linhas.map(({ mes_inicio: _m, data_compra: _d, ...c }) => ({ ...c, user_id: user.id }))))
    }

    if (!error) await fetchCompras()
    return { error: error?.message ?? null }
  }

  const addCompra = (contaId: string, compra: CompraInput) =>
    inserir([{ ...compra, conta_id: contaId }])

  const addCompras = (contaId: string, comprasList: CompraInput[]) =>
    inserir(comprasList.map((c) => ({ ...c, conta_id: contaId })))

  const deleteCompra = async (id: string) => {
    const supabase = createClient()
    const { error } = await supabase.from('compras').delete().eq('id', id)
    if (!error) await fetchCompras()
    return { error: error?.message ?? null }
  }

  /** parcela_atual recebida aqui é a parcela do mês atual, como o usuário vê. */
  const atualizarCompra = async (id: string, dados: CompraUpdate) => {
    const supabase = createClient()
    let { error } = await supabase
      .from('compras')
      .update(dados.parcela_atual != null ? { ...dados, mes_inicio: mesInicioAtual() } : dados)
      .eq('id', id)

    if (faltaColunaMesInicio(error)) {
      // Sem a coluna, a parcela é contada a partir da data de criação da compra:
      // guarda o número equivalente àquele mês para o cálculo continuar certo.
      const original = compras.find((c) => c.id === id)
      const ajustado = { ...dados }
      if (original && dados.parcela_atual != null) {
        ajustado.parcela_atual =
          dados.parcela_atual - mesesEntre(mesBaseCompra({ ...original, mes_inicio: null }), new Date())
      }
      ;({ error } = await supabase.from('compras').update(ajustado).eq('id', id))
    }

    if (!error) await fetchCompras()
    return { error: error?.message ?? null }
  }

  return {
    compras,
    loading,
    error,
    addCompra,
    addCompras,
    deleteCompra,
    atualizarCompra,
    getComprasByContaId,
    getTotalByContaId,
    totalGeral,
    refetch: fetchCompras,
  }
}
