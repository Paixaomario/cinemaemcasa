-- ============================================================
-- CINEMA EM CASA — SQL das melhorias (rode DEPOIS do TUDO-EM-UM.sql)
-- Só cria/ajusta tabelas e funções NOVAS. Pode rodar mais de uma vez.
-- ============================================================

-- 1) Continuar assistindo POR PERFIL (tabela user_progress é nossa)
alter table public.user_progress add column if not exists perfil_id text not null default 'conta';
alter table public.user_progress drop constraint if exists user_progress_user_id_content_id_key;
create unique index if not exists ux_user_progress_perfil on public.user_progress (user_id, perfil_id, content_id);

-- 2) Minha Lista POR PERFIL (a tabela favorites antiga não é alterada;
--    os favoritos antigos são copiados para o 1º perfil que abrir a lista)
create table if not exists public.lista_perfil (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  perfil_id text not null,
  content_id bigint not null,
  content_type text not null default 'movie',
  created_at timestamptz not null default now(),
  unique (perfil_id, content_id, content_type)
);
create index if not exists idx_lista_perfil_user on public.lista_perfil (user_id, perfil_id, created_at desc);
alter table public.lista_perfil enable row level security;
drop policy if exists "lista_perfil: dono" on public.lista_perfil;
create policy "lista_perfil: dono" on public.lista_perfil for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3) Login da TV por QR code (a TV não precisa digitar e-mail e senha)
create table if not exists public.vinculos_tv (
  codigo text primary key,
  token_hash text,
  criado_em timestamptz not null default now()
);
alter table public.vinculos_tv enable row level security; -- sem políticas: só as funções abaixo e o servidor acessam

create or replace function public.criar_codigo_tv() returns text
language plpgsql security definer set search_path = public as $$
declare novo text;
begin
  delete from vinculos_tv where criado_em < now() - interval '15 minutes';
  novo := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
  insert into vinculos_tv (codigo) values (novo);
  return novo;
end $$;

create or replace function public.resgatar_vinculo(p_codigo text) returns text
language plpgsql security definer set search_path = public as $$
declare h text;
begin
  select token_hash into h from vinculos_tv
    where codigo = upper(p_codigo) and token_hash is not null and criado_em > now() - interval '10 minutes';
  if h is not null then delete from vinculos_tv where codigo = upper(p_codigo); end if;
  return h;
end $$;
grant execute on function public.criar_codigo_tv() to anon, authenticated;
grant execute on function public.resgatar_vinculo(text) to anon, authenticated;

-- 4) Limite de telas simultâneas por conta
create table if not exists public.sessoes_aparelhos (
  user_id uuid not null references auth.users(id) on delete cascade,
  aparelho_id text not null,
  nome text,
  ultima_vez timestamptz not null default now(),
  primary key (user_id, aparelho_id)
);
alter table public.sessoes_aparelhos enable row level security;
drop policy if exists "aparelhos: dono le" on public.sessoes_aparelhos;
create policy "aparelhos: dono le" on public.sessoes_aparelhos for select using (auth.uid() = user_id);

create or replace function public.registrar_aparelho(p_aparelho text, p_nome text, p_limite int default 4)
returns boolean language plpgsql security definer set search_path = public as $$
declare ativos int; ja boolean;
begin
  if auth.uid() is null then return true; end if;
  select exists (select 1 from sessoes_aparelhos where user_id = auth.uid() and aparelho_id = p_aparelho
                 and ultima_vez > now() - interval '15 minutes') into ja;
  select count(*) into ativos from sessoes_aparelhos
    where user_id = auth.uid() and aparelho_id <> p_aparelho and ultima_vez > now() - interval '15 minutes';
  if not ja and ativos >= p_limite then return false; end if;
  insert into sessoes_aparelhos (user_id, aparelho_id, nome, ultima_vez)
    values (auth.uid(), p_aparelho, p_nome, now())
    on conflict (user_id, aparelho_id) do update set ultima_vez = now(), nome = excluded.nome;
  delete from sessoes_aparelhos where user_id = auth.uid() and ultima_vez < now() - interval '30 days';
  return true;
end $$;
grant execute on function public.registrar_aparelho(text, text, int) to authenticated;

-- 5) Importação em lote: permite que ADMINISTRADORES cadastrem filmes pelo painel
--    (cria uma política nova na tabela cinema; as colunas não são alteradas)
drop policy if exists "cinema_admin_insert" on public.cinema;
create policy "cinema_admin_insert" on public.cinema for insert
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- 6) Permissões e recarga do cache da API
grant select, insert, update, delete on public.lista_perfil to authenticated;
grant select on public.sessoes_aparelhos to authenticated;
notify pgrst, 'reload schema';
