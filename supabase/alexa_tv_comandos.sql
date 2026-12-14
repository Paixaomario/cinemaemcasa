-- ============================================================
-- Integração Alexa -> TV LG  |  tabela NOVA: alexa_tv_comandos
-- Não altera nenhuma tabela existente (cinema, series, episodios...).
-- Rode UMA vez no Supabase: SQL Editor -> New query -> Run.
-- ============================================================

create table if not exists public.alexa_tv_comandos (
  id          bigint generated always as identity primary key,
  titulo      text        not null,           -- nome exibido (ex: "Matrix" ou "Dark - T01E1")
  url         text,                           -- link do vídeo (Archive.org etc.)
  href        text,                           -- rota do app que abre o player (ex: /filmes/12/assistir)
  tipo        text,                           -- 'filme' | 'serie'
  created_at  timestamptz not null default now()
);

alter table public.alexa_tv_comandos enable row level security;

-- A TV (navegador, chave anon) precisa LER/escutar os comandos.
drop policy if exists "alexa_tv_comandos_leitura" on public.alexa_tv_comandos;
create policy "alexa_tv_comandos_leitura"
  on public.alexa_tv_comandos for select
  to anon, authenticated
  using (true);

-- INSERIR: a rota /api/alexa-tv grava usando a chave service_role
-- (variável SUPABASE_SERVICE_ROLE_KEY na Vercel), que ignora RLS —
-- por isso NÃO existe policy de insert pública (ninguém de fora
-- consegue mandar comando direto pelo banco).
--
-- Se você preferir NÃO usar a service_role, descomente abaixo
-- (menos seguro: qualquer pessoa com a chave anon poderia inserir):
-- create policy "alexa_tv_comandos_insert_anon"
--   on public.alexa_tv_comandos for insert to anon with check (true);

-- Realtime: faz a tabela emitir eventos para a TV.
do $$
begin
  alter publication supabase_realtime add table public.alexa_tv_comandos;
exception when duplicate_object then
  null; -- já estava na publicação
end $$;
