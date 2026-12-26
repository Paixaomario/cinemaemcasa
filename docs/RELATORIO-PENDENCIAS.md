# Pendências que dependem de você (fazer tudo de uma vez)

Atualizado em 25/12/2026. Tudo o que eu podia fazer sozinho já foi feito. Falta só isto:

## A. Rápidas (cada uma leva poucos minutos)
1. **Supabase → Authentication → Sign In / Providers → Email → ligar "Prevent use of leaked passwords"** (proteção contra senhas vazadas).
2. **GitHub → Actions → "Auditoria de vídeos" → Run workflow** (precisa dos secrets `NEXT_PUBLIC_SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`, os mesmos do backup semanal). Depois me avise: eu leio o relatório e corrijo/oculto os links mortos.
3. **Testar na LG webOS** após o deploy: abrir o site, navegar uns minutos e me dizer se a velocidade melhorou (Painel de saúde → "Velocidade de abertura" mostra os números).
4. **Filme 357 "Impacto Brutal" (1988):** me diga o título original (ou o ano/país) para eu escrever a sinopse.

## A2. Depois do deploy: testar o cartão do link
1. Envie `https://cinemaemcasa.vercel.app` para você mesmo no WhatsApp e confira imagem, título e descrição. Se aparecer o link antigo (sem imagem), o WhatsApp guardou a prévia: limpe em https://developers.facebook.com/tools/debug/ (colar o link e "Scrape Again") e envie de novo.
2. Teste também o link de um filme (`.../filmes/123`) e de um filme adulto (deve mostrar o cartão geral).
3. Opcional: na Vercel, crie a variável `NEXT_PUBLIC_SITE_URL` com o endereço final do sistema (muito útil se você trocar para domínio próprio).

## B. Erros de tela ("Algo deu errado")
Agora o aparelho registra o erro sozinho na tabela `erros_cliente`. Se aparecer de novo, **não precisa copiar nada**: me diga a hora aproximada e eu leio a causa no banco.

## C. Deixadas para o final (combinado)
1. **Testes automáticos Playwright a cada commit:** criar no GitHub (Settings → Secrets → Actions) `E2E_SITE` (https://cinemaemcasa.vercel.app), `E2E_EMAIL` e `E2E_SENHA` (use uma conta de TESTE).
2. **Teste mensal de restauração do backup:** me avise e eu monto o procedimento e o workflow.
3. **Domínio próprio + e-mails de cadastro/recuperação (Resend) + alertas de limite do plano gratuito:** você escolhe o domínio e cria a conta no Resend; eu configuro o resto.
4. **Ajuste fino do Sentry:** depois de uns dias de uso, olhamos o que ele registrou.

## Novidades do lote 1–6 (nada a fazer, só testar)
- Admin > "Erros nos aparelhos" e "Convites".
- Perfil: "Adicionar e-mail" (contas só com usuário) e boas-vindas no primeiro acesso (some depois de usar).
- Detalhe de filme/série: selo "Combina com você" (aparece após assistir 3+ filmes).
- Convidar alguém agora gera link rastreado (`/login?ref=...`).
- TV: login automático espera 2,5 s (digitação com controle é lenta).
- Cartão de link: imagem reduzida (720×378, menos capas) porque o WhatsApp ignora imagens grandes; endereço da imagem mudou (`?v=2`) para furar o cache antigo. Para testar de novo: envie o link e, se ainda mostrar o cartão velho, use o depurador do Facebook ("Scrape Again").
