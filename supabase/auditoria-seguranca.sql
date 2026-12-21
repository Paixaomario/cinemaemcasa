-- AUDITORIA DE SEGURANÇA (somente leitura: não altera nada). Rode no SQL Editor e leia os resultados.

-- 1) Tabelas SEM RLS ligado (qualquer pessoa com a chave pública poderia ler/escrever). O ideal é a lista vir vazia,
--    exceto tabelas públicas de catálogo que você quer abertas só para leitura.
select schemaname, tablename, 'RLS DESLIGADO' as problema
from pg_tables where schemaname = 'public' and not rowsecurity order by tablename;

-- 2) Políticas que liberam ESCRITA para o público anônimo (anon) ou para "public": deve vir vazio.
select tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public' and cmd in ('INSERT','UPDATE','DELETE','ALL')
  and (roles::text ilike '%anon%' or roles::text ilike '%public%')
order by tablename;

-- 3) Políticas com condição sempre verdadeira (using true / with check true) para escrita.
select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and cmd in ('INSERT','UPDATE','DELETE','ALL')
  and (coalesce(qual,'') = 'true' or coalesce(with_check,'') = 'true')
order by tablename;

-- 4) Funções "security definer" (rodam com poder total): confira que cada uma verifica quem chama.
select p.proname as funcao, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef order by 1;

-- 5) Quem é administrador hoje (confira se só você aparece).
select u.email, p.is_admin from public.profiles p join auth.users u on u.id = p.id where p.is_admin = true;

-- 6) Permissões diretas do papel anon em tabelas (escrita para anon é perigosa).
select table_name, privilege_type from information_schema.role_table_grants
where grantee = 'anon' and table_schema = 'public' and privilege_type in ('INSERT','UPDATE','DELETE')
order by table_name;
