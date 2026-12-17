-- SOMENTE LEITURA — não altera nada e não traz dados de usuários.
-- Rode no SQL Editor do Supabase e cole aqui o resultado (coluna "diagnostico").
-- Traz: colunas (tipo, obrigatória, valor padrão), chaves primárias/únicas/
-- estrangeiras/CHECK, índices, regras de segurança (RLS), gatilhos, funções,
-- quantidade de linhas por tabela e as seções/categorias do catálogo.
select jsonb_pretty(jsonb_build_object(
  'colunas', (
    select jsonb_object_agg(tabela, cols) from (
      select c.table_name as tabela,
             jsonb_agg(c.column_name || ' ' || c.data_type
                       || case when c.is_nullable = 'NO' then ' NOT NULL' else '' end
                       || coalesce(' DEFAULT ' || left(c.column_default, 60), '')
                       order by c.ordinal_position) as cols
      from information_schema.columns c
      where c.table_schema = 'public'
      group by c.table_name
    ) t
  ),
  'restricoes', (
    select coalesce(jsonb_agg(conrelid::regclass::text || ': ' || pg_get_constraintdef(oid)), '[]'::jsonb)
    from pg_constraint where connamespace = 'public'::regnamespace
  ),
  'indices', (
    select coalesce(jsonb_agg(tablename || ': ' || indexdef), '[]'::jsonb)
    from pg_indexes where schemaname = 'public'
  ),
  'rls_ligado', (
    select coalesce(jsonb_object_agg(relname, relrowsecurity), '{}'::jsonb)
    from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'
  ),
  'politicas_rls', (
    select coalesce(jsonb_agg(tablename || ' [' || cmd || '] ' || policyname
           || ' USING ' || coalesce(left(qual, 120), '-')
           || ' CHECK ' || coalesce(left(with_check, 120), '-')), '[]'::jsonb)
    from pg_policies where schemaname = 'public'
  ),
  'gatilhos', (
    select coalesce(jsonb_agg(event_object_table || ': ' || trigger_name || ' (' || event_manipulation || ')'), '[]'::jsonb)
    from information_schema.triggers where trigger_schema = 'public'
  ),
  'funcoes', (
    select coalesce(jsonb_agg(p.proname || '(' || pg_get_function_arguments(p.oid) || ')'), '[]'::jsonb)
    from pg_proc p where p.pronamespace = 'public'::regnamespace
  ),
  'linhas_por_tabela', (
    select coalesce(jsonb_object_agg(relname, n_live_tup), '{}'::jsonb)
    from pg_stat_user_tables where schemaname = 'public'
  ),
  'home_sections', (
    select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb) from (select * from public.home_sections order by 1 limit 60) h
  ),
  'categorias_cinema', (
    select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select category as x from public.cinema where category is not null group by category order by count(*) desc limit 120
    ) q
  ),
  'generos_series', (
    select coalesce(jsonb_agg(x), '[]'::jsonb) from (
      select genero as x from public.series where genero is not null group by genero order by count(*) desc limit 80
    ) q
  )
)) as diagnostico;
