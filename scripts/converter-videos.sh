#!/usr/bin/env bash
# Converte vídeos para H.264 + AAC (toca em QUALQUER navegador/celular/TV).
# Só converte o que não está em H.264. Os originais NÃO são apagados.
#
# Passo a passo:
#   1) Instale o ffmpeg (Ubuntu/Debian):  sudo apt install ffmpeg
#   2) No terminal, na pasta dos filmes:
#        bash /caminho/do/projeto/scripts/converter-videos.sh "/mnt/Séries/MeusFilmes"
#      (opcional) limitar a 720p para economizar banda:  ALTURA=720 bash .../converter-videos.sh "/pasta"
#   3) Os arquivos convertidos ficam em  <pasta>/convertidos/
#   4) Envie os convertidos ao Archive.org e atualize a coluna `url` do filme.
set -euo pipefail
PASTA="${1:-.}"
SAIDA="$PASTA/convertidos"
mkdir -p "$SAIDA"
shopt -s nullglob nocaseglob
for f in "$PASTA"/*.mp4 "$PASTA"/*.mkv "$PASTA"/*.avi "$PASTA"/*.mov; do
  nome="$(basename "${f%.*}")"
  codec="$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of csv=p=0 "$f" || echo desconhecido)"
  if [ "$codec" = "h264" ] && [[ "${f,,}" == *.mp4 ]]; then
    # Já é H.264: só garante o "faststart" (o vídeo começa a tocar na hora, sem baixar o arquivo todo). Rápido: não recodifica.
    echo "Ajustando faststart (H.264): $f"
    ffmpeg -nostdin -y -i "$f" -c copy -movflags +faststart "$SAIDA/$nome.mp4"
    continue
  fi
  echo "Convertendo ($codec): $f"
  ffmpeg -nostdin -y -i "$f" -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p ${ALTURA:+-vf scale=-2:$ALTURA} \
    -c:a aac -b:a 128k -movflags +faststart "$SAIDA/$nome.mp4"
done
echo "Pronto. Convertidos em: $SAIDA"
