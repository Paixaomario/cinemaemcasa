'use client';
import { useState } from 'react';

const URL_PADRAO =
'https://archive.org/download/paixaoflix-after-depois-da-verdade/after-depois-da-verdade.mp4';

export default function TestePlayerPage() {
const [url, setUrl] = useState(URL_PADRAO);
const [status, setStatus] = useState('aguardando');

return (
<main className="min-h-screen bg-black text-white p-6 flex flex-col gap-4">
  <div className="flex gap-2">
    <input
      className="flex-1 bg-zinc-900 border border-zinc-700 px-3 py-2 rounded text-sm"
      value={url}
      onChange={(e) => setUrl(e.target.value)}
    />
    <button
      className="bg-red-600 px-4 py-2 rounded text-sm font-medium"
      onClick={() => {
        setStatus('carregando');
        const v = document.getElementById('vid-teste') as HTMLVideoElement | null;
        if (v) {
          v.load();
          v.play().catch((err) => setStatus(`play-erro: ${err.message}`));
        }
      }}
    >
      Testar
    </button>
  </div>
  <p className="text-xs text-zinc-400">Status: {status}</p>
  <video
    id="vid-teste"
    src={url}
    controls
    playsInline
    preload="metadata"
    className="w-full max-w-4xl bg-black"
    onLoadedMetadata={() => setStatus('metadata-ok')}
    onPlaying={() => setStatus('reproduzindo')}
    onError={(e) => {
      const v = e.currentTarget;
      setStatus(`media-error code=${v.error?.code ?? 'desconhecido'}`);
    }}
  />
</main>
);
}
