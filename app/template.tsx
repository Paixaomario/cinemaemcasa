'use client';

// Cada página entra com um fade + leve subida (re-executa a cada navegação).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="entrada-pagina">{children}</div>;
}
