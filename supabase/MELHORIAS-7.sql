-- MELHORIAS-7: aviso por push quando um pedido for atendido + painel de uso do banco.
alter table public.pedidos_titulo add column if not exists avisado boolean not null default false;
-- pedidos já atendidos antes de hoje não geram aviso retroativo
update public.pedidos_titulo set avisado = true where status = 'atendido';

-- Uso do plano grátis (somente admin): tamanho do banco e contagens
create or replace function public.painel_uso()
returns table(banco_mb numeric, usuarios bigint, aparelhos_push bigint, linhas_progresso bigint)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from profiles where id = auth.uid() and is_admin) then raise exception 'acesso negado'; end if;
  return query select round(pg_database_size(current_database()) / 1048576.0, 1),
    (select count(*) from auth.users)::bigint,
    (select count(*) from push_subscriptions)::bigint,
    (select count(*) from user_progress)::bigint;
end $$;
revoke all on function public.painel_uso() from public, anon;
grant execute on function public.painel_uso() to authenticated;
notify pgrst, 'reload schema';
