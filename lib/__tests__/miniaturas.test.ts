import { describe, it, expect } from 'vitest';
import { urlSprite, posicaoQuadro } from '../miniaturas';

describe('miniaturas', () => {
  it('troca a extensão por -thumbs.jpg', () => {
    expect(urlSprite('https://archive.org/download/item/Filme.mp4')).toBe('https://archive.org/download/item/Filme-thumbs.jpg');
    expect(urlSprite('http://x.com/a.MKV?x=1')).toBe('https://x.com/a-thumbs.jpg');
  });
  it('devolve null quando não há extensão de vídeo', () => {
    expect(urlSprite('https://x.com/video')).toBeNull();
    expect(urlSprite(null)).toBeNull();
  });
  it('calcula o quadro da grade 10x10', () => {
    expect(posicaoQuadro(0, 1000)).toBe('-0px -0px');
    expect(posicaoQuadro(15, 1000)).toBe('-160px -0px'); // quadro 1
    expect(posicaoQuadro(105, 1000)).toBe('-0px -90px'); // quadro 10
    expect(posicaoQuadro(5000, 1000)).toBe('-1440px -810px'); // limita ao último (99)
    expect(posicaoQuadro(10, 0)).toBe('0px 0px');
  });
});
