# CINEMA EM CASA — app nativo para LG webOS

App nativo, instalado oficialmente na lista de apps da sua TV (sem root —
pelo Modo Desenvolvedor da LG), com ícone e splash próprios. Ao abrir, ele
carrega o sistema de verdade — Home, login, busca, player, tudo —
**dentro do próprio app**, nunca no navegador do sistema à parte.

O app em si (`app/index.html`) é só a porta de entrada que a LG exige para
empacotar algo como app nativo: ele troca, instantaneamente, para
`cinemaemcasa.vercel.app`. Todo o sistema (layout, navegação, player) é o
mesmo site que já existe em produção — não há um app "duplicado" para
manter.

## Navegação por controle remoto

Já existe, no próprio site (não neste pacote), um sistema completo de
navegação espacial por setas (`hooks/useSpatialNavigation.ts`, ligado
globalmente por `components/PlatformProvider.tsx`) cobrindo: menu lateral,
fileiras de capas, páginas sem carrossel (detalhes, busca, perfil),
campos de texto e pop-ups. Ele já liga sozinho sempre que o navegador se
identifica como TV (`lib/platform/platformDetect.ts` reconhece `webOS` pelo
user-agent) — inclusive a letra maior de TV (`data-tv`) e o botão Voltar do
controle (`components/TeclaVoltar.tsx`, código 461 no webOS). Teclas de
mídia dedicadas do controle (Play/Pause/Parar/Avançar/Voltar 10s, quando o
controle físico tiver esses botões) são tratadas em
`components/TeclasMidiaTV.tsx`, sem tocar no player.

Ou seja: instalar este app não muda o comportamento do site — ele só some a
etapa de "abrir o navegador manualmente e digitar o endereço".

## Instalar/atualizar na TV (a partir do seu computador)

1. Na TV: abra **Developer Mode**, ligue **Dev Mode Status** e, depois de
   reiniciar, ligue **Key Server** — anote o IP e a senha de 6 caracteres.
2. No seu computador (mesma rede da TV):
   ```bash
   git clone https://github.com/Paixaomario/cinemaemcasa.git   # ou: git pull, se já clonado
   cd cinemaemcasa/webos-launcher
   pip install --break-system-packages cryptography   # Debian/Ubuntu
   python3 scripts/install.py 192.168.10.114           # troque pelo IP da sua TV
   ```
   O script sempre reempacota do zero antes de instalar — não reaproveita
   nada de uma instalação anterior.
3. Depois, na Developer Mode da TV, **desligue o Key Server** (ele dá
   acesso à TV para qualquer um na sua rede enquanto ligado).

## Abrir o app

Sem root, a LG não permite abrir um app sozinho ao ligar nem redefinir o
botão Home — use o ícone "CINEMA EM CASA" na lista de apps da TV, ou um
atalho numérico do controle, quando o seu modelo oferecer essa opção nativa.

## Pendências conhecidas

- **Vídeo não inicia ao abrir um título:** ainda em investigação — pode ser
  o motor de vídeo do navegador embutido da LG (mesma família de problema já
  visto no projetor Android) ou o formato do arquivo. Próximo teste: abrir a
  mesma URL do filme direto no navegador comum da TV, fora deste app, para
  isolar a causa.
- **Ícone de apps/HDMI instalados na TV e painel de recém-chegados/clima:**
  existiam numa versão anterior deste app (um "launcher" próprio antes do
  sistema real). Ficou de fora por pedido explícito, para primeiro garantir
  o sistema em si funcionando bem nativamente no webOS. Pode voltar depois,
  como uma camada por cima do que está aqui.

Ver `THIRD-PARTY-NOTICE.md` para os créditos dos scripts de instalação.
