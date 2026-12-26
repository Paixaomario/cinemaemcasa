import { describe, it, expect } from 'vitest';
import { normalizarFaixas } from '../faixas';

describe('normalizarFaixas', () => {
  it('aceita objeto {pt: url}', () => {
    const r = normalizarFaixas({ pt: 'https://x.com/a.vtt' });
    expect(r).toHaveLength(1);
    expect(r[0].url).toBe('https://x.com/a.vtt');
  });
  it('objeto vazio, null e lixo viram lista vazia (sem quebrar)', () => {
    expect(normalizarFaixas({})).toEqual([]);
    expect(normalizarFaixas(null)).toEqual([]);
    expect(normalizarFaixas('x')).toEqual([]);
  });
});

import { listaParaPlayer } from '../faixas';
describe('listaParaPlayer', () => {
  it('objeto vira lista e {} vira lista vazia', () => {
    expect(listaParaPlayer({ pt: 'https://x.com/a.vtt' })).toEqual([{ label: 'Português', srclang: 'pt', lang: 'pt', url: 'https://x.com/a.vtt' }]);
    expect(listaParaPlayer({})).toEqual([]);
    expect(listaParaPlayer(null)).toEqual([]);
  });
  it('lista continua igual', () => {
    const l = [{ lang: 'pt', url: 'u' }];
    expect(listaParaPlayer(l)).toEqual(l);
  });
});
