-- MELHORIAS-4: telas ativas agora (admin) e relatório semanal (admin).
-- Só cria FUNÇÕES novas; não altera nenhuma tabela existente. Pode rodar mais de uma vez.

create or replace function public.aparelhos_ativos(minutos int default 15)
returns table(email text, aparelho text, ultima_vez timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then
    raise exception 'acesso negado';
  end if;
  return query
    select u.email::text, coalesce(s.nome, 'Aparelho')::text, s.ultima_vez
    from sessoes_aparelhos s
    join auth.users u on u.id = s.user_id
    where s.ultima_vez > now() - make_interval(mins => minutos)
    order by s.ultima_vez desc
    limit 100;
end $$;
revoke all on function public.aparelhos_ativos(int) from public, anon;
grant execute on function public.aparelhos_ativos(int) to authenticated;

create or replace function public.relatorio_resumo(dias int default 7)
returns table(pessoas bigint, itens bigint, horas numeric)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then
    raise exception 'acesso negado';
  end if;
  return query
    select count(distinct up.user_id), count(*), round(coalesce(sum(up.watched_time), 0) / 3600.0, 1)
    from user_progress up
    where up.last_watched > now() - make_interval(days => dias);
end $$;
revoke all on function public.relatorio_resumo(int) from public, anon;
grant execute on function public.relatorio_resumo(int) to authenticated;

notify pgrst, 'reload schema';

-- Horário permitido do perfil infantil (hora a partir da qual não assiste mais)
alter table public.perfis_assistindo add column if not exists horario_ate smallint;
notify pgrst, 'reload schema';
