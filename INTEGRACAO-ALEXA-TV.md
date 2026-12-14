# Integração Alexa → TV LG (isolada)

Nenhum arquivo existente foi alterado (nem `api/alexa.js`, nem o player, nem o Assistir Junto).
Arquivos **novos**:

| Arquivo | Função |
|---|---|
| `app/api/alexa-tv/route.js` | A Skill chama; procura filme/série no Supabase e grava o comando em `alexa_tv_comandos` |
| `components/useAlexaTvListener.js` (+ `.d.ts`) | Hook que escuta a tabela via Realtime (mesmo padrão do Assistir Junto) |
| `components/AlexaTvListener.tsx` | Componente sem visual que usa o hook e abre o título pedido |
| `supabase/alexa_tv_comandos.sql` | Cria a tabela **nova** + RLS + Realtime |

## Passo a passo

1. **Supabase → SQL Editor:** cole e rode `supabase/alexa_tv_comandos.sql`.
2. **Vercel → Settings → Environment Variables** (e depois Redeploy):
   - `SUPABASE_SERVICE_ROLE_KEY` = chave service_role (somente servidor; nunca no código nem no chat)
   - `ALEXA_TV_TOKEN` = uma senha qualquer (a Skill envia junto)
3. **Teste sem a Alexa** (navegador):
   `https://SEU-SITE.vercel.app/api/alexa-tv?titulo=Matrix&token=SUA_SENHA`
   → deve responder `{"sucesso":true,...}` e uma linha aparece na tabela.
4. **Skill da Alexa:** faça a Lambda/HTTP chamar a URL acima (GET) com o nome falado em `titulo`.
5. **Colar o listener** (único ponto de contato com arquivos existentes — opcional e só 2 linhas por arquivo):

### Onde colar

**`app/filmes/[id]/assistir/page.tsx`** — importe e coloque ao lado do `<Player />`:

```tsx
import AlexaTvListener from '@/components/AlexaTvListener';
...
  return (
    <>
      <Player ... />            {/* seu Player, sem nenhuma alteração */}
      <AlexaTvListener />
    </>
  );
```

**`app/series/[id]/assistir/[episodioId]/page.tsx`** — idem.

O listener não toca em `Player.tsx`: apenas chama `router.push(href)` quando chega um comando, e a rota normal do
player abre o título. Para a TV reagir **em qualquer tela** (Home, Filmes…), em vez de só no player, coloque
`<AlexaTvListener />` uma vez em `app/layout.tsx` dentro do `<body>`.

## Segurança / limites
- Sem `ALEXA_TV_TOKEN` a rota fica aberta; defina sempre.
- A tabela é só de leitura pública (a TV precisa ler). Escrita só via service_role no servidor.
- Comandos com mais de 60 s são ignorados (TV ligada tarde não abre filme antigo).
- Todo aparelho com o listener montado reage (celular também). Se quiser só a TV, monte o componente apenas no layout da TV.
- Séries: abre o T01E1 (mesma regra do `api/alexa.js`).
- Os navegadores só permitem tela cheia/som após um toque; na TV o controle remoto conta como interação.
