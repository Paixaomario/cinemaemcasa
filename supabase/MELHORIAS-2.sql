-- MELHORIAS-2: foto + preferências por perfil, registro de erros do player.
-- Só CRIA coisas novas (não altera nenhuma tabela do catálogo). Pode rodar mais de uma vez.
-- Rode DEPOIS de TUDO-EM-UM.sql e MELHORIAS.sql.

-- 1) Foto e preferências em cada perfil (tabela perfis_assistindo, criada por nós)
alter table public.perfis_assistindo add column if not exists foto text;
alter table public.perfis_assistindo add column if not exists maturidade text not null default 'adulto';       -- 'adulto' | 'adolescente'
alter table public.perfis_assistindo add column if not exists idioma_legenda text not null default 'off';     -- 'off' | 'pt' | 'en' | 'es'
alter table public.perfis_assistindo add column if not exists idioma_audio text not null default 'auto';      -- 'auto' | 'pt' | 'en' | 'es'
alter table public.perfis_assistindo add column if not exists autoplay boolean not null default true;

-- 2) (Histórico de buscas fica guardado no próprio aparelho — não usa o banco, economiza o plano grátis.)

-- 3) Erros do player (para o administrador ver o que está falhando)
create table if not exists public.erros_player (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  content_id text,
  tipo text not null,
  detalhe text,
  aparelho text,
  criado_em timestamptz not null default now()
);
create index if not exists idx_erros_player on public.erros_player (criado_em desc);
alter table public.erros_player enable row level security;
drop policy if exists "erros: inserir logado" on public.erros_player;
create policy "erros: inserir logado" on public.erros_player for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "erros: admin le" on public.erros_player;
create policy "erros: admin le" on public.erros_player for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
drop policy if exists "erros: admin apaga" on public.erros_player;
create policy "erros: admin apaga" on public.erros_player for delete to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
grant select, insert, delete on public.erros_player to authenticated;

-- Limpeza: apaga erros com mais de 30 dias (rodada quando o admin abre a tela de erros)
create or replace function public.limpar_erros_antigos() returns void
language sql security definer set search_path = public as $$
  delete from public.erros_player where criado_em < now() - interval '30 days';
$$;
grant execute on function public.limpar_erros_antigos() to authenticated;

notify pgrst, 'reload schema';
