import { describe, expect, it } from 'vitest';
import { nivelPorVelocidade } from '../qualidadeAuto';

describe('nivelPorVelocidade', () => {
  it('escolhe pelo tamanho da banda', () => {
    expect(nivelPorVelocidade(80)).toBe('');
    expect(nivelPorVelocidade(20)).toBe('');
    expect(nivelPorVelocidade(8)).toBe('media');
    expect(nivelPorVelocidade(3)).toBe('economica');
    expect(nivelPorVelocidade(1)).toBe('minima');
  });
  it('respeita economia de dados e redes móveis lentas', () => {
    expect(nivelPorVelocidade(80, { economiaDados: true })).toBe('economica');
    expect(nivelPorVelocidade(8, { economiaDados: true })).toBe('economica');
    expect(nivelPorVelocidade(1, { economiaDados: true })).toBe('minima');
    expect(nivelPorVelocidade(80, { tipo: '3g' })).toBe('economica');
    expect(nivelPorVelocidade(80, { tipo: '2g' })).toBe('minima');
  });
});
