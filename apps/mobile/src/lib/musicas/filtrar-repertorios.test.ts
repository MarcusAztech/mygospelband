import type { Repertorio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { filtrarRepertorios } from './filtrar-repertorios';

const rep = (nome: string, titulos: string[], cultoData: string | null = null) =>
  ({ id: nome, nome, cultoId: cultoData && 'c', cultoData, itens: titulos.map((titulo, n) => ({ titulo, ordem: n + 1, versao: { nome: 'Ao vivo', interprete: 'Banda Tal' } })) }) as unknown as Repertorio;

describe('procurar repertórios', () => {
  const lista = [rep('Ceia', ['Canção da Manhã', 'Porto Seguro']), rep('Culto', ['Canção da Noite'], '2026-12-20T22:00:00Z'), rep('Jovens', ['Noite Clara', 'Canção do Sol'])];
  const achar = (t: string) => filtrarRepertorios(lista, t).map((r) => r.nome);

  it('acha por música, sem acento, e sem misturar palavras de músicas diferentes', () => {
    expect(achar('cancao noite')).toEqual(['Culto']);
    expect(achar('porto')).toEqual(['Ceia']);
    expect(achar('')).toHaveLength(3);
    expect(achar('nada disso')).toEqual([]);
  });

  it('acha pelo nome e pela data, junto com a música', () => {
    expect(achar('ceia')).toEqual(['Ceia']);
    expect(achar('20/12')).toEqual(['Culto']);
    expect(achar('jovens sol')).toEqual(['Jovens']);
    expect(achar('banda tal')).toHaveLength(3);
  });
});
