#!/usr/bin/env bash
# Diagnóstico de UM link de vídeo, do jeito que o navegador pede (Range + Origin).
# Uso: bash scripts/diagnostico-link.sh "https://archive.org/download/ITEM/arquivo.mp4"
# Mostra cada redirecionamento (status, tipo, CORS, Range) e os primeiros bytes (deve começar com "ftyp").
U="${1:?informe o link}"
ORIGEM="${ORIGEM:-https://cinemaemcasa.vercel.app}"
echo "== Cabeçalhos (seguindo redirecionamentos) =="
curl -sS -L -m 30 -o /dev/null -D - -H "Range: bytes=0-1023" -H "Origin: $ORIGEM" "$U" \
 | grep -iE '^(HTTP|location|content-type|content-length|content-range|accept-ranges|access-control-allow-origin|access-control-expose|x-content-type-options|content-disposition)' 
echo; echo "== Primeiros bytes (o 5º ao 8º devem ser 'ftyp') =="
curl -sS -L -m 30 -H "Range: bytes=0-31" "$U" | head -c 32 | xxd | head -3
echo; echo "== Sem Range (alguns servidores falham) =="
curl -sS -L -m 30 -o /dev/null -w "status=%{http_code} tipo=%{content_type} tamanho=%{size_download}\n" --max-filesize 2000 "$U" 2>&1 | tail -1
