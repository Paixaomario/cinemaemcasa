-- NOVA tabela "Quem está assistindo?" (não altera nenhuma tabela existente).
-- Vários perfis por conta, estilo Netflix. Rode no SQL Editor do Supabase.
create table if not exists public.perfis_assistindo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 20),
  avatar text not null default 'azul',
  infantil boolean not null default false,
  pin_hash text,                       -- PIN do perfil (guardado só como hash)
  criado_em timestamptz not null default now()
);

create index if not exists idx_perfis_assistindo_user on public.perfis_assistindo (user_id);

alter table public.perfis_assistindo enable row level security;

drop policy if exists "perfis: ler os proprios" on public.perfis_assistindo;
create policy "perfis: ler os proprios" on public.perfis_assistindo
  for select using (auth.uid() = user_id);

drop policy if exists "perfis: criar os proprios" on public.perfis_assistindo;
create policy "perfis: criar os proprios" on public.perfis_assistindo
  for insert with check (auth.uid() = user_id);

drop policy if exists "perfis: editar os proprios" on public.perfis_assistindo;
create policy "perfis: editar os proprios" on public.perfis_assistindo
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "perfis: apagar os proprios" on public.perfis_assistindo;
create policy "perfis: apagar os proprios" on public.perfis_assistindo
  for delete using (auth.uid() = user_id);
