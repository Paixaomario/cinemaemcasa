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

## D. Problemas conhecidos (resolver com calma, no final; nada disso tira o site do ar)
**Vídeos que o Archive.org não tem mais** (relatório `--corrigir-links` de 28/12): não é erro de link; o item foi removido ou ficou sem arquivos. Só se resolve com novo upload ou decisão de ocultar, sempre com seu aval.
1. ~485 episódios e ~26 filmes em itens sem arquivos (ex.: Simpsons "todas as temporadas" 397 eps, Arcanjo Renegado T01, Grey's Anatomy T01/T02, Ozark T01, Agatha T01, Homem-Aranha 2 / Sem Volta Para Casa, Pantera Negra Wakanda, King Kong, Cidade de Deus, O Pequeno Príncipe, Cine Gibi 2/3/4/6, Zootopia, A Ressurreição da Múmia).
2. 13 episódios cujo arquivo não existe no item (Dragon Ball DAIMA E13–16, Até o Último Samurai E04, Bat-Família E05, Transformers E13, Territórios E01, Tulsa King S02E08–10 e S03E01, One Piece S01E04). As "sugestões" do relatório são de OUTROS episódios: **não aplicar**.
3. Filme 702 "Por Que Eu Me Casei?": arquivo não encontrado no item.
4. ✅ RESOLVIDO em 29/12: os 221 links que "não abriam" eram só bloqueio temporário; foram corrigidos pela Action "Corrigir links do Archive" (backup em `video_url_backup`; desfazer: `select desfazer_normalizacao_urls();`). Restam em formato antigo só os ~485 sem arquivo no Archive.org (itens 1 a 3).
5. Registrar os itens confirmados como mortos em `video_revisao` (nossa tabela) para o admin ver, sem ocultar nada.
6. Limpar o cadastro: episódios que existem no Archive.org mas não no Supabase (precisa listagem feita no seu PC).
7. Botão "Qualidade econômica" no site: construir quando houver títulos em `video_variantes`.
8. ✅ 29/12: os 480 títulos sem arquivo no Archive.org foram marcados em `video_revisao` (home deixa de sugerir; página do filme mostra o aviso). Lista completa: `titulos_sem_video_485.csv`. Se você re-enviar um título, a marca sai sozinha em até 1 hora (função `limpar_revisao_resolvida`, agendada).
9. ✅ 30/12: títulos sem vídeo agora aparecem como "EM BREVE" (filmes e episódios) e voltam sozinhos: toda segunda o GitHub reconfere o Archive; se o arquivo voltar ou você reenviar, o título é liberado em até 1 hora.
10. ✅ 30/12: catálogo privado (somente logado lê as tabelas de catálogo; servidor usa chave de serviço; desfazer: select reabrir_catalogo_publico();). Busca: lista com sinopse no celular e painel de sinopse na grade (computador/TV).
9. ✅ 29/12: desempenho do banco: avisos de reavaliação por linha (95) e de índices duplicados zerados; 3 políticas repetidas de `cinema` removidas. Backup das definições antigas em `backup_ddl_20261229`. Restam avisos de "várias políticas" em outras tabelas (não mexidos de propósito: poderiam mudar quem enxerga o quê).

## Novidades do lote 1–6 (nada a fazer, só testar)
- Admin > "Erros nos aparelhos" e "Convites".
- Perfil: "Adicionar e-mail" (contas só com usuário) e boas-vindas no primeiro acesso (some depois de usar).
- Detalhe de filme/série: selo "Combina com você" (aparece após assistir 3+ filmes).
- Convidar alguém agora gera link rastreado (`/login?ref=...`).
- TV: login automático espera 2,5 s (digitação com controle é lenta).
- Cartão de link: imagem reduzida (720×378, menos capas) porque o WhatsApp ignora imagens grandes; endereço da imagem mudou (`?v=2`) para furar o cache antigo. Para testar de novo: envie o link e, se ainda mostrar o cartão velho, use o depurador do Facebook ("Scrape Again").

## Lote premium (itens 1–16)
- Novo: saudação + "Me surpreenda" na home; "Seu resumo do ano" (/resumo, aparece em dez/jan); coleções por clima ("Para chorar", "Para rir sem pensar", "Noite de arrepios"); cor da capa tingindo a página do título; selo TOP (nota 8,5+); capas que sobem ao passar o mouse; zoom lento no destaque; títulos em fonte Fraunces; botão "Sessão cinema" (3-2-1 + tela cheia); aviso de offline com "Tentar de novo".
- Já existiam: abertura (splash), esqueletos de carregamento, selo NOVO, entrada suave de páginas, busca por voz, aviso de episódio novo por push.
- Não feitos: transição "capa voando" (exige API ainda instável no Next 14), som na abertura (navegadores bloqueiam áudio automático), "continuar de outro aparelho" (a tabela de progresso não guarda o aparelho).
- Para TESTAR NA TV: abra `/diagnostico` na TV LG; o resultado vai para a tabela erros_cliente (peça para eu ler).

## Correções de 27/12
- Coleções (livros, prisão, Emmy/Oscar…) vinham vazias do TMDB no servidor (tabela `colecoes_salvas`, linhas `:diag`, mostravam `tmdb:0`). Agora: o sistema tenta todas as chaves do TMDB cadastradas e a seção "Baseados em livros" tem reserva própria (lista de adaptações do SEU catálogo). Depois do deploy, abra a home e veja a linha `baseados-livros:diag` em `colecoes_salvas` para saber o motivo exato da falha do TMDB (campo `diag`).
- IMPORTANTE (só você pode checar): na Vercel, confira que `TMDB_API_READ_TOKEN` é o "Token de Acesso de Leitura da API" (começa com `eyJ`), não a chave curta de 32 caracteres.

## Visuais (27/12)
- Novos: logotipo oficial do título (TMDB) nas páginas de filme/série; página por gênero (`/genero/<nome>`, link "Ver tudo ›" em Filmes); fundo ambiente com a cor da capa em destaque; abertura de cinema (cortina preta que abre) ao entrar no player; tema claro experimental (Configurações → Escala de texto).
- Já existiam: elenco com fotos clicável (/ator), barra de progresso nas capas, avatares ilustrados nos perfis, prévia de trailer ao focar/passar o mouse numa capa.

## Visuais, 2ª rodada (27/12)
- Novos: perfis em círculo com brilho dourado ao focar; leque de capas nas coleções; chips Legendado/Áudio nos filmes (só quando há dados); faísca dourada ao adicionar à lista; painel com sinopse/elenco ao pausar (só observa o vídeo; não altera o player); 404 temática ("sessão cancelada"); ícone maskable do app sem cortes.
- Já existiam: números gigantes do Top 10, notificações com capa grande.
- Não feito: confete ao terminar série (não há marca de "série concluída" nos dados); selo 4K (não há resolução no banco).

## Visuais 3 (dez/2026)
- Painel "Áudio / Legendas" nas páginas de filme e série (só mostra o que existe no banco; legenda só conta se houver arquivo).
- Setas nas fileiras (PC), sons suaves (opcional), tema sazonal (opcional), quadradinhos de episódios, reflexo de luz nas capas.
- Acessibilidade: alto contraste, fundo das legendas, tamanho das capas, sons e detalhes sazonais.
- Top 10 da casa mostra "visto por N pessoas"; Minha lista com o item mais recente maior (PC); página do ator com linha do tempo da carreira.
- Cabeçalho adaptável: não se aplica (o app não tem cabeçalho superior).

## Visuais 4 (dez/2026)
- Celular/tablet: reflexo de luz ao aparecer na tela (BrilhoNoScroll), Minha lista em mosaico, vibração leve no Android (VibracaoToque; mesmo botão "Sons e vibração").
- Nova tela /votar ("O que assistir hoje?"): perfis votam em 3 filmes sugeridos; respeita perfil infantil/adolescente; sem tabelas novas.
- Já existiam (não refeitos): PIN por perfil, limite diário e horário infantil, busca por voz, instalação guiada, painel de saúde.
- Legendas em lote: pendente de decisão (ver conversa).

## Player: ajudas externas (dez/2026)
- `components/AjudaPlayer.tsx` (observa o <video>, não altera o Player): botão "Toque para continuar" se o play automático for bloqueado, tela sempre acesa, controles de mídia do sistema, aviso/reconexão em conexão instável e aviso de rede lenta.
- Pendente: versão leve (precisa consultar o Archive.org por Action no GitHub), conexão direta com o GitHub, legendas em lote.
