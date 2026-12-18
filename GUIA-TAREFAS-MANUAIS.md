# Tarefas que só você pode fazer (passo a passo)

## 1. Rotacionar tokens do TMDB (segurança)
1. themoviedb.org → Configurações → API → gere um novo "Token de Leitura da API" e a nova chave.
2. Vercel → Settings → Environment Variables: troque `TMDB_API_READ_TOKEN`, `TMDB_ACCESS_TOKEN` e `NEXT_PUBLIC_TMDB_API_KEY`.
3. Faça um novo deploy (Deployments → ⋯ → Redeploy). Depois apague os tokens antigos no TMDB.

## 2. Conferir o backup semanal
GitHub → repositório → aba **Actions** → "Backup semanal". Veja se há uma execução verde. Se nunca rodou, clique em **Run workflow**. O workflow precisa dos *secrets* `SUPABASE_URL` e `SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions).

## 3. Supabase não pausar
- Vercel → projeto → Settings → Cron Jobs: confirme que `/api/sync-search` (diário) está ativo.
- Se o Supabase mostrar "Project paused", clique em **Restore project** (não perde dados em até 90 dias).

## 4. Vídeos em H.265 (só áudio, sem imagem)
No seu computador (terminal), dentro da pasta do projeto:
```
node scripts/verificar-videos.mjs      # gera relatorio-videos.csv
bash scripts/converter-videos.sh ARQUIVO.mkv   # converte para H.264/AAC
```
Precisa de Node e ffmpeg instalados. Nunca cole esses comandos no navegador.

## 5. Legendas
Painel **/admin/catalogo** → "Filmes sem legenda" lista os títulos. Para cadastrar: coluna `subtitles` da tabela `cinema`, no formato `{"pt":"https://.../arquivo.vtt"}` (arquivo .vtt, não .srt).

## 6. Avisos push no celular (opcional)
1. No computador: `npx web-push generate-vapid-keys`.
2. Vercel → variáveis: `NEXT_PUBLIC_AVISOS_PUBLICA` (chave pública) e `AVISOS_PRIVADA` (chave privada, secreta) e `SUPABASE_SERVICE_ROLE_KEY` (Supabase → Settings → API → service_role; nunca cole em chat ou código).
3. Redeploy. No sino de novidades aparecerá "Avisar neste aparelho…". No iPhone só funciona com o app instalado na tela inicial (iOS 16.4+).

## 7. Login da TV por QR code
Precisa de `SUPABASE_SERVICE_ROLE_KEY` na Vercel (passo 6.2). Sem ela, o botão mostra o código mas o celular não consegue autorizar.
