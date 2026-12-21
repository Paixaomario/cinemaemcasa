# Guia de finalização

## 1. Teste automático (scripts/e2e.mjs) — passo a passo
Use SEMPRE uma conta de TESTE (crie uma em Cadastro; nunca a sua conta oficial/admin).
1. Na pasta do projeto, rode uma vez (o Playwright NÃO faz parte do projeto, por isso `--no-save`):
   `npm install --no-save playwright` e depois `npx playwright install chromium`.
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

## 7. E-mails profissionais (Supabase)
1. Crie conta grátis no Resend (resend.com; 3.000 e-mails/mês, 100/dia) e verifique um domínio seu (precisa do domínio próprio do item 6). Gere uma API key.
2. Supabase → Authentication → Emails → SMTP Settings → Enable custom SMTP. Host `smtp.resend.com`, porta `465`, usuário `resend`, senha = a API key do Resend, remetente `nao-responda@SEU-DOMINIO`, nome `Cinema em Casa`.
3. Supabase → Authentication → Emails → Templates: para cada modelo (Confirm signup, Reset password, Magic link, Change email, Invite user) cole o HTML da pasta `supabase/emails/` e use o assunto que está na primeira linha de cada arquivo.
4. Supabase → Authentication → URL Configuration: confira Site URL = endereço do site.
Observação: o Supabase NÃO envia e-mail por "senha errada". Para "alertar o dono da conta após várias tentativas" é preciso código próprio (posso fazer usando o Resend).

## 8. Teste automático sozinho (GitHub Actions)
O arquivo `.github/workflows/e2e.yml` roda o teste a cada 6 horas e depois de cada publicação, sem você fazer nada.
1. GitHub → repositório `cinemaemcasa` → Settings → Secrets and variables → Actions → New repository secret. Crie três segredos (digite você mesmo; nunca cole no chat): `E2E_SITE` (https://cinemaemcasa.vercel.app), `E2E_EMAIL` e `E2E_SENHA` (da conta de TESTE).
2. Para enviar o arquivo do workflow pelo `git push`, o token de acesso (PAT) precisa ter a permissão `workflow` (ao criar o token, marque `repo` e `workflow`).
3. Falhou? O GitHub manda e-mail ("Run failed"). Confira em GitHub → Settings → Notifications → Actions que as notificações de falha estão ligadas. As capturas ficam em Actions → a execução → Artifacts.
4. Gasto: ~2 min por execução, cerca de 5 por dia. Cabe folgado nos 2.000 min/mês do plano grátis (e é ilimitado em repositório público).
