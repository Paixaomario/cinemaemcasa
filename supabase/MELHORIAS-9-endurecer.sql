-- MELHORIAS-9 (OPCIONAL): endurecimento. Tira do papel "anon" (visitante sem login) o poder de ESCREVER em tabelas.
-- O app só escreve depois do login (papel "authenticated") ou pelo servidor (service_role), então isso é seguro.
-- Mesmo sem isso o RLS já bloqueia; este é um segundo cadeado.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke insert, update, delete on public.%I from anon', t.tablename);
  end loop;
end $$;
-- Novas tabelas que vierem a ser criadas também nascem sem escrita para anon:
alter default privileges in schema public revoke insert, update, delete on tables from anon;

-- Se algo deixar de funcionar para visitantes sem login, desfaça com (troque TABELA):
-- grant insert on public.TABELA to anon;
