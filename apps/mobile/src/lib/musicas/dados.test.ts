import type { Musica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { bpmDosToques, BUSCAS, daIgrejaPrimeiro, duracaoDoMapa, duracaoTexto, filtrarMusicas, lerBpm, lerDuracao, pulsosDoCompasso } from './dados';
import { levarAoRepertorio, pegarRecemCadastrada } from './recem-cadastrada';

const musica = (titulo: string, extra: Partial<Musica> = {}): Musica => ({
  id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 'teste', versoes: [], ...extra,
});

describe('dados da música', () => {
  it('a busca ignora acento e ordem, e olha o intérprete da versão', () => {
    const lista = [musica('Está feito', { versoes: [{
      id: 'v', nome: 'Ao vivo', interprete: 'Banda Tal', tom: null, bpm: null, compasso: null, duracaoSegundos: null,
      links: [], mapa: [], observacoes: null, principal: true, daIgreja: true }] }), musica('Outra', { temas: ['ceia'] })];
    expect(filtrarMusicas(lista, 'banda esta').map((m) => m.titulo)).toEqual(['Está feito']);
    expect(filtrarMusicas(lista, '', 'ceia').map((m) => m.titulo)).toEqual(['Outra']);
  });

  it('o que é da igreja vem antes do catálogo público, sem mudar a ordem de cada grupo', () => {
    const lista = [musica('A', { camada: 'comunidade' }), musica('B'), musica('C', { camada: 'nosso' }), musica('D')];
    expect(daIgrejaPrimeiro(lista).map((m) => m.titulo)).toEqual(['B', 'D', 'A', 'C']);
  });

  it('a música recém-cadastrada é entregue uma vez só, e só para a igreja certa', () => {
    levarAoRepertorio('i1', musica('Nova'));
    expect(pegarRecemCadastrada('i1')?.titulo).toBe('Nova');
    expect(pegarRecemCadastrada('i1')).toBeNull();
    levarAoRepertorio('i1', musica('Nova'));
    expect(pegarRecemCadastrada('i2')).toBeNull();
  });

  it('duração e BPM: vazio é nulo, errado é undefined', () => {
    expect(lerDuracao('5:12')).toBe(312);
    expect(duracaoTexto(312)).toBe('5:12');
    expect(lerDuracao('')).toBeNull();
    expect(lerDuracao('5:77')).toBeUndefined();
    expect(lerBpm('72')).toBe(72);
    expect(lerBpm(' ')).toBeNull();
    expect(lerBpm('9')).toBeUndefined();
  });

  it('mede o andamento pelos toques', () => {
    expect(bpmDosToques([0, 500])).toBeNull();
    expect(bpmDosToques([0, 500, 1000, 1500])).toBe(120);
  });

  it('a busca nos serviços protege o texto digitado', () => {
    for (const b of BUSCAS) expect(new URL(b.endereco('a & b/ç?')).protocol).toBe('https:');
    expect(BUSCAS[0]!.endereco('a & b')).toBe('https://www.cifraclub.com.br/?q=a%20%26%20b');
  });

  it('conta os pulsos do compasso', () => {
    expect([null, '3/4', '6/8', '12/8', '7/8'].map(pulsosDoCompasso)).toEqual([4, 3, 2, 4, 7]);
  });

  it('duração pelo mapa, para conferir com a gravação', () => {
    const mapa = [{ parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 8 }];
    expect(duracaoDoMapa(mapa, 60, '4/4')).toBe(96);
    expect(duracaoDoMapa(mapa, 60, '6/8')).toBe(48);
    expect(duracaoDoMapa([...mapa, { parte: 'Ponte', vezes: 1 }], 60, '4/4')).toBeNull();
    expect(duracaoDoMapa(mapa, null, '4/4')).toBeNull();
    expect(duracaoDoMapa([], 60, '4/4')).toBeNull();
  });
});
