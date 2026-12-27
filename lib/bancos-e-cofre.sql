-- ============================================================
-- LEMBREI VOCE - Bancos, cofre e entradas/saídas fixas
-- Rode uma vez no SQL Editor do Supabase (pode rodar de novo sem problema).
-- Não apaga nada do que já existe.
-- ============================================================

-- Bancos onde você tem conta (Nubank, C6...). O saldo não fica guardado aqui:
-- ele é a soma das movimentações, assim nunca sai do lugar.
create table if not exists public.bancos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  cor text not null default '#7c3aed',
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);

-- Entradas e saídas que se repetem todo mês (salário, débito automático).
-- No dia, o site pergunta se caiu; ultimo_mes guarda o último mês resolvido.
create table if not exists public.fixos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  banco_id uuid not null references public.bancos(id) on delete cascade,
  tipo text not null check (tipo in ('entrada', 'saida')),
  descricao text not null,
  valor numeric(12, 2) not null check (valor > 0),
  dia integer not null check (dia between 1 and 31),
  ativo boolean not null default true,
  ultimo_mes text,
  created_at timestamptz not null default now()
);

-- Extrato: tudo que entra, sai, vai para o cofre ou volta dele.
create table if not exists public.movimentacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  banco_id uuid not null references public.bancos(id) on delete cascade,
  tipo text not null check (tipo in (
    'entrada', 'saida', 'guardar', 'resgatar',
    'ajuste', 'ajuste_cofre', 'transf_saida', 'transf_entrada'
  )),
  valor numeric(12, 2) not null,
  descricao text not null default '',
  data date not null default current_date,
  fixo_id uuid references public.fixos(id) on delete set null,
  conta_id uuid references public.contas(id) on delete set null,
  mes_ref text,
  grupo uuid,
  created_at timestamptz not null default now()
);

create index if not exists movimentacoes_user_data on public.movimentacoes (user_id, data desc);
create index if not exists fixos_user on public.fixos (user_id);
create index if not exists bancos_user on public.bancos (user_id);
-- Um fixo só pode ser lançado uma vez por mês
create unique index if not exists movimentacoes_fixo_mes
  on public.movimentacoes (fixo_id, mes_ref) where fixo_id is not null;

-- Cada um só vê e mexe no que é seu
alter table public.bancos enable row level security;
alter table public.fixos enable row level security;
alter table public.movimentacoes enable row level security;

drop policy if exists "bancos: own data" on public.bancos;
create policy "bancos: own data" on public.bancos for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "fixos: own data" on public.fixos;
create policy "fixos: own data" on public.fixos for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "movimentacoes: own data" on public.movimentacoes;
create policy "movimentacoes: own data" on public.movimentacoes for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update, delete on public.bancos, public.fixos, public.movimentacoes to authenticated;
revoke all on public.bancos, public.fixos, public.movimentacoes from anon;

-- Conferência: deve listar as 3 tabelas com rowsecurity = true
select tablename, rowsecurity from pg_tables
where schemaname = 'public' and tablename in ('bancos', 'fixos', 'movimentacoes');
