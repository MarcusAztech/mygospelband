import type { Analise } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import type { Faixas } from './ouvinte';
import { deOndeVem, LEITORES, ondeEstudar, partituraDe, QUEM_LE } from './partitura-da-gravacao';

const n = (nota: number, em: number) => ({ nota, em, dura: 0.45, certeza: 1 });
const a = {
  tom: 'C', bpm: 120, tempos: 4, acordes: [], partes: [{ nome: 'Verso', em: 0 }],
  compassos: [0, 1].map((i) => ({ em: i * 2, ate: i * 2 + 2, acordes: [{ nome: i ? 'G' : 'C', tempo: 0 }] })),
  solos: [{ em: 0, ate: 2, notas: [n(72, 0), n(76, 0.5)] }], baixo: [n(36, 0)], voz: [n(48, 0), n(50, 0.5), n(52, 1)], bateria: [{ em: 0, peca: 'caixa', forca: 1 }],
} as unknown as Analise;
const [gravacao, outros, bateria] = [new Blob(['g']), new Blob(['o']), new Blob(['b'])];
const faixas = { outros, bateria } as unknown as Faixas;

describe('de onde vêm as notas', () => {
  it('usa o que a escuta já achou', () => {
    expect(deOndeVem(a, 'voz', gravacao, faixas)).toEqual({ notas: a.voz });
    expect(deOndeVem(a, 'solo', gravacao, faixas)).toEqual({ notas: a.solos![0]!.notas });
    expect(deOndeVem(a, 'bateria', gravacao, faixas)).toEqual({ notas: [{ nota: 38, em: 0, dura: 0.1 }] });
  });
  it('ouve a faixa do instrumento, ou a gravação inteira quando não separou', () => {
    expect(deOndeVem(a, 'violao', gravacao, faixas)).toEqual({ som: outros });
    // Escuta guardada antes de o app ouvir a bateria.
    expect(deOndeVem({ ...a, bateria: undefined }, 'bateria', gravacao, faixas)).toEqual({ som: bateria });
    expect(deOndeVem({ ...a, voz: null }, 'voz', gravacao, null)).toEqual({ som: gravacao });
  });
});

describe('em que instrumento estudar', () => {
  it('no de quem toca, e em nenhum quando o app não tem o desenho', () => {
    expect((['piano', 'violao', 'baixo', 'bateria'] as const).map((c) => ondeEstudar(c, 'soa'))).toEqual(['teclado', 'violao', 'baixo', null]);
    expect((['soa', 'guitarra', 'mib', 'grave'] as const).map((q) => ondeEstudar('solo', q))).toEqual(['teclado', 'violao', null, null]);
  });
});

describe('para quem lê', () => {
  const ler = (quem: (typeof QUEM_LE)[number], subir = 0) => partituraDe(a, 'solo', a.solos![0]!.notas, { subir, quem })!;
  const primeira = (quem: (typeof QUEM_LE)[number], subir = 0) => ler(quem, subir).partitura.compassos[0]!.pautas[0]![0]!.notas[0]!.midi;
  it('escreve no tom do instrumento, com os acordes', () => {
    expect([primeira('soa'), primeira('sib') % 12, primeira('mib') % 12, primeira('trompa') % 12]).toEqual([72, 2, 9, 7]);
    const { partitura } = ler('mib');
    expect([partitura.armadura, partitura.compassos.map((c) => c.acordes[0]!.nome)]).toEqual([3, ['A', 'E']]);
  });
  it('segue o tom em que a gravação está tocando', () => {
    expect([primeira('soa', 2), ler('soa', 2).partitura.tom]).toEqual([74, 'D']);
  });
  it('anda de oitava inteira para caber na pauta, e diz quantas', () => {
    const grave = ler('grave');
    expect([grave.partitura.claves[0], grave.oitavas]).toEqual(['fa', -2]);
    for (const q of QUEM_LE) expect((primeira(q) - 72 - LEITORES[q].sobe) / 12).toBe(ler(q).oitavas);
  });
  it('põe a voz grave na clave de sol com oitava, sem mudar o que soa', () => {
    const { partitura, oitavas } = partituraDe(a, 'voz', a.voz!, { subir: 0, quem: 'soa' })!;
    expect([partitura.claves[0], oitavas, partitura.compassos[0]!.pautas[0]![0]!.notas[0]!.midi]).toEqual(['sol8', 0, 48]);
  });
  it('dá tablatura a quem toca corda, e não muda a bateria de tom', () => {
    expect(partituraDe(a, 'baixo', a.baixo!, { subir: 0, quem: 'soa' })!.partitura.afinacao).toHaveLength(4);
    expect(ler('guitarra').partitura.afinacao).toHaveLength(6);
    expect(partituraDe(a, 'bateria', [{ nota: 38, em: 0, dura: 0.1 }], { subir: 3, quem: 'soa' })!.partitura.compassos[0]!.pautas[0]![0]!.notas[0]!.midi).toBe(38);
    expect(partituraDe(a, 'voz', [], { subir: 0, quem: 'soa' })).toBeNull();
  });
});
