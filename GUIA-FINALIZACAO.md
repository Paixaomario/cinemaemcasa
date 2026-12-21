# Guia de finalização

## 1. Teste automático (scripts/e2e.mjs) — passo a passo
Use SEMPRE uma conta de TESTE (crie uma em Cadastro; nunca a sua conta oficial/admin).
1. Instale o Node 18+ no computador e, na pasta do projeto, rode uma vez: `npm install` e depois `npx playwright install chromium`.
2. Rode (troque os três valores; a senha fica só na sua janela do terminal):
   ```
   SITE=https://SEU-SITE.vercel.app E2E_EMAIL=teste@exemplo.com E2E_SENHA='senha-da-conta-teste' node scripts/e2e.mjs
   ```
3. Leia o resultado: cada passo mostra `OK` ou `FALHA` (login, Home com capas, página do filme, /status). Se qualquer um falhar, o comando termina com erro.
4. Rode depois de cada deploy grande. Não guarde a senha em arquivo nem no GitHub.

## 2. Segurança
- Rode `supabase/auditoria-seguranca.sql` no SQL Editor (só lê). Resultados 1, 2, 3 e 6 devem vir vazios; no 5 só você deve aparecer como admin. Se algo aparecer, me mande o resultado (sem chaves).
- Login e PIN agora esperam 30 s após 5 erros, 5 min após 8 e 30 min após 12.

## 3. Monitoramento
- Rode `supabase/MELHORIAS-8.sql` (troque SEU-SITE e SEU_CRON_SECRET): batimento diário em `/api/ping`, backup semanal, resumo semanal do admin.
- UptimeRobot (grátis): crie conta → Add New Monitor → tipo HTTP(s) → URL `https://SEU-SITE.vercel.app/api/ping` → intervalo 5 min → adicione seu e-mail em Alert Contacts. Ele avisa por e-mail se o site ou o Supabase caírem.

## 4. Backup
- Automático: domingo 01h (Brasília), arquivo `catalogo-AAAA-MM-DD.json` no Supabase → Storage → bucket `backups` (guarda os 8 últimos). Baixe de lá quando quiser.
- Manual: Admin → Backup do catálogo.

## 5. Qualidade do vídeo
`ALTURA=720 bash scripts/converter-videos.sh "/pasta/dos/filmes"` → gera MP4 H.264 + AAC com faststart (e 720p, opcional) em `<pasta>/convertidos`. Envie ao Archive.org e troque o link em Admin → Links fora do ar / Editar título.

## 6. Domínio próprio
1. Compre o domínio (Registro.br, Namecheap…). 2. Vercel → projeto → Settings → Domains → Add → siga os registros DNS que ela mostrar. 3. Atualize `NEXT_PUBLIC_SITE_URL` na Vercel e os endereços nos agendamentos do SQL. 4. No Supabase → Authentication → URL Configuration, inclua o domínio novo. 5. Quem instalou o app precisa reinstalar.
