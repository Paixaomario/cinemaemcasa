-- Mostra a estrutura (colunas) das tabelas de catálogo para eu montar o cadastro de séries por link.
-- Só lê. Cole o resultado completo no chat (não contém dados nem chaves).
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name in ('series','temporadas','episodios','cinema','lista_perfil','pedidos_titulo','user_progress')
order by table_name, ordinal_position;
