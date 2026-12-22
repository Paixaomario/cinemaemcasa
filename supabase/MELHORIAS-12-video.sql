-- MELHORIAS-12 — Vídeo: fila de revisão, backup e (opcional) normalização de links, com ROLLBACK.
-- Só cria tabelas/funções NOVAS. Não altera a estrutura de nenhuma tabela existente.
-- Nada muda em cinema/episodios até você chamar normalizar_urls_video(false).

-- 1) Fila de revisão: itens que o auditor/importador achou com problema (HEVC, link morto, 10-bit...)
create table if not exists public.video_revisao (
  id bigserial primary key,
  tipo text not null check (tipo in ('filme','episodio')),
  ref_id text not null,            -- cinema.id ou episodios.id_n (ou "novo:Título" se ainda não cadastrado)
  url text,
  problema text not null,          -- ex.: hevc, h264-10bit, audio-sem-aac, 404, sem-moov
  detalhe jsonb default '{}'::jsonb,
  ignorado boolean not null default false,   -- marque true para dispensar o aviso
  checado_em timestamptz not null default now(),
  unique (tipo, ref_id)
);
alter table public.video_revisao enable row level security;
drop policy if exists "video_revisao: admin le" on public.video_revisao;
create policy "video_revisao: admin le" on public.video_revisao for select to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and is_admin));
drop policy if exists "video_revisao: admin altera" on public.video_revisao;
create policy "video_revisao: admin altera" on public.video_revisao for all to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and is_admin))
  with check (exists (select 1 from profiles where id = auth.uid() and is_admin));
revoke all on public.video_revisao from anon;

-- 2) Backup das URLs antes de qualquer normalização
create table if not exists public.video_url_backup (
  id bigserial primary key,
  tabela text not null,            -- 'cinema' | 'episodios'
  ref_id text not null,
  url_antiga text not null,
  url_nova text not null,
  feito_em timestamptz not null default now(),
  desfeito_em timestamptz
);
alter table public.video_url_backup enable row level security;
revoke all on public.video_url_backup from anon, authenticated;  -- só service_role / SQL Editor

-- 3) Normaliza link de servidor direto (iaNNN.us.archive.org/NN/items/ITEM/ARQ) para o endereço estável
--    https://archive.org/download/ITEM/ARQ (o Archive redireciona sozinho para o servidor atual,
--    então não quebra quando o arquivo muda de servidor). Também troca http:// por https://.
--    p_simular = true (padrão): só MOSTRA quantos mudariam. false: grava (com backup).
create or replace function public.normalizar_urls_video(p_simular boolean default true)
returns table(tabela text, mudariam bigint)
language plpgsql security invoker as $$
declare
  pad text := '^https?://ia\d+\.[a-z]+\.archive\.org/\d+/items/([^/]+)/(.+)$';
begin
  if not p_simular then
    insert into video_url_backup(tabela, ref_id, url_antiga, url_nova)
      select 'cinema', id::text, url, regexp_replace(url, pad, 'https://archive.org/download/\1/\2') from cinema where url ~* pad;
    insert into video_url_backup(tabela, ref_id, url_antiga, url_nova)
      select 'episodios', id_n::text, arquivo, regexp_replace(arquivo, pad, 'https://archive.org/download/\1/\2') from episodios where arquivo ~* pad;
    update cinema set url = regexp_replace(url, pad, 'https://archive.org/download/\1/\2') where url ~* pad;
    update episodios set arquivo = regexp_replace(arquivo, pad, 'https://archive.org/download/\1/\2') where arquivo ~* pad;
  end if;
  return query select 'cinema'::text, count(*) from cinema where url ~* pad
         union all select 'episodios'::text, count(*) from episodios where arquivo ~* pad;
end $$;
revoke all on function public.normalizar_urls_video(boolean) from public, anon, authenticated;

-- 4) ROLLBACK: devolve a URL antiga — SÓ onde o valor atual ainda é o que nós gravamos
--    (se você editou o link à mão depois, essa edição é preservada).
create or replace function public.desfazer_normalizacao_urls()
returns bigint language plpgsql security invoker as $$
declare n bigint := 0; c bigint;
begin
  update cinema c2 set url = b.url_antiga from video_url_backup b
    where b.tabela='cinema' and b.desfeito_em is null and c2.id::text = b.ref_id and c2.url = b.url_nova;
  get diagnostics c = row_count; n := n + c;
  update episodios e set arquivo = b.url_antiga from video_url_backup b
    where b.tabela='episodios' and b.desfeito_em is null and e.id_n::text = b.ref_id and e.arquivo = b.url_nova;
  get diagnostics c = row_count; n := n + c;
  update video_url_backup set desfeito_em = now() where desfeito_em is null;
  return n;
end $$;
revoke all on function public.desfazer_normalizacao_urls() from public, anon, authenticated;

-- COMO USAR (SQL Editor):
--   select * from normalizar_urls_video(true);    -- simulação (não muda nada)
--   select * from normalizar_urls_video(false);   -- aplica (com backup)
--   select desfazer_normalizacao_urls();          -- desfaz
-- Quem aparece com problema:  select tipo, ref_id, problema from video_revisao where not ignorado;
