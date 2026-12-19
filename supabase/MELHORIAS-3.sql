-- MELHORIAS-3: editar títulos (admin), pedidos de títulos, marcas de abertura, limite de tempo por perfil.
-- Só ADICIONA coisas (regras novas e tabelas novas). Não altera colunas das tabelas do catálogo.
-- Pode rodar mais de uma vez. Rode DEPOIS de MELHORIAS-2.sql.

-- 1) Admin pode EDITAR filmes e séries pelo painel (regra nova de UPDATE só para admin)
drop policy if exists "cinema_admin_update" on public.cinema;
create policy "cinema_admin_update" on public.cinema for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
drop policy if exists "series_admin_update" on public.series;
create policy "series_admin_update" on public.series for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
grant update on public.cinema to authenticated;
grant update on public.series to authenticated;

-- 2) Pedidos de títulos
create table if not exists public.pedidos_titulo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null,
  tipo text not null default 'filme',          -- 'filme' | 'serie'
  obs text,
  status text not null default 'pendente',     -- 'pendente' | 'atendido' | 'recusado'
  criado_em timestamptz not null default now()
);
create index if not exists idx_pedidos_titulo on public.pedidos_titulo (criado_em desc);
alter table public.pedidos_titulo enable row level security;
drop policy if exists "pedidos: dono" on public.pedidos_titulo;
create policy "pedidos: dono" on public.pedidos_titulo for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id and status = 'pendente');
drop policy if exists "pedidos: admin le" on public.pedidos_titulo;
create policy "pedidos: admin le" on public.pedidos_titulo for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
drop policy if exists "pedidos: admin atualiza" on public.pedidos_titulo;
create policy "pedidos: admin atualiza" on public.pedidos_titulo for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
drop policy if exists "pedidos: admin apaga" on public.pedidos_titulo;
create policy "pedidos: admin apaga" on public.pedidos_titulo for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
grant select, insert, update, delete on public.pedidos_titulo to authenticated;

-- 3) Marcas da abertura por série (segundos). O botão "Pular abertura" usa estes tempos.
create table if not exists public.marcas_abertura (
  serie_id bigint primary key,
  inicio integer not null default 0,
  fim integer not null,
  atualizado_em timestamptz not null default now()
);
alter table public.marcas_abertura enable row level security;
drop policy if exists "abertura: todos leem" on public.marcas_abertura;
create policy "abertura: todos leem" on public.marcas_abertura for select to authenticated using (true);
drop policy if exists "abertura: admin escreve" on public.marcas_abertura;
create policy "abertura: admin escreve" on public.marcas_abertura for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
grant select, insert, update, delete on public.marcas_abertura to authenticated;

-- 4) Limite diário de tela (minutos) por perfil — usado em perfis infantis
alter table public.perfis_assistindo add column if not exists limite_minutos integer;

notify pgrst, 'reload schema';
