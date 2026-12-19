// Colunas lidas nas LISTAS (Home, catálogo, Top 10...). Deixa de fora os campos
// pesados (elenco, relacionados, legendas, faixas de áudio), que só as páginas de
// detalhe usam — reduz o tráfego (egress) do plano grátis do Supabase.
export const COLS_CINEMA_LISTA =
  'id,titulo,description,tmdb_id,url,trailer,year,rating,duration,duration_seconds,category,genre,type,poster,banner,backdrop,created_at';
export const COLS_SERIE_LISTA =
  'id_n,titulo,descricao,ano,tmdb_id,capa,banner,trailer,genero,classificacao,rating,poster,tmdb_runtime,created_at';
