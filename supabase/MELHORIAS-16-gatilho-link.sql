-- Cadastro de vídeo à prova de erro: link de PÁGINA do archive.org (/details/arquivo.mp4) vira link do ARQUIVO (/download/...).
-- Não altera tabelas nem colunas; só dois gatilhos.
create or replace function public.corrigir_link_video_cinema() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.url ~* '^https?://(www\.)?archive\.org/details/[^/]+/.+\.(mp4|m4v|webm)$' then
    new.url := replace(new.url, '/details/', '/download/');
  end if;
  return new;
end $$;
drop trigger if exists corrigir_link_video_cinema on public.cinema;
create trigger corrigir_link_video_cinema before insert or update of url on public.cinema for each row execute function public.corrigir_link_video_cinema();

create or replace function public.corrigir_link_video_episodio() returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  if new.arquivo ~* '^https?://(www\.)?archive\.org/details/[^/]+/.+\.(mp4|m4v|webm)$' then
    new.arquivo := replace(new.arquivo, '/details/', '/download/');
  end if;
  return new;
end $$;
drop trigger if exists corrigir_link_video_episodio on public.episodios;
create trigger corrigir_link_video_episodio before insert or update of arquivo on public.episodios for each row execute function public.corrigir_link_video_episodio();
