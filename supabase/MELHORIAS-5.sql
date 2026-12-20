-- MELHORIAS-5: avisos (push) mais frequentes + resumo semanal. Só cria tabela/agendamentos NOVOS.

-- 1) Lembra quais títulos já foram avisados (cada título é avisado uma única vez)
create table if not exists public.avisos_enviados (
  chave text primary key,
  enviado_em timestamptz not null default now()
);
alter table public.avisos_enviados enable row level security; -- sem políticas: só o servidor (service_role) acessa

-- 2) Agendamento GRÁTIS dentro do Supabase (a Vercel Hobby só permite 1 cron por dia)
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- >>> TROQUE os dois valores abaixo: seu site e (se você criou CRON_SECRET na Vercel) o mesmo segredo.
-- Se NÃO usa CRON_SECRET, apague a parte do "Authorization".
select cron.schedule('avisos-novidades', '0 11,15,19,23 * * *', $$
  select net.http_get(url := 'https://SEU-SITE.vercel.app/api/avisos',
    headers := jsonb_build_object('Authorization', 'Bearer SEU_CRON_SECRET'));
$$);  -- 4x ao dia (08h, 12h, 16h e 20h de Brasília): só envia se houver título novo ainda não avisado

select cron.schedule('avisos-semana', '0 22 * * 0', $$
  select net.http_get(url := 'https://SEU-SITE.vercel.app/api/avisos?modo=semana',
    headers := jsonb_build_object('Authorization', 'Bearer SEU_CRON_SECRET'));
$$);  -- domingo 19h (Brasília): resumo dos últimos 7 dias

-- Para desligar: select cron.unschedule('avisos-novidades'); select cron.unschedule('avisos-semana');

-- 3) Pedidos viram "atendido" sozinhos quando o título entra no catálogo (mesmo nome)
create or replace function public.atender_pedidos_automatico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.pedidos_titulo set status = 'atendido'
   where status = 'pendente' and lower(trim(titulo)) = lower(trim(new.titulo));
  return new;
end $$;
drop trigger if exists trg_atender_pedidos_cinema on public.cinema;
create trigger trg_atender_pedidos_cinema after insert on public.cinema for each row execute function public.atender_pedidos_automatico();
drop trigger if exists trg_atender_pedidos_series on public.series;
create trigger trg_atender_pedidos_series after insert on public.series for each row execute function public.atender_pedidos_automatico();
