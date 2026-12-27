'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import type { Conta } from '@/lib/types'

type DadosConta = Pick<Conta, 'nome_banco' | 'categoria' | 'dia_vencimento' | 'dia_fechamento'>

// Enquanto a coluna dia_fechamento não existir no banco (lib/fechamento-fatura.sql),
// salva o resto sem ela.
function faltaColunaFechamento(error: { code?: string; message?: string } | null): boolean {
  return !!error && /dia_fechamento/.test(error.message ?? '')
}
function semFechamento<T extends Partial<DadosConta>>(d: T): Omit<T, 'dia_fechamento'> {
  const { dia_fechamento: _, ...resto } = d
  return resto
}

export function useContas() {
  const [contas, setContas] = useState<Conta[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchContas = useCallback(async () => {
    setLoading(true)
    const supabase = createClient()
    const { data, error } = await supabase
      .from('contas')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setError(error.message)
    } else {
      setContas(data ?? [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchContas()
  }, [fetchContas])

  const adicionarConta = async (conta: DadosConta) => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Não autenticado', data: null }

    let { data, error } = await supabase
      .from('contas')
      .insert({ ...conta, user_id: user.id })
      .select()
      .single()
    if (faltaColunaFechamento(error)) {
      ;({ data, error } = await supabase
        .from('contas')
        .insert({ ...semFechamento(conta), user_id: user.id })
        .select()
        .single())
    }

    if (!error) await fetchContas()
    return { error: error?.message ?? null, data: data as Conta | null }
  }

  const deletarConta = async (id: string) => {
    const supabase = createClient()
    const { error } = await supabase.from('contas').delete().eq('id', id)
    if (!error) await fetchContas()
    return { error: error?.message ?? null }
  }

  const atualizarConta = async (id: string, dados: Partial<DadosConta>) => {
    const supabase = createClient()
    let { error } = await supabase.from('contas').update(dados).eq('id', id)
    if (faltaColunaFechamento(error)) {
      ;({ error } = await supabase.from('contas').update(semFechamento(dados)).eq('id', id))
    }
    if (!error) await fetchContas()
    return { error: error?.message ?? null }
  }

  return { contas, loading, error, adicionarConta, deletarConta, atualizarConta, refetch: fetchContas }
}
