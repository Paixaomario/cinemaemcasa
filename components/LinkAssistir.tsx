'use client';

import Link from 'next/link';
import { entrarTelaCheia } from '@/lib/telaCheia';

// Link para a página do player que, no mesmo toque, já entra em tela
// cheia/paisagem — o filme começa direto, sem apertar play de novo.
export function LinkAssistir({
  href,
  className,
  children,
  ...resto
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
} & Record<string, unknown>) {
  return (
    <Link href={href} prefetch={false} className={className} onClick={entrarTelaCheia} {...resto}>
      {children}
    </Link>
  );
}
