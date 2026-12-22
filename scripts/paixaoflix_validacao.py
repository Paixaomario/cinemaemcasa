#!/usr/bin/env python3
"""
Validação para o pipeline de envio ao Archive.org (use ANTES de enviar / gravar no Supabase).
Não achei o paixaoflix.py no projeto; este módulo é plug-and-play: importe e chame
  garantir_h264_aac(entrada, saida)  ->  devolve o caminho do arquivo pronto (converte só se precisar)
Requer ffmpeg/ffprobe instalados.  Uso direto:  python3 paixaoflix_validacao.py filme.mkv [saida.mp4]
"""
import json, subprocess, sys, os, re

def sonda(arq):
    out = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_streams", "-show_format", arq],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)

def diagnostico(arq):
    """Lista de problemas que dariam tela preta/sem som em navegador, celular ou TV."""
    info = sonda(arq); probs = []
    v = [s for s in info["streams"] if s["codec_type"] == "video" and s.get("disposition", {}).get("attached_pic", 0) == 0]
    a = [s for s in info["streams"] if s["codec_type"] == "audio"]
    if not v: return ["sem-video"]
    v = v[0]
    if v["codec_name"] != "h264": probs.append(f"video-{v['codec_name']}")
    if v.get("pix_fmt", "yuv420p") != "yuv420p": probs.append(f"pix_fmt-{v.get('pix_fmt')}")
    if v.get("profile", "").lower() not in ("high", "main", "baseline", "constrained baseline"): probs.append(f"perfil-{v.get('profile')}")
    if int(v.get("level", 0) or 0) > 51: probs.append("level-alto")
    if v.get("color_transfer") in ("smpte2084", "arib-std-b67"): probs.append("hdr")
    if not a: probs.append("sem-audio")
    elif a[0]["codec_name"] != "aac": probs.append(f"audio-{a[0]['codec_name']}")
    if a and int(a[0].get("channels", 2)) > 6: probs.append("audio-muitos-canais")
    if not info["format"]["format_name"].startswith("mov"): probs.append("container-nao-mp4")
    return probs

def faststart(arq):
    """True se o 'moov' vem antes do 'mdat' (começa a tocar sem baixar tudo)."""
    with open(arq, "rb") as f:
        dados = f.read(2_000_000)
    i, j = dados.find(b"moov"), dados.find(b"mdat")
    return 0 <= i < (j if j >= 0 else 10**12)

def garantir_h264_aac(entrada, saida=None, altura_max=1080):
    saida = saida or re.sub(r"\.[^.]+$", "", entrada) + "_h264.mp4"
    probs = diagnostico(entrada)
    if not probs and entrada.lower().endswith(".mp4") and faststart(entrada):
        return entrada  # já está bom
    vf = f"scale=-2:'min({altura_max},ih)',format=yuv420p"
    cmd = ["ffmpeg", "-y", "-i", entrada, "-map", "0:v:0", "-map", "0:a:0?", "-vf", vf,
           "-c:v", "libx264", "-profile:v", "high", "-level", "4.1", "-preset", "medium", "-crf", "21",
           "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-movflags", "+faststart", saida]
    subprocess.run(cmd, check=True)
    resto = diagnostico(saida)
    if resto: raise RuntimeError(f"Conversão ainda com problema: {resto}")
    return saida

def validar_url_publicada(url):
    """Depois do upload: o link responde, aceita Range e é mp4 (use antes de gravar a URL no Supabase)."""
    import urllib.request
    if not re.match(r"^https://\S+\.mp4(\?\S*)?$", url, re.I): raise ValueError("URL inválida (precisa ser https e .mp4)")
    req = urllib.request.Request(url, headers={"Range": "bytes=0-1023"})
    with urllib.request.urlopen(req, timeout=20) as r:
        if r.status not in (200, 206): raise RuntimeError(f"HTTP {r.status}")
        if "text/html" in (r.headers.get("Content-Type") or ""): raise RuntimeError("o link devolve página HTML, não vídeo")
        if r.status == 200: print("aviso: servidor não respondeu Range (avançar/retomar pode falhar)")
    return True

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    p = diagnostico(sys.argv[1]); print("Problemas:", p or "nenhum", "| faststart:", faststart(sys.argv[1]) if sys.argv[1].lower().endswith(".mp4") else "n/a")
    if p or len(sys.argv) > 2: print("Pronto:", garantir_h264_aac(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None))
