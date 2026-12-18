-- Foto do perfil (da galeria do celular). Rode no SQL Editor.
alter table public.perfis_assistindo add column if not exists foto text;
notify pgrst, 'reload schema';
