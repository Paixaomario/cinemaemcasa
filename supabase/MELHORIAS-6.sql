-- MELHORIAS-6: Top 10 na sua casa, estatísticas por perfil, saúde dos links. Só funções/tabelas NOVAS.

-- 1) Top 10 na sua casa (qualquer usuário logado; devolve só contagens, nunca quem assistiu)
create or replace function public.top_casa(dias int default 30)
returns table(content_id text, pessoas bigint)
language sql security definer set search_path = public as $$
  select up.content_id::text, count(distinct up.user_id)::bigint
  from user_progress up
  where up.last_watched > now() - make_interval(days => dias)
  group by up.content_id
  order by 2 desc, max(up.last_watched) desc
  limit 40;
$$;
revoke all on function public.top_casa(int) from public, anon;
grant execute on function public.top_casa(int) to authenticated;

-- 2) Estatísticas por perfil (somente admin)
create or replace function public.relatorio_por_perfil(dias int default 7)
returns table(perfil text, horas numeric, itens bigint)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then
    raise exception 'acesso negado';
  end if;
  return query
    select coalesce(p.nome, 'Perfil principal')::text,
           round((sum(up.watched_time) / 3600.0)::numeric, 1),
           count(*)::bigint
    from user_progress up
    left join perfis_assistindo p on p.id::text = up.perfil_id::text
    where up.last_watched > now() - make_interval(days => dias)
    group by 1
    order by 2 desc;
end $$;
revoke all on function public.relatorio_por_perfil(int) from public, anon;
grant execute on function public.relatorio_por_perfil(int) to authenticated;

-- 3) Saúde dos links (preenchida automaticamente toda semana)
create table if not exists public.saude_links (
  chave text primary key,            -- 'f123' (filme) ou 'e456' (episódio)
  titulo text,
  url text,
  ok boolean,
  status int,
  checado_em timestamptz not null default now()
);
alter table public.saude_links enable row level security;
drop policy if exists "saude_links: admin le" on public.saude_links;
create policy "saude_links: admin le" on public.saude_links for select to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and is_admin));
grant select on public.saude_links to authenticated;

-- Domingo de madrugada (23h–03h de Brasília), a cada 5 min: confere 40 links por chamada, sempre os menos recentes.
-- TROQUE SEU-SITE e SEU_CRON_SECRET (ou apague o Authorization se não usa CRON_SECRET).
select cron.schedule('saude-links', '*/5 2-6 * * 0', $$
  select net.http_get(url := 'https://cinemaemcasa.vercel.app/api/saude-links',
    headers := jsonb_build_object('Authorization', 'Bearer 300818Paixao@'));
$$);

notify pgrst, 'reload schema';
