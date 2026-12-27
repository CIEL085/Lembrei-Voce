-- ============================================================
-- LEMBREI VOCE - Schema completo e consolidado
-- Pronto para rodar em um projeto Supabase novo do zero.
-- Basta copiar e executar no SQL Editor do Supabase.
-- ============================================================

-- Habilitar extensão de UUID
create extension if not exists "uuid-ossp";

-- Tabela de perfis
create table if not exists profiles (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null unique,
  nome text not null,
  telefone text,
  whatsapp text,
  cpf text,
  data_nascimento text,
  avatar_url text,
  notif_whatsapp boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Tabela de contas (representa o banco/credor)
create table if not exists contas (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  nome_banco text not null,
  categoria text not null default 'Outro',
  dia_vencimento integer,
  -- compras a partir deste dia vão para a fatura seguinte
  dia_fechamento integer check (dia_fechamento between 1 and 31),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Tabela de compras (vinculadas a uma conta/banco)
create table if not exists compras (
  id uuid default gen_random_uuid() primary key,
  conta_id uuid references contas(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  descricao text not null,
  valor numeric(10,2) not null,
  parcela_atual integer not null default 1,
  total_parcelas integer not null default 1,
  -- mês em que parcela_atual foi informada; as parcelas avançam a partir dele
  mes_inicio date default date_trunc('month', now())::date,
  -- dia em que a compra foi feita
  data_compra date,
  created_at timestamptz default now()
);

-- Tabela de salários
create table if not exists salarios (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  valor numeric(12, 2) not null default 0,
  mes_referencia text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, mes_referencia)
);

-- Row Level Security (RLS)
alter table profiles enable row level security;
alter table contas enable row level security;
alter table compras enable row level security;
alter table salarios enable row level security;

-- Políticas para profiles
create policy "Usuários veem apenas seu próprio perfil"
  on profiles for select
  using (auth.uid() = user_id);

create policy "Usuários inserem apenas seu próprio perfil"
  on profiles for insert
  with check (auth.uid() = user_id);

create policy "Usuários atualizam apenas seu próprio perfil"
  on profiles for update
  using (auth.uid() = user_id);

-- Políticas para contas
create policy "Usuários veem apenas suas próprias contas"
  on contas for select
  using (auth.uid() = user_id);

create policy "Usuários inserem apenas suas próprias contas"
  on contas for insert
  with check (auth.uid() = user_id);

create policy "Usuários atualizam apenas suas próprias contas"
  on contas for update
  using (auth.uid() = user_id);

create policy "Usuários deletam apenas suas próprias contas"
  on contas for delete
  using (auth.uid() = user_id);

-- Políticas para compras
create policy "compras: own data" on compras
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Políticas para salários
create policy "Usuários veem apenas seus próprios salários"
  on salarios for select
  using (auth.uid() = user_id);

create policy "Usuários inserem apenas seus próprios salários"
  on salarios for insert
  with check (auth.uid() = user_id);

create policy "Usuários atualizam apenas seus próprios salários"
  on salarios for update
  using (auth.uid() = user_id);

create policy "Usuários deletam apenas seus próprios salários"
  on salarios for delete
  using (auth.uid() = user_id);

-- Trigger para criar perfil automaticamente ao registrar usuário
create or replace function public.handle_new_user()
returns trigger
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id, nome, whatsapp, telefone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', new.email),
    new.raw_user_meta_data->>'whatsapp',
    new.raw_user_meta_data->>'telefone'
  );
  return new;
end;
$$ language plpgsql;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Bancos, cofre e entradas/saídas fixas (o mesmo de lib/bancos-e-cofre.sql)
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
