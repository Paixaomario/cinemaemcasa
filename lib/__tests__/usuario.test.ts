import { describe, it, expect } from 'vitest';
import { ehEmail, erroDeUsuario, emailInterno } from '../usuario';

describe('usuario', () => {
  it('reconhece e-mail', () => { expect(ehEmail('a@b.com')).toBe(true); expect(ehEmail('maria')).toBe(false); });
  it('valida nome de usuário', () => {
    expect(erroDeUsuario('maria.silva')).toBeNull();
    expect(erroDeUsuario('ab')).toMatch(/3/);
    expect(erroDeUsuario('João')).toMatch(/letras/);
    expect(erroDeUsuario('.maria')).toMatch(/começar/);
    expect(erroDeUsuario('admin')).toMatch(/disponível/);
    expect(erroDeUsuario('a'.repeat(21))).toMatch(/20/);
  });
  it('e-mail interno', () => { expect(emailInterno(' Maria ')).toBe('maria@usuario.cinemaemcasa.app'); });
});
