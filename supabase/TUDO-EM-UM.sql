-- ============================================================
-- CINEMA EM CASA — SQL ÚNICO para o projeto CORRETO do Supabase
-- Só cria tabelas/funções NOVAS. Não altera nenhuma tabela existente.
-- Pode rodar mais de uma vez sem problema. Cole tudo no SQL Editor.
-- ============================================================

-- 1) Quem está assistindo? (perfis por conta)
create table if not exists public.perfis_assistindo (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nome text not null check (char_length(nome) between 1 and 20),
  avatar text not null default 'azul',
  infantil boolean not null default false,
  pin_hash text,
  criado_em timestamptz not null default now()
);
create index if not exists idx_perfis_assistindo_user on public.perfis_assistindo (user_id);
alter table public.perfis_assistindo enable row level security;
drop policy if exists "perfis: ler os proprios" on public.perfis_assistindo;
create policy "perfis: ler os proprios" on public.perfis_assistindo for select using (auth.uid() = user_id);
drop policy if exists "perfis: criar os proprios" on public.perfis_assistindo;
create policy "perfis: criar os proprios" on public.perfis_assistindo for insert with check (auth.uid() = user_id);
drop policy if exists "perfis: editar os proprios" on public.perfis_assistindo;
create policy "perfis: editar os proprios" on public.perfis_assistindo for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "perfis: apagar os proprios" on public.perfis_assistindo;
create policy "perfis: apagar os proprios" on public.perfis_assistindo for delete using (auth.uid() = user_id);

-- 2) Seções programadas (opcional; a Home já respeita data/hora da tabela home_sections)
create table if not exists public.secoes_programadas (
  id uuid primary key default gen_random_uuid(),
  chave text not null,
  exibir_de timestamptz,
  exibir_ate timestamptz,
  destaque text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
alter table public.secoes_programadas enable row level security;
drop policy if exists "leitura publica secoes_programadas" on public.secoes_programadas;
create policy "leitura publica secoes_programadas" on public.secoes_programadas for select using (true);
drop policy if exists "admin gerencia secoes_programadas" on public.secoes_programadas;
create policy "admin gerencia secoes_programadas" on public.secoes_programadas for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- 3) Continuar assistindo (progresso por usuário)
create table if not exists public.user_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_id text not null,
  content_type text,
  watched_time integer not null default 0,
  duration integer,
  last_watched timestamptz not null default now(),
  unique (user_id, content_id)
);
create index if not exists idx_user_progress_user on public.user_progress (user_id, last_watched desc);
alter table public.user_progress enable row level security;
drop policy if exists "progresso: dono" on public.user_progress;
create policy "progresso: dono" on public.user_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4) Avaliações (curtir / não curtir)
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_id varchar not null,
  content_type varchar,
  rating integer,
  review text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, content_id)
);
alter table public.ratings enable row level security;
drop policy if exists "ratings: dono" on public.ratings;
create policy "ratings: dono" on public.ratings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 5) Estatísticas "mais assistidos" (somente admin)
create or replace function public.estatisticas_assistidos(dias int default 30)
returns table(content_id text, content_type text, pessoas bigint, ultima timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then
    raise exception 'acesso negado';
  end if;
  return query
    select up.content_id, up.content_type, count(distinct up.user_id), max(up.last_watched)
    from user_progress up
    where up.last_watched > now() - make_interval(days => dias)
    group by up.content_id, up.content_type
    order by 3 desc, 4 desc
    limit 30;
end $$;
revoke all on function public.estatisticas_assistidos(int) from public, anon;
grant execute on function public.estatisticas_assistidos(int) to authenticated;

-- 6) Permissões da API e recarga do cache
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfis_assistindo, public.user_progress, public.ratings to authenticated;
grant select on public.secoes_programadas to anon, authenticated;
grant insert, update, delete on public.secoes_programadas to authenticated;
notify pgrst, 'reload schema';
