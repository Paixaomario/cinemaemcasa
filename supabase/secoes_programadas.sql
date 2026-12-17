-- NOVA tabela (não altera nenhuma tabela existente) para programar seções
-- da Home: dia/hora para aparecer e sumir, e estilo de destaque.
-- Rode no SQL Editor do Supabase.
create table if not exists public.secoes_programadas (
  id uuid primary key default gen_random_uuid(),
  chave text not null,            -- trecho do nome da seção, ex.: 'natal' casa com "Celebrando o Natal"
  exibir_de timestamptz,          -- vazio = já visível
  exibir_ate timestamptz,         -- vazio = sem data para sumir
  destaque text,                  -- 'natal' = layout natalino completo; 'neon' = título brilhante; vazio = normal
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

alter table public.secoes_programadas enable row level security;
drop policy if exists "leitura publica secoes_programadas" on public.secoes_programadas;
create policy "leitura publica secoes_programadas" on public.secoes_programadas
  for select using (true);

-- Exemplo: Natal aparece de 01/12 até 26/12/2026 às 00:00 (horário de Brasília), com destaque.
insert into public.secoes_programadas (chave, exibir_de, exibir_ate, destaque)
select 'natal', '2026-12-01 00:00:00-03', '2026-12-26 00:00:00-03', 'natal'
where not exists (select 1 from public.secoes_programadas where chave = 'natal');

-- OPCIONAL (para a seção "Recém Chegados" incluir SÉRIES): a tabela series
-- não tem data de cadastro. Isto adiciona uma coluna (só rode se autorizar
-- mexer na estrutura); séries antigas ficam com a data de hoje.
-- alter table public.series add column if not exists created_at timestamptz not null default now();

-- Administradores (profiles.is_admin = true) podem criar/editar/apagar
-- pela tela /admin/programacao.
drop policy if exists "admin gerencia secoes_programadas" on public.secoes_programadas;
create policy "admin gerencia secoes_programadas" on public.secoes_programadas
  for all
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true))
  with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true));

-- Se você já rodou a versão antiga (com 'neon'), troque para o layout natalino:
update public.secoes_programadas set destaque = 'natal' where chave = 'natal';
