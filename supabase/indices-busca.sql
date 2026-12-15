-- Índices EXTRAS para catálogos de 20 mil+ títulos. Só adiciona índices:
-- não altera tabelas nem colunas. Pode rodar mais de uma vez (idempotente).
-- Rode DEPOIS de supabase/indices-performance.sql, no SQL Editor do Supabase.
-- Obs.: cada índice ocupa espaço do banco (limite grátis: 500MB); para 20 mil
-- títulos o total fica em poucos MB.

create extension if not exists pg_trgm;

-- Busca por título (ILIKE '%texto%') na busca ao vivo e nas páginas.
create index if not exists idx_cinema_titulo_trgm
  on public.cinema using gin (titulo gin_trgm_ops);
create index if not exists idx_series_titulo_trgm
  on public.series using gin (titulo gin_trgm_ops);

-- Cruzamento do Top 10 / TMDB (consulta por tmdb_id).
create index if not exists idx_cinema_tmdb_id on public.cinema (tmdb_id);
create index if not exists idx_series_tmdb_id on public.series (tmdb_id);

-- Listagem por tipo ordenada por nota e por título (páginas Filmes/Infantil).
create index if not exists idx_cinema_type_rating
  on public.cinema (type, rating desc nulls last, id);
create index if not exists idx_cinema_type_titulo
  on public.cinema (type, titulo, id);
create index if not exists idx_series_titulo_ord
  on public.series (titulo, id_n);

-- Temporadas de uma série.
create index if not exists idx_temporadas_serie
  on public.temporadas (serie_id, numero_temporada);

-- "Continuar assistindo" e selo "Assistido": consulta por usuário + conteúdo.
create index if not exists idx_view_progress_user_content
  on public.view_progress (user_id, content_id);

analyze public.cinema;
analyze public.series;
analyze public.temporadas;
analyze public.view_progress;
