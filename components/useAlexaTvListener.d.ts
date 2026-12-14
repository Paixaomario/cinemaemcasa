// Tipos do hook em JavaScript (o projeto tem allowJs desligado).
export interface ComandoAlexaTv {
  id: number;
  titulo: string;
  url: string | null;
  href?: string | null;
  tipo?: string | null;
  created_at?: string;
}

export function useAlexaTvListener(opcoes?: {
  onComando?: (comando: ComandoAlexaTv) => void;
  ativo?: boolean;
}): void;

export default useAlexaTvListener;
