-- Índices EXTRAS para catálogos de 20 mil+ títulos. Só adiciona índices:
-- não altera tabelas nem colunas. Pode rodar mais de uma vez (idempotente).
-- Rode DEPOIS de supabase/indices-performance.sql, no SQL Editor do Supabase.
-- Obs.: cada índice ocupa espaço do banco (limite grátis: 500MB); para 20 mil
-- títulos o total fica em poucos MB.

create extension if not exists pg_trgm;

-- Busca por título (ILIKE '%texto%') na busca ao vivo e nas páginas.
do $$ begin
  if to_regclass('public.cinema') is not null then
    begin
      execute 'create index if not exists idx_cinema_titulo_trgm on public.cinema using gin (titulo gin_trgm_ops)';
    exception when others then raise notice 'Índice idx_cinema_titulo_trgm ignorado: %', sqlerrm;
    end;
  end if;
end $$;
do $$ begin
  if to_regclass('public.series') is not null then
    begin
      execute 'create index if not exists idx_series_titulo_trgm on public.series using gin (titulo gin_trgm_ops)';
    exception when others then raise notice 'Índice idx_series_titulo_trgm ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- Cruzamento do Top 10 / TMDB (consulta por tmdb_id).
do $$ begin
  if to_regclass('public.cinema') is not null then
    begin
      execute 'create index if not exists idx_cinema_tmdb_id on public.cinema (tmdb_id)';
    exception when others then raise notice 'Índice idx_cinema_tmdb_id ignorado: %', sqlerrm;
    end;
  end if;
end $$;
do $$ begin
  if to_regclass('public.series') is not null then
    begin
      execute 'create index if not exists idx_series_tmdb_id on public.series (tmdb_id)';
    exception when others then raise notice 'Índice idx_series_tmdb_id ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- Listagem por tipo ordenada por nota e por título (páginas Filmes/Infantil).
do $$ begin
  if to_regclass('public.cinema') is not null then
    begin
      execute 'create index if not exists idx_cinema_type_rating on public.cinema (type, rating desc nulls last, id)';
    exception when others then raise notice 'Índice idx_cinema_type_rating ignorado: %', sqlerrm;
    end;
  end if;
end $$;
do $$ begin
  if to_regclass('public.cinema') is not null then
    begin
      execute 'create index if not exists idx_cinema_type_titulo on public.cinema (type, titulo, id)';
    exception when others then raise notice 'Índice idx_cinema_type_titulo ignorado: %', sqlerrm;
    end;
  end if;
end $$;
do $$ begin
  if to_regclass('public.series') is not null then
    begin
      execute 'create index if not exists idx_series_titulo_ord on public.series (titulo, id_n)';
    exception when others then raise notice 'Índice idx_series_titulo_ord ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- Temporadas de uma série.
do $$ begin
  if to_regclass('public.temporadas') is not null then
    begin
      execute 'create index if not exists idx_temporadas_serie on public.temporadas (serie_id, numero_temporada)';
    exception when others then raise notice 'Índice idx_temporadas_serie ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- (user_progress já tem índice único por usuário+conteúdo — nada a criar.)

do $$ begin if to_regclass('public.cinema') is not null then execute 'analyze public.cinema'; end if; end $$;
do $$ begin if to_regclass('public.series') is not null then execute 'analyze public.series'; end if; end $$;
do $$ begin if to_regclass('public.temporadas') is not null then execute 'analyze public.temporadas'; end if; end $$;
