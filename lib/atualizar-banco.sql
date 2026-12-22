-- Atualiza o banco do Lembrei Você. Faz duas coisas:
--   1. Liga a proteção por usuário (RLS): cada pessoa só vê os próprios dados.
--   2. Cria a coluna compras.mes_inicio, usada para as parcelas avançarem sozinhas.
-- Rodar no Supabase: SQL Editor > New query > colar tudo > Run.
-- Pode rodar mais de uma vez sem problema.

-- 2. Mês em que a "parcela atual" foi informada
alter table public.compras add column if not exists mes_inicio date;
update public.compras
  set mes_inicio = date_trunc('month', created_at)::date
  where mes_inicio is null;
alter table public.compras
  alter column mes_inicio set default date_trunc('month', now())::date;

-- 1. Proteção por usuário
-- Remove TODAS as regras (policies) existentes nessas tabelas, inclusive regras
-- antigas que liberavam leitura para qualquer um, e recria só as corretas abaixo.
do $$
declare pol record;
begin
  for pol in
    select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in ('profiles','contas','compras','salarios')
  loop
    execute format('drop policy if exists %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;


alter table public.profiles enable row level security;
alter table public.contas   enable row level security;
alter table public.compras  enable row level security;
alter table public.salarios enable row level security;

-- profiles
drop policy if exists "Usuários veem apenas seu próprio perfil" on public.profiles;
drop policy if exists "Usuários inserem apenas seu próprio perfil" on public.profiles;
drop policy if exists "Usuários atualizam apenas seu próprio perfil" on public.profiles;
create policy "Usuários veem apenas seu próprio perfil" on public.profiles
  for select using (auth.uid() = user_id);
create policy "Usuários inserem apenas seu próprio perfil" on public.profiles
  for insert with check (auth.uid() = user_id);
create policy "Usuários atualizam apenas seu próprio perfil" on public.profiles
  for update using (auth.uid() = user_id);

-- contas
drop policy if exists "Usuários veem apenas suas próprias contas" on public.contas;
drop policy if exists "Usuários inserem apenas suas próprias contas" on public.contas;
drop policy if exists "Usuários atualizam apenas suas próprias contas" on public.contas;
drop policy if exists "Usuários deletam apenas suas próprias contas" on public.contas;
create policy "Usuários veem apenas suas próprias contas" on public.contas
  for select using (auth.uid() = user_id);
create policy "Usuários inserem apenas suas próprias contas" on public.contas
  for insert with check (auth.uid() = user_id);
create policy "Usuários atualizam apenas suas próprias contas" on public.contas
  for update using (auth.uid() = user_id);
create policy "Usuários deletam apenas suas próprias contas" on public.contas
  for delete using (auth.uid() = user_id);

-- compras
drop policy if exists "compras: own data" on public.compras;
create policy "compras: own data" on public.compras
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- salarios
drop policy if exists "Usuários veem apenas seus próprios salários" on public.salarios;
drop policy if exists "Usuários inserem apenas seus próprios salários" on public.salarios;
drop policy if exists "Usuários atualizam apenas seus próprios salários" on public.salarios;
drop policy if exists "Usuários deletam apenas seus próprios salários" on public.salarios;
create policy "Usuários veem apenas seus próprios salários" on public.salarios
  for select using (auth.uid() = user_id);
create policy "Usuários inserem apenas seus próprios salários" on public.salarios
  for insert with check (auth.uid() = user_id);
create policy "Usuários atualizam apenas seus próprios salários" on public.salarios
  for update using (auth.uid() = user_id);
create policy "Usuários deletam apenas seus próprios salários" on public.salarios
  for delete using (auth.uid() = user_id);

-- Conferência: devem aparecer só as regras criadas acima (todas com auth.uid() = user_id)
select tablename, policyname, cmd, roles, qual
from pg_policies
where schemaname = 'public' and tablename in ('profiles','contas','compras','salarios')
order by tablename, cmd;
