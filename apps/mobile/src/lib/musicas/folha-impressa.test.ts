import type { ItemRepertorio, Letra } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { doCulto, folhaImpressa } from './folha-impressa';

const item = (ordem: number, titulo: string, tom: string | null, versaoId: string): ItemRepertorio => ({
  musicaId: `m${ordem}`, titulo, tom, ordem,
  versao: { id: versaoId, nome: 'Ao vivo', interprete: null, tom: 'G', bpm: 72, compasso: null, duracaoSegundos: null, links: [], mapa: [{ parte: 'Refrão', vezes: 2 }], observacoes: null },
});
const letra = (versaoId: string, conteudo: string | null, tom: string | null = 'G'): Letra => ({
  versaoId, musicaId: 'm', conteudo, tom, origem: 'composicao_propria', detalheOrigem: 'Nossa banda', retirada: null,
});
const culto = (repertorio: ItemRepertorio[], mais: object = {}) => doCulto({ data: '2026-12-27T22:30:00Z', local: 'Templo', tipo: 'culto', titulo: null, repertorio, ...mais });
const opcoes = { cifra: true, umaPorFolha: true, letraGrande: false, desenhos: false, graus: false };

describe('folha impressa do repertório', () => {
  it('põe a cifra no tom do culto, na ordem do repertório', () => {
    const h = folhaImpressa(culto([item(2, 'Segunda', 'G', 'b'), item(1, 'Primeira', 'A', 'a')]), [letra('a', '[Refrão]\n[G]Coro de e[D]xemplo')], opcoes);
    expect(h.indexOf('1. Primeira')).toBeLessThan(h.indexOf('2. Segunda'));
    expect([...h.matchAll(/class="acorde">([^< ]+)</g)].map((m) => m[1])).toEqual(['A', 'E']);
    expect(h).toContain('<h3>Refrão</h3>');
    expect(h).toContain('<b>Mapa:</b> Refrão 2x');
    expect(h).toContain('Domingo, 27 de dezembro, 19:30 · Templo');
    expect(h).toContain('Sem letra e cifra guardadas no app.');
  });

  it('só a letra: sem acorde e sem a linha que só tinha acorde', () => {
    const h = folhaImpressa(culto([item(1, 'Primeira', 'A', 'a')]), [letra('a', 'G  D  Em\n[G]Coro')], { ...opcoes, cifra: false });
    expect(h).not.toContain('class="acorde"');
    expect(h.match(/class="linha"/g)).toHaveLength(1);
  });

  it('desenha cada acorde uma vez, no tom do culto, e indica o capotraste', () => {
    const h = folhaImpressa(culto([item(1, 'P', 'Bb', 'a')]), [letra('a', '[G]Um [D]dois [G]três [C]quatro')], { ...opcoes, desenhos: true });
    expect([...h.matchAll(/<figure>([^<]+)</g)].map((m) => m[1])).toEqual(['Bb', 'F', 'Eb']);
    expect(h).toContain('capotraste na casa 3, com os acordes de G');
    // Mi♭ fica longe do começo do braço: o desenho diz em que casa começa.
    expect(h).toContain('>6</text>');
    expect(folhaImpressa(culto([item(1, 'P', 'Bb', 'a')]), [letra('a', '[G]Um')], opcoes)).not.toContain('<svg');
  });

  it('escreve em graus, iguais em qualquer tom', () => {
    const graus = (tom: string) => [...folhaImpressa(culto([item(1, 'P', tom, 'a')]), [letra('a', '[G]Um [D/F#]dois [Em7]três')], { ...opcoes, graus: true }).matchAll(/class="acorde">([^< ]+)</g)].map((m) => m[1]);
    expect(graus('A')).toEqual(['I', 'V/7', 'vi7']);
    expect(graus('Eb')).toEqual(graus('A'));
  });

  it('uma música só sai sem capa, sem lista e sem número', () => {
    const h = folhaImpressa({ nome: null, detalhe: '', arquivo: 'Primeira', itens: [item(1, 'Primeira', 'A', 'a')] }, [letra('a', '[G]Coro')], opcoes);
    expect(h).toContain('<h2>Primeira</h2>');
    expect(h).toContain('<title>Primeira</title>');
    expect(h).not.toMatch(/<h1>|<ol>|class="folha/);
  });

  it('avisa quando a cifra não pôde ir para o tom do culto', () => {
    expect(folhaImpressa(culto([item(1, 'P', 'A', 'a')]), [letra('a', '[G]Coro', null)], opcoes)).toContain('sem tom informado');
    expect(folhaImpressa(culto([item(1, 'P', 'Em', 'a')]), [letra('a', '[G]Coro')], opcoes)).toContain('Cifra em G, como foi escrita.');
  });

  it('letra retirada não é impressa', () => {
    expect(folhaImpressa(culto([item(1, 'P', 'A', 'a')]), [letra('a', null)], opcoes)).toContain('Sem letra e cifra guardadas');
  });

  it('texto do cadastro não vira código na página', () => {
    const mau = '<img src=x onerror="alert(1)">';
    const h = folhaImpressa(culto([{ ...item(1, mau, mau, 'a'), canta: { id: 'x', nome: mau }, recado: mau }], { local: mau, titulo: mau }),
      [{ ...letra('a', `[${mau}]\n${mau}`), detalheOrigem: mau }], opcoes);
    expect(h).not.toContain('<img');
  });
});
