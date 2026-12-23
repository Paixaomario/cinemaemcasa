export function normalizarImagem(url?: string | null): string | undefined {
if (!url) return undefined;
const u = url.trim();
if (!u) return undefined;
if (u.includes('archive.org/download/') && u.endsWith('.mp4')) return undefined;
if (u.startsWith('http://') || u.startsWith('https://')) return u;
if (u.startsWith('//')) return `https:${u}`;
if (u.startsWith('www.')) return `https://${u}`;
return u;
}

export function normalizarUrlVideo(url?: string | null): string {
if (!url) return '';
const u = url.trim();
if (!u) return '';
if (u.startsWith('http://') || u.startsWith('https://')) return u;
if (u.startsWith('//')) return `https:${u}`;
if (u.startsWith('www.')) return `https://${u}`;
return u;
}
