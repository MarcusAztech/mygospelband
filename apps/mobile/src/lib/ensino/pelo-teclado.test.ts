import { describe, expect, it, vi } from 'vitest';
import { peloTeclado } from './pelo-teclado';

const tecla = (key: string, repeat = false) => ({ key, repeat, preventDefault: vi.fn(), stopPropagation: vi.fn() });

describe('tocar pelo teclado do computador', () => {
  it('Enter e espaço tocam e soltam, sem rolar a página', () => {
    const tocar = vi.fn(), soltar = vi.fn();
    const p = peloTeclado(tocar, soltar);
    const espaco = tecla(' ');
    p.onKeyDown(espaco);
    p.onKeyDown(tecla('Enter'));
    expect(tocar).toHaveBeenCalledTimes(2);
    expect(espaco.preventDefault).toHaveBeenCalled();
    p.onKeyUp(tecla(' '));
    expect(soltar).toHaveBeenCalledTimes(1);
  });

  it('segurar a tecla não repete a nota, e Tab segue andando pela tela', () => {
    const tocar = vi.fn();
    const p = peloTeclado(tocar);
    p.onKeyDown(tecla('Enter', true));
    const tab = tecla('Tab');
    p.onKeyDown(tab);
    expect(tocar).not.toHaveBeenCalled();
    expect(tab.preventDefault).not.toHaveBeenCalled();
  });

  it('clicar não prende o foco na tecla: o espaço continua valendo para a tela toda', () => {
    const clique = tecla('');
    peloTeclado(vi.fn()).onMouseDown(clique);
    expect(clique.preventDefault).toHaveBeenCalled();
  });
});
