import { describe, it, expect } from 'vitest';
import {
  categoriasDoTitulo,
  construirListaCategorias,
  CATEGORIAS_BASE,
  CATEGORIAS_FILMES
} from '../categorias';

describe('categoriasDoTitulo', () => {
  const lista = construirListaCategorias(['Marvel']);

  it('reconhece uma única categoria', () => {
    expect(categoriasDoTitulo('Ação', lista)).toEqual(['Ação']);
  });
  it('reconhece várias separadas por vírgula ou barra', () => {
    expect(categoriasDoTitulo('Ação, Aventura', lista)).toEqual(['Ação', 'Aventura']);
    expect(categoriasDoTitulo('Ação/Aventura', lista)).toEqual(['Ação', 'Aventura']);
  });
  it('ignora acento e maiúsculas', () => {
    expect(categoriasDoTitulo('AÇÃO', lista)).toEqual(['Ação']);
  });
  it('reconhece categoria nova (Marvel)', () => {
    expect(categoriasDoTitulo('Ação, marvel', lista)).toEqual(['Ação', 'Marvel']);
  });
  it('ignora categoria fora da lista e não repete', () => {
    expect(categoriasDoTitulo('Inexistente', lista)).toEqual([]);
    expect(categoriasDoTitulo('Ação, ação', lista)).toEqual(['Ação']);
  });
  it('campo nulo/vazio', () => {
    expect(categoriasDoTitulo(null, lista)).toEqual([]);
    expect(categoriasDoTitulo('', lista)).toEqual([]);
  });
});

describe('construirListaCategorias', () => {
  it('sem categorias novas: base + Adulto no fim', () => {
    const l = construirListaCategorias([]);
    expect(l.slice(0, CATEGORIAS_BASE.length)).toEqual([...CATEGORIAS_BASE]);
    expect(l[l.length - 1]).toBe('Adulto');
  });
  it('novas entram em ordem alfabética, antes de Adulto, depois das base', () => {
    const l = construirListaCategorias(['Marvel', 'DC', 'Ação', 'Adulto', 'Álbum, Zumbi']);
    const iTerror = l.indexOf('Terror');
    expect(l.slice(iTerror + 1)).toEqual(['Álbum', 'DC', 'Marvel', 'Zumbi', 'Adulto']);
  });
  it('não duplica base (ignora acento/caixa)', () => {
    const l = construirListaCategorias(['acao', 'COMEDIA', 'adulto']);
    expect(l.length).toBe(CATEGORIAS_BASE.length + 1);
  });
  it('lista fixa sem duplicatas', () => {
    expect(new Set(CATEGORIAS_FILMES).size).toBe(CATEGORIAS_FILMES.length);
  });
});
