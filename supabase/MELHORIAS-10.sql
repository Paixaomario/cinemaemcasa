-- MELHORIAS-10: alerta de tentativas de senha (pop-up + notificação), listas compartilhadas. Só objetos NOVOS.

-- 1) Tentativas de login erradas (guarda só um "hash" do e-mail) e alertas mostrados ao dono da conta
create table if not exists public.tentativas_login (
  id bigserial primary key,
  email_hash text not null,
  criado_em timestamptz not null default now()
);
create index if not exists tentativas_login_idx on public.tentativas_login (email_hash, criado_em desc);
alter table public.tentativas_login enable row level security; -- sem políticas: só o servidor

create table if not exists public.alertas_conta (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  quantidade int not null,
  criado_em timestamptz not null default now(),
  lido boolean not null default false
);
alter table public.alertas_conta enable row level security;
drop policy if exists "alertas_conta: dono le" on public.alertas_conta;
create policy "alertas_conta: dono le" on public.alertas_conta for select to authenticated using (user_id = auth.uid());
drop policy if exists "alertas_conta: dono marca lido" on public.alertas_conta;
create policy "alertas_conta: dono marca lido" on public.alertas_conta for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, update on public.alertas_conta to authenticated;

-- Descobre o usuário pelo e-mail (só o servidor, com service_role, pode chamar)
create or replace function public.user_id_por_email(p_email text) returns uuid
language sql security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(p_email) limit 1;
$$;
revoke all on function public.user_id_por_email(text) from public, anon, authenticated;
grant execute on function public.user_id_por_email(text) to service_role;

-- 2) Listas compartilhadas por link
create table if not exists public.listas_compartilhadas (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  perfil_id text not null,
  nome text,
  criado_em timestamptz not null default now()
);
alter table public.listas_compartilhadas enable row level security;
drop policy if exists "listas_compartilhadas: dono" on public.listas_compartilhadas;
create policy "listas_compartilhadas: dono" on public.listas_compartilhadas for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.listas_compartilhadas to authenticated;

notify pgrst, 'reload schema';
