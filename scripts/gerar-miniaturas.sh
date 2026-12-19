#!/usr/bin/env bash
# Gera a imagem de miniaturas (prévia ao passar o mouse/dedo na barra de progresso).
# Para cada vídeo NOME.mp4 cria NOME-thumbs.jpg  (grade 10x10 de 160x90 = 100 quadros).
#
# Passo a passo:
#   1) sudo apt install ffmpeg
#   2) bash scripts/gerar-miniaturas.sh "/mnt/Séries/MeusFilmes"
#   3) Envie cada NOME-thumbs.jpg ao MESMO item do Archive.org onde está NOME.mp4
#      (mesma pasta, mesmo nome + "-thumbs.jpg"). Não precisa mudar nada no banco:
#      o player procura sozinho  <endereço-do-vídeo>-thumbs.jpg  e, se não achar,
#      mostra só o tempo (como antes).
# Os vídeos originais não são alterados.
set -euo pipefail
PASTA="${1:-.}"
shopt -s nullglob nocaseglob
for f in "$PASTA"/*.mp4 "$PASTA"/*.mkv "$PASTA"/*.avi "$PASTA"/*.mov; do
  base="${f%.*}"
  saida="$base-thumbs.jpg"
  if [ -f "$saida" ]; then echo "Já existe: $saida"; continue; fi
  dur="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f" | cut -d. -f1)"
  if [ -z "$dur" ] || [ "$dur" -lt 100 ]; then echo "Pulando (duração inválida): $f"; continue; fi
  intervalo=$(( dur / 100 ))
  [ "$intervalo" -lt 1 ] && intervalo=1
  echo "Gerando: $saida (1 quadro a cada ${intervalo}s)"
  ffmpeg -nostdin -y -v error -i "$f" -an -sn \
    -vf "fps=1/${intervalo},scale=160:90:force_original_aspect_ratio=decrease,pad=160:90:(ow-iw)/2:(oh-ih)/2,tile=10x10" \
    -frames:v 1 -q:v 5 "$saida"
done
echo "Pronto. Envie os arquivos *-thumbs.jpg ao Archive.org (mesmo item do vídeo)."
