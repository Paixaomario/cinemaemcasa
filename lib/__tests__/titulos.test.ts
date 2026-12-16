import { describe, expect, it } from 'vitest';
import { formatarTituloSecao } from '../titulos';

describe('formatarTituloSecao', () => {
  it('padroniza maiúsculas/minúsculas', () => {
    expect(formatarTituloSecao('O DINHEIRO IMPORTA')).toBe('O Dinheiro Importa');
    expect(formatarTituloSecao('celebrando o natal')).toBe('Celebrando o Natal');
    expect(formatarTituloSecao('Como é bom ser criança')).toBe('Como É Bom Ser Criança');
    expect(formatarTituloSecao('romances inspiradores')).toBe('Romances Inspiradores');
    expect(formatarTituloSecao('Top 10 séries')).toBe('Top 10 Séries');
    expect(formatarTituloSecao('Lançamento 2026')).toBe('Lançamento 2026');
  });
});
