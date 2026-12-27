'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { getMesReferencia } from '@/lib/utils'
import { dataDoFixo, hojeISO, saldosPorBanco, somaSaldos } from '@/lib/carteira'
import type { Banco, Fixo, Movimentacao, TipoMovimento } from '@/lib/types'

type Resultado = { error: string | null }

export type NovoMovimento = {
  banco_id: string
  tipo: TipoMovimento
  valor: number
  descricao?: string
  data?: string
  conta_id?: string | null
  mes_ref?: string | null
}

export type NovoFixo = Pick<Fixo, 'banco_id' | 'tipo' | 'descricao' | 'valor' | 'dia'>

export type BancoInicial = {
  nome: string
  cor: string
  saldo: number
  cofre: number
}

/** Tabela ainda não criada no Supabase (o SQL de bancos-e-cofre não foi rodado). */
function faltaTabela(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    /could not find the table|does not exist/i.test(error.message ?? '')
  )
}

function msg(error: { message?: string } | null): string | null {
  return error ? error.message ?? 'Erro desconhecido' : null
}

export function useCarteira() {
  const [bancos, setBancos] = useState<Banco[]>([])
  const [movimentacoes, setMovimentacoes] = useState<Movimentacao[]>([])
  const [fixos, setFixos] = useState<Fixo[]>([])
  const [loading, setLoading] = useState(true)
  const [semTabelas, setSemTabelas] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setLoading(true)
    const supabase = createClient()
    const [b, m, f] = await Promise.all([
      supabase.from('bancos').select('*').order('ordem').order('created_at'),
      supabase
        .from('movimentacoes')
        .select('*')
        .order('data', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('fixos').select('*').order('dia'),
    ])

    const primeiroErro = b.error ?? m.error ?? f.error
    if (faltaTabela(primeiroErro)) {
      setSemTabelas(true)
    } else if (primeiroErro) {
      setErro(primeiroErro.message)
    } else {
      setSemTabelas(false)
      setErro(null)
      setBancos(b.data ?? [])
      setMovimentacoes((m.data ?? []).map((x) => ({ ...x, valor: Number(x.valor) })))
      setFixos((f.data ?? []).map((x) => ({ ...x, valor: Number(x.valor) })))
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    carregar()
  }, [carregar])

  const saldos = useMemo(() => saldosPorBanco(bancos, movimentacoes), [bancos, movimentacoes])
  const total = useMemo(() => somaSaldos(saldos), [saldos])

  // ─── Bancos ──────────────────────────────────────────────────────────────

  const criarBanco = async (dados: BancoInicial): Promise<Resultado> => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('bancos')
      .insert({ nome: dados.nome, cor: dados.cor, ordem: bancos.length })
      .select()
      .single()
    if (error || !data) return { error: msg(error) }

    const iniciais = []
    if (dados.saldo !== 0)
      iniciais.push({ banco_id: data.id, tipo: 'ajuste', valor: dados.saldo, descricao: 'Saldo inicial' })
    if (dados.cofre !== 0)
      iniciais.push({ banco_id: data.id, tipo: 'ajuste_cofre', valor: dados.cofre, descricao: 'Cofre inicial' })
    if (iniciais.length) {
      const { error: e2 } = await supabase.from('movimentacoes').insert(iniciais)
      if (e2) return { error: msg(e2) }
    }
    await carregar(true)
    return { error: null }
  }

  /** Primeiro acesso: cria os bancos com saldo e cofre e, se houver, as entradas fixas. */
  const configurarInicio = async (
    lista: BancoInicial[],
    fixosIniciais: (Omit<NovoFixo, 'banco_id'> & { bancoIndex: number })[]
  ): Promise<Resultado> => {
    const supabase = createClient()
    const { data, error } = await supabase
      .from('bancos')
      .insert(lista.map((b, i) => ({ nome: b.nome, cor: b.cor, ordem: i })))
      .select()
    if (error || !data) return { error: msg(error) }

    const porOrdem = [...data].sort((a, b) => a.ordem - b.ordem)
    const iniciais = lista.flatMap((b, i) => {
      const id = porOrdem[i].id
      const out = []
      if (b.saldo !== 0) out.push({ banco_id: id, tipo: 'ajuste', valor: b.saldo, descricao: 'Saldo inicial' })
      if (b.cofre !== 0) out.push({ banco_id: id, tipo: 'ajuste_cofre', valor: b.cofre, descricao: 'Cofre inicial' })
      return out
    })
    // Daqui em diante os bancos já existem: se algo falhar, recarrega mesmo assim
    // (senão o primeiro acesso aparece de novo e criaria bancos repetidos)
    if (iniciais.length) {
      const { error: e2 } = await supabase.from('movimentacoes').insert(iniciais)
      if (e2) {
        await carregar(true)
        return { error: msg(e2) }
      }
    }

    if (fixosIniciais.length) {
      const { error: e3 } = await supabase.from('fixos').insert(
        fixosIniciais.map(({ bancoIndex, ...f }) => ({ ...f, banco_id: porOrdem[bancoIndex].id }))
      )
      if (e3) {
        await carregar(true)
        return { error: msg(e3) }
      }
    }
    await carregar(true)
    return { error: null }
  }

  const atualizarBanco = async (id: string, dados: Partial<Pick<Banco, 'nome' | 'cor' | 'ordem'>>): Promise<Resultado> => {
    const { error } = await createClient().from('bancos').update(dados).eq('id', id)
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  const excluirBanco = async (id: string): Promise<Resultado> => {
    const { error } = await createClient().from('bancos').delete().eq('id', id)
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  /** Deixa o saldo (ou o cofre) igual ao que o app do banco mostra. */
  const ajustarSaldo = async (bancoId: string, onde: 'conta' | 'cofre', valorReal: number): Promise<Resultado> => {
    const atual = saldos[bancoId]?.[onde] ?? 0
    const diferenca = Math.round((valorReal - atual) * 100) / 100
    if (diferenca === 0) return { error: null }
    return lancar({
      banco_id: bancoId,
      tipo: onde === 'conta' ? 'ajuste' : 'ajuste_cofre',
      valor: diferenca,
      descricao: onde === 'conta' ? 'Ajuste de saldo' : 'Ajuste do cofre',
    })
  }

  // ─── Movimentações ───────────────────────────────────────────────────────

  const lancar = async (mov: NovoMovimento): Promise<Resultado> => {
    const { error } = await createClient()
      .from('movimentacoes')
      .insert({ ...mov, descricao: mov.descricao?.trim() ?? '', data: mov.data ?? hojeISO() })
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  const transferir = async (params: {
    de: string
    para: string
    valor: number
    descricao?: string
    data?: string
  }): Promise<Resultado> => {
    const grupo = crypto.randomUUID()
    const data = params.data ?? hojeISO()
    const nomeDe = bancos.find((b) => b.id === params.de)?.nome ?? ''
    const nomePara = bancos.find((b) => b.id === params.para)?.nome ?? ''
    const extra = params.descricao?.trim()
    const { error } = await createClient()
      .from('movimentacoes')
      .insert([
        {
          banco_id: params.de,
          tipo: 'transf_saida',
          valor: params.valor,
          data,
          grupo,
          descricao: extra || `Para ${nomePara}`,
        },
        {
          banco_id: params.para,
          tipo: 'transf_entrada',
          valor: params.valor,
          data,
          grupo,
          descricao: extra || `De ${nomeDe}`,
        },
      ])
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  /** Apaga a movimentação (e a outra ponta, se for transferência). */
  const excluirMovimento = async (mov: Movimentacao): Promise<Resultado> => {
    const supabase = createClient()
    const { error } = mov.grupo
      ? await supabase.from('movimentacoes').delete().eq('grupo', mov.grupo)
      : await supabase.from('movimentacoes').delete().eq('id', mov.id)
    if (error) return { error: msg(error) }

    // Se era um fixo do mês, ele volta a aparecer para confirmar
    if (mov.fixo_id && mov.mes_ref) {
      const fixo = fixos.find((f) => f.id === mov.fixo_id)
      if (fixo && fixo.ultimo_mes === mov.mes_ref) {
        await supabase.from('fixos').update({ ultimo_mes: null }).eq('id', fixo.id)
      }
    }
    await carregar(true)
    return { error: null }
  }

  // ─── Fixos ───────────────────────────────────────────────────────────────

  const criarFixo = async (dados: NovoFixo): Promise<Resultado> => {
    const { error } = await createClient().from('fixos').insert(dados)
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  const atualizarFixo = async (
    id: string,
    dados: Partial<Pick<Fixo, 'banco_id' | 'tipo' | 'descricao' | 'valor' | 'dia' | 'ativo'>>
  ): Promise<Resultado> => {
    const { error } = await createClient().from('fixos').update(dados).eq('id', id)
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  const excluirFixo = async (id: string): Promise<Resultado> => {
    const { error } = await createClient().from('fixos').delete().eq('id', id)
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  /** "Caiu": lança o fixo deste mês no extrato (com o valor que realmente veio). */
  const confirmarFixo = async (
    fixo: Fixo,
    ajustes?: { valor?: number; banco_id?: string }
  ): Promise<Resultado> => {
    const mes = getMesReferencia()
    const supabase = createClient()
    const { error } = await supabase.from('movimentacoes').insert({
      banco_id: ajustes?.banco_id ?? fixo.banco_id,
      tipo: fixo.tipo,
      valor: ajustes?.valor ?? fixo.valor,
      descricao: fixo.descricao,
      data: dataDoFixo(fixo, mes) <= hojeISO() ? dataDoFixo(fixo, mes) : hojeISO(),
      fixo_id: fixo.id,
      mes_ref: mes,
    })
    // 23505 = já lançado neste mês (outra aba, clique duplo): só marca como resolvido
    if (error && error.code !== '23505') return { error: msg(error) }
    const { error: e2 } = await supabase.from('fixos').update({ ultimo_mes: mes }).eq('id', fixo.id)
    await carregar(true)
    return { error: msg(e2) }
  }

  /** "Não veio este mês": tira da lista sem mexer no saldo. */
  const pularFixo = async (fixo: Fixo): Promise<Resultado> => {
    const { error } = await createClient()
      .from('fixos')
      .update({ ultimo_mes: getMesReferencia() })
      .eq('id', fixo.id)
    if (!error) await carregar(true)
    return { error: msg(error) }
  }

  return {
    bancos,
    movimentacoes,
    fixos,
    saldos,
    total,
    loading,
    semTabelas,
    erro,
    refetch: carregar,
    criarBanco,
    configurarInicio,
    atualizarBanco,
    excluirBanco,
    ajustarSaldo,
    lancar,
    transferir,
    excluirMovimento,
    criarFixo,
    atualizarFixo,
    excluirFixo,
    confirmarFixo,
    pularFixo,
  }
}
