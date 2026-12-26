# Pendências que dependem de você (fazer tudo de uma vez)

Atualizado em 25/12/2026. Tudo o que eu podia fazer sozinho já foi feito. Falta só isto:

## A. Rápidas (cada uma leva poucos minutos)
1. **Supabase → Authentication → Sign In / Providers → Email → ligar "Prevent use of leaked passwords"** (proteção contra senhas vazadas).
2. **GitHub → Actions → "Auditoria de vídeos" → Run workflow** (precisa dos secrets `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`, os mesmos do backup semanal). Depois me avise: eu leio o relatório e corrijo/oculto os links mortos.
3. **Testar na LG webOS** após o deploy: abrir o site, navegar uns minutos e me dizer se a velocidade melhorou (Painel de saúde → "Velocidade de abertura" mostra os números).
4. **Filme 357 "Impacto Brutal" (1988):** me diga o título original (ou o ano/país) para eu escrever a sinopse.

## B. Marcas de abertura das séries (botão "Pular abertura")
No computador que tem **ffmpeg** e **Node 18+**, dentro da pasta do projeto:
```
NEXT_PUBLIC_SUPABASE_URL="https://ebbuobnltsrvqxayrulk.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="(sua chave service_role, só no terminal)" \
node scripts/detectar-aberturas.mjs --max=5          # teste: só mostra o que achou
node scripts/detectar-aberturas.mjs --gravar          # grava de verdade (séries que já têm marca são puladas)
```
O script compara o áudio dos primeiros episódios de cada série e acha a vinheta que se repete. Confira 2 ou 3 séries no site; se alguma ficar errada, ajuste em Admin → Editar série.

## C. Erros de tela ("Algo deu errado")
Agora o aparelho registra o erro sozinho na tabela `erros_cliente`. Se aparecer de novo, **não precisa copiar nada**: me diga a hora aproximada e eu leio a causa no banco.

## D. Deixadas para o final (combinado)
1. **Testes automáticos Playwright a cada commit:** criar no GitHub (Settings → Secrets → Actions) `E2E_SITE` (https://cinemaemcasa.vercel.app), `E2E_EMAIL` e `E2E_SENHA` (use uma conta de TESTE).
2. **Teste mensal de restauração do backup:** me avise e eu monto o procedimento e o workflow.
3. **Domínio próprio + e-mails de cadastro/recuperação (Resend) + alertas de limite do plano gratuito:** você escolhe o domínio e cria a conta no Resend; eu configuro o resto.
4. **Ajuste fino do Sentry:** depois de uns dias de uso, olhamos o que ele registrou.
