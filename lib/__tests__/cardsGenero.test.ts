import { describe, expect, it } from 'vitest';
import { montarCards } from '../cardsGenero';

const it_ = (id: number, generos: string[], nota = 8) => ({ id, generos, capa: `https://image.tmdb.org/t/p/original/${id}.jpg`, nota });

describe('montarCards', () => {
  it('não repete a capa principal entre cards (Família x Comédia)', () => {
    const itens = [it_(1, ['Comédia', 'Família']), it_(2, ['Comédia']), it_(3, ['Comédia']), it_(4, ['Família']), it_(5, ['Família']), it_(6, ['Comédia'])];
    const cards = montarCards(itens, 3, 10);
    const principais = cards.map((c) => c.capas[0]);
    expect(new Set(principais).size).toBe(principais.length);
    expect(cards.length).toBe(2);
  });
  it('guarda capas reservas e usa w780', () => {
    const itens = [1, 2, 3, 4, 5].map((i) => it_(i, ['Drama']));
    const [c] = montarCards(itens, 3, 5);
    expect(c.capas.length).toBeGreaterThan(1);
    expect(c.capas[0]).toContain('/w780/');
  });
  it('ignora adulto, lançamento e gêneros com poucos títulos', () => {
    const itens = [it_(1, ['Adulto']), it_(2, ['Adulto']), it_(3, ['Adulto']), it_(4, ['Lançamento 2025']), it_(5, ['Raro'])];
    expect(montarCards(itens, 1, 10).map((c) => c.nome)).toEqual(['Raro']);
  });
  it('não cria card sem nenhuma capa em paisagem', () => {
    const itens = [1, 2, 3].map((id) => ({ id, generos: ['Sem capa'], capa: null, nota: 5 }));
    expect(montarCards(itens, 1, 5)).toEqual([]);
  });
});
