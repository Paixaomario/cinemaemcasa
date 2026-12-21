-- AUDITORIA RESUMIDA (só lê, não altera nada): devolve UMA tabela com tudo que merece atenção.
-- Cole no SQL Editor e execute. "Nada a corrigir" = linha única verde.
with achados as (
  select '1-RLS desligado' as tipo, tablename::text as onde, 'Qualquer um com a chave pública pode ler/escrever' as detalhe
    from pg_tables where schemaname = 'public' and not rowsecurity
  union all
  select '2-Escrita liberada a visitante', tablename::text, policyname || ' (' || cmd || ')'
    from pg_policies where schemaname = 'public' and cmd in ('INSERT','UPDATE','DELETE','ALL')
      and (roles::text ilike '%anon%' or roles::text ilike '%public%')
  union all
  select '3-Política de escrita sempre verdadeira', tablename::text, policyname || ' (' || cmd || ') using=' || coalesce(qual,'-') || ' check=' || coalesce(with_check,'-')
    from pg_policies where schemaname = 'public' and cmd in ('INSERT','UPDATE','DELETE','ALL')
      and (coalesce(qual,'') = 'true' or coalesce(with_check,'') = 'true')
  union all
  select '4-Administrador', u.email::text, 'is_admin = true' from public.profiles p join auth.users u on u.id = p.id where p.is_admin = true
)
select * from achados
union all
select '0-OK', '-', 'Nada a corrigir nos itens 1, 2 e 3' where not exists (select 1 from achados where tipo like '1-%' or tipo like '2-%' or tipo like '3-%')
order by 1, 2;
