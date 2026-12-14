'use client';

import { useRouter } from 'next/navigation';
import { useAlexaTvListener } from './useAlexaTvListener';

/**
 * Componente NOVO e isolado — não renderiza nada na tela. Quando a
 * Alexa manda um comando, abre o título pedido (rota de player do app,
 * então a reprodução usa o Player que já existe, sem alterá-lo).
 *
 * Basta colocar <AlexaTvListener /> ao lado do <Player /> (ver
 * INTEGRACAO-ALEXA-TV.md).
 */
export default function AlexaTvListener() {
  const router = useRouter();

  useAlexaTvListener({
    onComando: (comando) => {
      if (comando.href) router.push(comando.href);
    }
  });

  return null;
}
