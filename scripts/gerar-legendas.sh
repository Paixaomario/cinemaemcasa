#!/usr/bin/env bash
# Gera legendas (.vtt) automaticamente, NO SEU COMPUTADOR, com o Whisper (grátis, sem internet depois de instalado).
#
# Preparação (uma vez):
#   sudo apt install ffmpeg python3-pip
#   pip install --break-system-packages -U openai-whisper
#
# Uso:
#   bash scripts/gerar-legendas.sh "/mnt/Séries/MeusFilmes" pt     # áudio em português  -> NOME.pt.vtt
#   bash scripts/gerar-legendas.sh "/mnt/Séries/MeusFilmes" en     # áudio em inglês     -> NOME.en.vtt
#
# IMPORTANTE (limite real): o Whisper escreve a legenda NO MESMO IDIOMA falado no filme.
# Ele não traduz para português um filme em inglês (só para inglês). Por isso use o idioma do áudio.
# Em computador sem placa de vídeo é LENTO (um filme pode levar horas): deixe rodando à noite.
#
# Depois: envie cada NOME.<idioma>.vtt ao Archive.org (mesmo item do vídeo) e, no Supabase,
# preencha a coluna `subtitles` do filme assim (troque pelo link do arquivo):
#   {"pt":"https://archive.org/download/ITEM/NOME.pt.vtt"}
set -euo pipefail
PASTA="${1:-.}"
IDIOMA="${2:-pt}"
MODELO="${MODELO:-small}"   # tiny (rápido) | base | small (recomendado) | medium (melhor, mais lento)
command -v whisper >/dev/null || { echo "Whisper não instalado. Veja a preparação no topo deste arquivo."; exit 1; }
shopt -s nullglob nocaseglob
for f in "$PASTA"/*.mp4 "$PASTA"/*.mkv "$PASTA"/*.avi "$PASTA"/*.mov; do
  base="${f%.*}"
  saida="$base.$IDIOMA.vtt"
  if [ -f "$saida" ]; then echo "Já existe: $saida"; continue; fi
  echo "Transcrevendo ($IDIOMA, modelo $MODELO): $f"
  tmp="$(mktemp -d)"
  whisper "$f" --language "$IDIOMA" --model "$MODELO" --task transcribe --output_format vtt --output_dir "$tmp" >/dev/null
  mv "$tmp"/*.vtt "$saida"
  rmdir "$tmp"
  echo "Criado: $saida"
done
echo "Pronto. Envie os arquivos .vtt ao Archive.org e preencha a coluna subtitles (veja o topo do script)."
