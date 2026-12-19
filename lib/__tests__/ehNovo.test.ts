import { describe, it, expect } from 'vitest';
import { ehNovo } from '../ehNovo';

const agora = new Date('2026-12-19T12:00:00Z').getTime();
describe('ehNovo', () => {
  it('novo se adicionado há menos de 14 dias', () => {
    expect(ehNovo('2026-12-10T00:00:00Z', agora)).toBe(true);
  });
  it('não é novo depois de 14 dias', () => {
    expect(ehNovo('2026-11-20T00:00:00Z', agora)).toBe(false);
  });
  it('ignora vazio, inválido e datas no futuro', () => {
    expect(ehNovo(null, agora)).toBe(false);
    expect(ehNovo('', agora)).toBe(false);
    expect(ehNovo('lixo', agora)).toBe(false);
    expect(ehNovo('2027-01-01T00:00:00Z', agora)).toBe(false);
  });
});
