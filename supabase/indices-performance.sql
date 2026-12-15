-- Índices recomendados para o Cinema em Casa suportar catálogos
-- grandes (dezenas/centenas de milhares de títulos) sem lentidão.
-- Rode isso no SQL Editor do Supabase. Não altera nenhuma coluna
-- existente — só adiciona índices (seguro, reversível, não quebra
-- nada que já funciona).

-- Necessário para os índices de trigram (busca por padrão/substring)
create extension if not exists pg_trgm;

-- As páginas de Filmes/Séries buscam por categoria com ILIKE (um
-- título pode estar em mais de uma categoria, separadas por vírgula
-- no mesmo campo). Sem este índice, cada busca de categoria vira uma
-- varredura da tabela inteira — catastrófico em 200 mil linhas.
do $$ begin
  if to_regclass('public.cinema') is not null then
    begin
      execute 'create index if not exists idx_cinema_category_trgm on public.cinema using gin (category gin_trgm_ops)';
    exception when others then raise notice 'Índice idx_cinema_category_trgm ignorado: %', sqlerrm;
    end;
  end if;
end $$;

do $$ begin
  if to_regclass('public.series') is not null then
    begin
      execute 'create index if not exists idx_series_genero_trgm on public.series using gin (genero gin_trgm_ops)';
    exception when others then raise notice 'Índice idx_series_genero_trgm ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- Acelera "melhor avaliado" (usado no banner hero e nas recomendações),
-- que hoje faz ORDER BY rating em toda consulta.
do $$ begin
  if to_regclass('public.cinema') is not null then
    begin
      execute 'create index if not exists idx_cinema_rating_desc on public.cinema using btree (rating desc nulls last)';
    exception when others then raise notice 'Índice idx_cinema_rating_desc ignorado: %', sqlerrm;
    end;
  end if;
end $$;

do $$ begin
  if to_regclass('public.series') is not null then
    begin
      execute 'create index if not exists idx_series_rating_desc on public.series using btree (rating desc nulls last)';
    exception when others then raise notice 'Índice idx_series_rating_desc ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- Acelera a lista de episódios por temporada, ordenada por número.
do $$ begin
  if to_regclass('public.episodios') is not null then
    begin
      execute 'create index if not exists idx_episodios_temporada_numero on public.episodios using btree (temporada_id, numero_episodio)';
    exception when others then raise notice 'Índice idx_episodios_temporada_numero ignorado: %', sqlerrm;
    end;
  end if;
end $$;

-- Acelera a busca de "Continuar assistindo" (Home) por usuário mais
-- recente ainda não terminado.
do $$ begin
  if to_regclass('public.view_progress') is not null then
    begin
      execute 'create index if not exists idx_view_progress_user_naofinalizado on public.view_progress using btree (user_id, updated_at desc) where is_finished = false';
    exception when others then raise notice 'Índice idx_view_progress_user_naofinalizado ignorado: %', sqlerrm;
    end;
  end if;
end $$;

do $$ begin if to_regclass('public.cinema') is not null then execute 'analyze public.cinema'; end if; end $$;
do $$ begin if to_regclass('public.series') is not null then execute 'analyze public.series'; end if; end $$;
do $$ begin if to_regclass('public.episodios') is not null then execute 'analyze public.episodios'; end if; end $$;
do $$ begin if to_regclass('public.view_progress') is not null then execute 'analyze public.view_progress'; end if; end $$;
