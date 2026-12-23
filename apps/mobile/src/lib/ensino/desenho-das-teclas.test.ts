import { describe, expect, it } from 'vitest';
import { desenhoDasTeclas } from './desenho-das-teclas';

const conta = (svg: string, o: string) => svg.split(o).length - 1;

describe('desenhoDasTeclas', () => {
  it('marca as notas nas teclas certas, brancas e pretas', () => {
    const svg = desenhoDasTeclas([62, 66, 69]); // Ré, Fá#, Lá
    expect(conta(svg, 'class="nota"')).toBe(3);
    expect(conta(svg, 'fill="#fff" class="nota"')).toBe(1); // na tecla preta, bolinha branca
  });
  it('vai do Dó de baixo a uma oitava ou mais, com as pretas em grupos de duas e de três', () => {
    const svg = desenhoDasTeclas([60]);
    expect(conta(svg, 'class="branca"')).toBe(8);
    expect(conta(svg, 'class="preta"')).toBe(5);
  });
  it('diz onde é o Dó central, quando ele aparece', () => {
    expect(desenhoDasTeclas([60, 64])).toContain('Dó central');
    expect(desenhoDasTeclas([72, 76])).not.toContain('Dó central');
  });
  it('perto da ponta direita, o nome do Dó central se escreve para dentro', () => {
    expect(desenhoDasTeclas([48, 50])).toMatch(/text-anchor="end"[^>]*>Dó central/);
    expect(desenhoDasTeclas([60, 64])).toMatch(/text-anchor="start"[^>]*>Dó central/);
  });
  it('com os dedos, o número vai dentro da bolinha', () => {
    const svg = desenhoDasTeclas([62, 66, 69], { 62: 1, 66: 3, 69: 5 });
    expect([...svg.matchAll(/class="dedo"[^>]*>(\d)</g)].map((m) => m[1])).toEqual(['1', '3', '5']);
    expect(desenhoDasTeclas([62])).not.toContain('class="dedo"');
  });
  it('nota repetida na sequência é marcada uma vez só', () => {
    expect(conta(desenhoDasTeclas([60, 62, 60]), 'class="nota"')).toBe(2);
  });
});
