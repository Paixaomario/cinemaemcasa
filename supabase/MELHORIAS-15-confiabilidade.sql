-- MELHORIAS-15 — Confiabilidade e métricas. Só cria objetos NOVOS (nenhuma tabela existente é alterada).

-- 1) Quais filmes/episódios estão com o vídeo morto (a Home deixa de sugerir). Qualquer pessoa pode chamar: devolve só números de id.
create or replace function public.ids_indisponiveis(p_tipo text)
returns bigint[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(nullif(regexp_replace(ref_id, '\D', '', 'g'), '')::bigint), '{}')
  from video_revisao
  where tipo = p_tipo and not ignorado
    and problema in ('item-dark-removido','sem-moov','404','http-403','http-404','inacessivel','link-morto')
    and ref_id ~ '^\d+$';
$$;
revoke all on function public.ids_indisponiveis(text) from public;
grant execute on function public.ids_indisponiveis(text) to anon, authenticated;

-- 2) Métricas de abertura por tipo de aparelho (só o necessário, sem dados pessoais)
create table if not exists public.metricas_abertura (
  id bigserial primary key,
  criado_em timestamptz not null default now(),
  aparelho text not null check (aparelho in ('tv','celular','tablet','pc')),
  rota text not null,
  ttfb_ms integer, fcp_ms integer, load_ms integer
);
alter table public.metricas_abertura enable row level security;
revoke all on public.metricas_abertura from anon, authenticated;
create index if not exists metricas_abertura_criado_idx on public.metricas_abertura (criado_em);

create or replace function public.registrar_metrica(p_aparelho text, p_rota text, p_ttfb int, p_fcp int, p_load int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_aparelho not in ('tv','celular','tablet','pc') then return; end if;
  if random() > 0.25 then return; end if;                       -- amostra 25%: poupa o plano gratuito
  insert into metricas_abertura (aparelho, rota, ttfb_ms, fcp_ms, load_ms)
  values (p_aparelho, left(p_rota, 60), least(greatest(p_ttfb,0),60000), least(greatest(p_fcp,0),60000), least(greatest(p_load,0),120000));
  delete from metricas_abertura where criado_em < now() - interval '30 days' and random() < 0.02;
end $$;
revoke all on function public.registrar_metrica(text,text,int,int,int) from public;
grant execute on function public.registrar_metrica(text,text,int,int,int) to anon, authenticated;

-- 3) Painel de saúde (só admin): resumo das últimas 24 h / 7 dias
create or replace function public.painel_saude()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then raise exception 'acesso negado'; end if;
  select jsonb_build_object(
    'revisao', (select coalesce(jsonb_agg(jsonb_build_object('problema',problema,'tipo',tipo,'n',n)),'[]') from (select problema,tipo,count(*) n from video_revisao where not ignorado group by 1,2 order by 3 desc) x),
    'erros_24h', (select count(*) from erros_player where criado_em > now() - interval '24 hours'),
    'erros_7d', (select count(*) from erros_player where criado_em > now() - interval '7 days'),
    'push_ativos', (select count(*) from push_subscriptions where active),
    'push_inativos', (select count(*) from push_subscriptions where not active),
    'vinculos_pendentes', (select count(*) from vinculos_tv),
    'abertura', (select coalesce(jsonb_agg(jsonb_build_object('aparelho',aparelho,'amostras',n,'fcp_p50',p50,'load_p75',p75)),'[]') from (select aparelho, count(*) n, percentile_cont(0.5) within group (order by fcp_ms)::int p50, percentile_cont(0.75) within group (order by load_ms)::int p75 from metricas_abertura where criado_em > now() - interval '7 days' group by 1) m)
  ) into r;
  return r;
end $$;
revoke all on function public.painel_saude() from public, anon;
grant execute on function public.painel_saude() to authenticated;

-- 4) Busca que tolera erro de digitação ("vingadors" acha "Vingadores") — usa o índice pg_trgm já existente
create or replace function public.busca_aproximada(p_termo text)
returns table(tabela text, ref_id bigint, nota real)
language sql stable set search_path = public, extensions as $$
  (select 'cinema'::text, c.id::bigint, word_similarity(p_termo, c.titulo) from cinema c
     where c.type = 'movie' and length(p_termo) >= 3 and p_termo <% c.titulo order by 3 desc limit 15)
  union all
  (select 'series'::text, s.id_n::bigint, word_similarity(p_termo, s.titulo) from series s
     where length(p_termo) >= 3 and p_termo <% s.titulo order by 3 desc limit 15);
$$;
grant execute on function public.busca_aproximada(text) to anon, authenticated;

-- 5) Limpeza semanal automática (já agendada no banco): mantém o plano gratuito longe do limite de espaço.
-- select cron.schedule('limpeza-semanal', '0 5 * * 0', $job$
--   delete from public.metricas_abertura where criado_em < now() - interval '30 days';
--   delete from public.erros_player where criado_em < now() - interval '30 days';
--   delete from public.tentativas_login where criado_em < now() - interval '7 days';
--   delete from public.vinculos_tv where criado_em < now() - interval '1 day';
--   delete from public.avisos_enviados where enviado_em < now() - interval '120 days';
-- $job$);

-- 6) Registro de erros dos aparelhos (aplicado em melhorias_17) e search_path fixo nas funções próprias (melhorias_18):
--    create table public.erros_cliente(...); function public.registrar_erro_cliente(...) [limite 300/dia]; cron limpeza-erros-cliente (domingo 05:10).
--    alter function ... set search_path = public, pg_temp;   (28 funções)

-- 7) Login por usuário (aplicado em melhorias_19): índice único profiles_username_lower_uq + função usuario_disponivel(text).
-- 8) Gatilhos que corrigem link /details/ -> /download/ do archive.org em cinema.url e episodios.arquivo (melhorias_20; ver o arquivo MELHORIAS-16-gatilho-link.sql).

-- ===== melhorias_21 (já aplicada no banco): convites e painéis do admin =====
-- tabela public.convites(id, convidante uuid, convidado uuid único, criado_em) com RLS ligada (só serviço grava)
-- função painel_erros_cliente(p_limite int): erros de tela dos aparelhos, agrupados (só admin, via is_admin())
-- função painel_convites(): total, últimos 30 dias e ranking de quem convidou (só admin)

-- ===== melhorias_22 (já aplicada no banco): "continuar de outro aparelho" =====
-- tabela public.progresso_aparelho(user_id, perfil_id, aparelho, rotulo, href, titulo, segundos, atualizado_em), PK (user_id, perfil_id), RLS: cada conta só vê/grava a própria linha
