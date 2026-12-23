import type { ItemRepertorio, Letra } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { tamanhoNoPalco, telaDoPalco } from './palco';
import { telaDoAviso, telasDoCulto } from './telao';

const item = (ordem: number, tom: string | null) => ({ ordem, musicaId: `m${ordem}`, titulo: `Música ${ordem}`, tom, versao: { id: `v${ordem}` } }) as unknown as ItemRepertorio;
const letra = (n: number, conteudo: string, tom: string | null = 'G') => ({ versaoId: `v${n}`, conteudo, tom }) as unknown as Letra;
const lista = [item(1, 'A'), item(2, null)];
const letras = [letra(1, '[Verso]\nG     D\nLinha um aqui\n\n[Refrão]\nC\nLinha do refrão'), letra(2, 'So letra')];
const telas = telasDoCulto(lista, letras);
const acordes = (t: ReturnType<typeof telaDoPalco>) => t.versos?.map((v) => v.flat().flatMap((p) => (p.acorde ? [p.acorde] : [])));

it('mostra os acordes da tela de agora no tom do culto, e o que vem depois', () => {
  const t = telaDoPalco(lista, letras, telas[1]!);
  expect(acordes(t)).toEqual([['A', 'E']]);
  expect(t.versos![0]!.flat().map((p) => p.texto).join('')).toBe('Linha um aqui');
  expect(t.depois).toEqual({ parte: 'Refrão', linhas: ['Linha do refrão'] });
  expect(t.proxima?.titulo).toBe('Música 2');
});

it('na última tela da música não há depois, só a próxima música; no fim, nem isso', () => {
  expect(telaDoPalco(lista, letras, telas[2]!)).toMatchObject({ depois: null, proxima: { ordem: 2 } });
  expect(telaDoPalco(lista, letras, telas.at(-1)!)).toMatchObject({ depois: null, proxima: null });
});

it('título, aviso, tela apagada e letra que mudou não inventam acorde', () => {
  expect(telaDoPalco(lista, letras, telas[0]!)).toMatchObject({ versos: null, depois: { parte: 'Verso' } });
  expect(telaDoPalco(lista, letras, telaDoAviso('Carro prata'))).toEqual({ item: null, versos: null, depois: null, proxima: null });
  expect(telaDoPalco(lista, letras, null).item).toBeNull();
  expect(telaDoPalco(lista, letras, { ...telas[1]!, linhas: ['Outra coisa'] }).versos).toBeNull();
});

it('cifra sem tom fica como foi escrita', () => {
  expect(acordes(telaDoPalco(lista, [letra(1, 'G  D\nLinha um', null)], telasDoCulto(lista, [letra(1, 'G  D\nLinha um', null)])[1]!))).toEqual([['G', 'D']]);
});

it('a letra cresce até caber, com lugar para os acordes, e nunca fica ilegível', () => {
  const quatro = Array.from({ length: 4 }, () => 'x'.repeat(30));
  const f = tamanhoNoPalco(quatro, 1248, 446, true);
  expect(f).toBeGreaterThan(40);
  expect(f * (4 * 2.25 + 0.7)).toBeLessThanOrEqual(446 + 10);
  expect(tamanhoNoPalco(quatro, 1248, 446, false)).toBeGreaterThan(f);
  expect(tamanhoNoPalco(['x'.repeat(90)], 358, 500, true)).toBe(20);
});
