-- ============================================================
-- LEMBREI VOCE - Dia de fechamento da fatura e data da compra
-- Rode uma vez no SQL Editor do Supabase (pode rodar de novo sem problema).
-- Não apaga nada.
-- ============================================================

-- Dia em que a fatura do cartão fecha: compras a partir desse dia
-- entram na fatura seguinte.
alter table public.contas add column if not exists dia_fechamento integer
  check (dia_fechamento between 1 and 31);

-- Dia em que a compra foi feita (para saber em qual fatura ela cai)
alter table public.compras add column if not exists data_compra date;

-- Conferência
select table_name, column_name from information_schema.columns
where table_schema = 'public'
  and ((table_name = 'contas' and column_name = 'dia_fechamento')
    or (table_name = 'compras' and column_name = 'data_compra'));
