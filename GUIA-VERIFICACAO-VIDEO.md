# Tela preta — diagnóstico, correção e verificação

## Diagnóstico (o que foi encontrado)
- Catálogo real: **676 filmes + 3.573 episódios** (não 25 mil).
- Itens **antigos** têm `CONV_` no nome (foram convertidos → tocam). Itens **novos** (`paixaoflix-filme-…`, `paixaoflix-serie-…`) **não passam por conversão** → causa mais provável de "imagem some e fica só o som": vídeo **HEVC/H.265, 10-bit ou HDR** (o navegador toca o áudio e não decodifica a imagem). Áudio AC-3/DTS dá o inverso (imagem sem som).
- Segunda causa possível (corrigida): links `iaNNN.us.archive.org/...` de servidor antigo (404 lento). O player agora troca sozinho para `archive.org/download/...` após erro ou 9 s sem carregar.
- 561 filmes sem `duration_seconds` (não causa tela preta; só afeta barra "Continuar").
- Legendas/áudio gravados como lista solta (`["en"]`) em 68 filmes: são ignorados com segurança (sem arquivo, nada a carregar).
- **Não dá para corrigir só no banco:** arquivo HEVC/10-bit/AC-3 precisa ser **reconvertido e reenviado** ao Archive.org. O banco só consegue sinalizar e isolar.

## 1. Rodar a auditoria (no seu computador; só lê)
```
cd /mnt/Séries/cinemaemcasa-main
NEXT_PUBLIC_SUPABASE_URL="https://ebbuobnltsrvqxayrulk.supabase.co" \
NEXT_PUBLIC_SUPABASE_ANON_KEY="(chave anon do Vercel)" \
node scripts/auditar-codec.mjs --novos=40        # comece pelos 40 mais recentes
node scripts/auditar-codec.mjs                   # depois todos (pode parar e continuar)
```
Gera `auditoria-video.csv`. Problemas: `hevc`, `h264-10bit`, `10bit`, `audio-sem-aac`, `404`, `moov-no-fim` (demora a iniciar), `sem-range`.
Para registrar na fila do admin: rode antes o `MELHORIAS-12-video.sql` e use `--gravar` (com `SUPABASE_SERVICE_ROLE_KEY` só no seu terminal).

## 2. SQL (`supabase/MELHORIAS-12-video.sql`)
Cria `video_revisao`, `video_url_backup` e as funções `normalizar_urls_video(simular)` / `desfazer_normalizacao_urls()`. Nada muda no catálogo até você chamar `normalizar_urls_video(false)`; o desfazer só restaura links que você não editou depois.

## 3. Reconverter o que falhou
`ffmpeg -i ENTRADA -c:v libx264 -profile:v high -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart SAIDA.mp4`
(ou `python3 scripts/paixaoflix_validacao.py arquivo.mkv saida.mp4`). Reenvie com o **mesmo nome de arquivo** no mesmo item do Archive; assim o link do banco continua valendo.

## 4. Envios futuros
- Admin → Importar (filmes e séries) agora lê o MP4 e **recusa** HEVC, 10-bit, áudio sem AAC, link morto ou que devolve HTML, explicando o comando de conversão.
- No pipeline Python: chame `garantir_h264_aac()` antes do upload e `validar_url_publicada()` antes de gravar no Supabase (`scripts/paixaoflix_validacao.py`).

## 5. Checklist por aparelho
| Aparelho | H.264 8-bit + AAC | Atenção |
|---|---|---|
| Android Chrome/Brave | ok | HEVC depende do chip; 10-bit falha |
| iPhone/iPad Safari e PWA | ok (HEVC 8-bit costuma tocar) | `playsinline` ativo; autoplay com som só após toque (o player tenta mudo e libera no toque); sem trava de orientação |
| Samsung Tizen | ok até 1080p | 10-bit/AC-3 em MP4 pode falhar; pouca memória: use `Economia` |
| LG webOS | ok | idem; HEVC varia por modelo |
| Android TV/Google TV, Fire TV | ok | evite >1080p e 10-bit |

## 6. Teste manual rápido (2 min)
1. **Celular:** abra um filme novo → imagem+som em 10 s? Arraste a barra (se travar, `sem-range`). Gire a tela.
2. **TV:** abra um filme antigo (`CONV_`) e um novo. Se só o novo falha, é codec.
3. A mensagem "formato (H.265/HEVC ou 10-bit)" aparece em vez de tela preta; o erro vai para Admin → Erros.
4. Admin → Importar com um link de teste HEVC: deve ser recusado.

## 7. Resultado da 1ª auditoria (40 mais recentes) e o que significa
- **Codec: nenhum HEVC.** Todos H.264 (`avc1`). O pipeline `paixaoflix.py` já converte e valida; a hipótese de codec **não** se confirmou.
- `sem-trilha-audio` (40 itens) era **falso alarme** do auditor (caixa moov maior que o trecho lido). Corrigido no script.
- **`http-403` (27 itens: Friends, Ozark, Homem-Aranha…):** o Archive recusa o download para quem **não está logado**. No Archive você abre porque está logado na sua conta. Isso dá tela preta/erro no sistema. Confirme: `curl -sI "LINK" | head -5` (esperado `200/206`; `403` = restrito/removido) e `curl -s https://archive.org/metadata/ITEM | head -c 400` (procure `is_dark`). A versão nova do auditor já diz o motivo (`item-dark-removido`, `item-restrito-so-logado`, `arquivo-nao-esta-no-item`).
- **14 filmes em partes** (`url1,url2`): o banco guarda dois links separados por vírgula; antes o player tentava abrir a string inteira (erro/tela preta). Agora toca a parte 1 e segue para a 2.
- 1 link 404 (Esqueceram de Mim, parte 1 mal encaminhada/ausente).

## 8. "A resource is blocked by OpaqueResponseBlocking" (Firefox)
O Firefox bloqueia um vídeo de OUTRO domínio quando a resposta não é reconhecida como mídia (tipo errado, resposta parcial sem tipo `video/*`, redirecionamento sem CORS). Resultado: o link abre numa aba, mas dentro do site fica preto. O Player agora tenta, em ordem: link do banco → `archive.org/download` → as duas com `crossorigin="anonymous"` (modo CORS, onde o bloqueio não vale). Para ver os cabeçalhos reais de um link: `bash scripts/diagnostico-link.sh "LINK"`.

## 9. Correção de regressão (22/12 noite)
- Voltou a usar primeiro o endereço estável `archive.org/download/...` (o link `iaNNN` gravado no banco pode estar com servidor antigo; o "direto primeiro" quebrou conteúdos antigos).
- A troca de link agora só ocorre quando o navegador acusa **erro** (nunca por tempo). Trocar a cada 9 s interrompia downloads lentos e acabava no modo CORS, que o Archive não libera (erro `blocked by CORS policy` no console).
- Sair do player leva sempre para a Home. Botão "Janela flutuante" visível na barra de controles (fora da TV).
- Ao entrar/sair da tela cheia o vídeo é repintado (evita imagem preta com som).
- Service worker v7: respostas de erro corretas quando a rede cai.

## 10. Tela cheia / tela preta ao sair (23/12)
- A tela cheia agora é sempre a do documento (uma só). Antes o site pedia tela cheia do documento e depois de um elemento por cima; ao sair, a camada do vídeo ficava presa (só som, sem menus).
- Ao sair da tela cheia o `<video>` é recriado no mesmo ponto (volta a tocar do mesmo minuto).
- Botão ✕ de saída sempre visível no canto superior direito do player.
- Títulos na fila `video_revisao` (removidos do Archive, 10-bit, HEVC) mostram aviso claro. Para liberar após consertar: `update video_revisao set ignorado=true where tipo='episodio' and ref_id='5635';` (requer MELHORIAS-13).
