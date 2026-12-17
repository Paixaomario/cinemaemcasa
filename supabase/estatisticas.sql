-- Estatísticas de "mais assistidos" — SOMENTE para administradores.
-- Função nova (não altera tabelas). Rode no SQL Editor.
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
