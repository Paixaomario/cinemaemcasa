-- MELHORIAS-8: backup semanal, batimento diário, resumo do admin, correção de links quebrados.
-- TROQUE SEU-SITE e SEU_CRON_SECRET (ou apague a linha Authorization se não usa CRON_SECRET).

-- Admin pode apagar linhas de saude_links (ao corrigir um link)
drop policy if exists "saude_links: admin apaga" on public.saude_links;
create policy "saude_links: admin apaga" on public.saude_links for delete to authenticated
  using (exists (select 1 from profiles where id = auth.uid() and is_admin));
grant delete on public.saude_links to authenticated;

-- Backup do catálogo: domingo 01h (Brasília) -> Storage > bucket "backups" (guarda os 8 últimos)
select cron.schedule('backup-catalogo', '0 4 * * 0', $$
  select net.http_get(url := 'https://cinemaemcasa.vercel.app/api/backup',
    headers := jsonb_build_object('Authorization', 'Bearer 300818Paixao@'), timeout_milliseconds := 60000);
$$);

-- Batimento diário (mantém o projeto ativo e registra se o site responde)
select cron.schedule('batimento-diario', '30 9 * * *', $$
  select net.http_get(url := 'https://cinemaemcasa.vercel.app/api/ping');
$$);

-- Resumo semanal para o administrador (notificação): domingo 20h (Brasília)
select cron.schedule('resumo-admin', '0 23 * * 0', $$
  select net.http_get(url := 'https://cinemaemcasa.vercel.app/api/resumo-admin',
    headers := jsonb_build_object('Authorization', 'Bearer 300818Paixao@'));
$$);

-- Conferir os agendamentos: select jobname, schedule from cron.job;
