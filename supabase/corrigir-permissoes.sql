-- Libera as permissões das tabelas NOVAS (não altera tabelas existentes) e
-- recarrega o cache da API. Rode no SQL Editor.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.perfis_assistindo to authenticated;
grant select on public.secoes_programadas to anon, authenticated;
grant insert, update, delete on public.secoes_programadas to authenticated;
notify pgrst, 'reload schema';
