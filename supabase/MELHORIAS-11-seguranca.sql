-- MELHORIAS-11: correções de segurança achadas na auditoria (projeto cinemaemcasa).
-- Mexe em políticas/permissões EXISTENTES (não em tabelas/colunas). Cada bloco é independente.

-- A) Chat/histórico/estatística aceitavam escrita de QUALQUER visitante (check = true, papel public).
--    O app só escreve depois do login; o servidor (service_role) ignora RLS e continua funcionando.
drop policy if exists "party_messages_insercao_publica" on public.party_messages;
drop policy if exists "party_messages_insert" on public.party_messages;
drop policy if exists "party_messages_insert_logado" on public.party_messages;
create policy "party_messages_insert_logado" on public.party_messages
  for insert to authenticated with check (char_length(message) between 1 and 500);

drop policy if exists "Sistema pode inserir no histórico" on public.notification_history;
drop policy if exists "Only service role can write search analytics" on public.search_analytics;

-- B) Funções "security definer" que visitantes sem login podiam chamar pela API pública (/rest/v1/rpc/...)
--    Remove de anon/public. As que o app usa logado continuam liberadas para "authenticated".
revoke execute on function public.atender_pedidos_automatico() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
revoke execute on function public.sync_search_catalog() from public, anon, authenticated;
revoke execute on function public.get_home_section(uuid) from public, anon;
revoke execute on function public.get_home_section_v2(uuid) from public, anon;
revoke execute on function public.get_random_content_pool(integer) from public, anon;
revoke execute on function public.get_user_favorite_genres(uuid) from public, anon;
revoke execute on function public.get_user_favorite_genres_rpc(uuid) from public, anon;
revoke execute on function public.track_search_analytics(text, integer, text) from public, anon;
revoke execute on function public.limpar_erros_antigos() from public, anon;
revoke execute on function public.registrar_aparelho(text, text, integer) from public, anon;
revoke execute on function public.resgatar_vinculo(text) from public, anon;
-- (criar_codigo_tv e is_admin continuam abertas: a TV pede o código antes do login e as políticas usam is_admin)
grant execute on function public.get_home_section(uuid), public.get_home_section_v2(uuid), public.get_random_content_pool(integer),
  public.get_user_favorite_genres(uuid), public.get_user_favorite_genres_rpc(uuid), public.track_search_analytics(text, integer, text),
  public.limpar_erros_antigos(), public.registrar_aparelho(text, text, integer), public.resgatar_vinculo(text) to authenticated;

-- C) View do painel rodava com poder total (security definer): passa a respeitar o RLS de quem consulta
alter view public.dashboard_stats set (security_invoker = true);

notify pgrst, 'reload schema';
