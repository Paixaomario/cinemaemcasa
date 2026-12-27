/** Cor viva dominante de uma imagem ("r, g, b"), lida no navegador numa miniatura 12x12. null se o servidor da imagem não permitir. */
export function corDominante(url: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = c.height = 12;
          const x = c.getContext('2d');
          if (!x) return resolve(null);
          x.drawImage(img, 0, 0, 12, 12);
          const d = x.getImageData(0, 0, 12, 12).data;
          let r = 0, g = 0, b = 0, peso = 0;
          for (let i = 0; i < d.length; i += 4) {
            const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
            if (mx < 25) continue;
            const w = 0.15 + (mx - mn) / 255;
            r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; peso += w;
          }
          resolve(peso > 0 ? `${Math.round(r / peso)}, ${Math.round(g / peso)}, ${Math.round(b / peso)}` : null);
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = url;
    } catch { resolve(null); }
  });
}
