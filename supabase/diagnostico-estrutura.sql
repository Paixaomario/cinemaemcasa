-- SOMENTE LEITURA: não altera nada. Rode no SQL Editor do Supabase e
-- cole aqui no chat o resultado (a coluna "estrutura"). Não contém dados
-- de usuários nem chaves — só nomes de tabelas, colunas e índices.
select jsonb_pretty(jsonb_build_object(
  'tabelas', (
    select jsonb_object_agg(table_name, cols) from (
      select c.table_name,
             jsonb_agg(c.column_name || ' ' || c.data_type order by c.ordinal_position) as cols
      from information_schema.columns c
      where c.table_schema = 'public'
      group by c.table_name
    ) t
  ),
  'indices', (
    select coalesce(jsonb_agg(indexname), '[]'::jsonb) from pg_indexes where schemaname = 'public'
  ),
  'views', (
    select coalesce(jsonb_agg(table_name), '[]'::jsonb) from information_schema.views where table_schema = 'public'
  )
)) as estrutura;
