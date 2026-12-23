import type { Musica, VersaoMusica } from '@mgb/contratos';
import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { lerCsv, linhasDaPlanilha } from './ler-planilha';
import { planilhaDasMusicas } from './planilha';
import { destinosDaPlanilha, musicasDaTabela, paraCriar, segundosDaCelula } from './planilha-de-musicas';

const TOPO = ['Nome da música', 'Artista', 'Observação da música', 'Álbum', 'Nome da versão', 'Tom', 'BPM', 'Duração', 'Observação da versão', 'Classificações', 'Vídeo', 'Letra', 'Cifra', 'Áudio', 'Referências'];
const linha = (c: Partial<Record<string, string>>) => TOPO.map((t) => c[t] ?? '');
const FAROL = { 'Nome da música': 'Farol (Ao Vivo)', Artista: 'Banda Norte' };
const lida = () => musicasDaTabela([TOPO,
  linha({ ...FAROL, 'Observação da música': 'Ao Vivo', 'Álbum': 'Farol (Ao Vivo)', 'Nome da versão': 'Original', Tom: 'A#', BPM: '132', 'Duração': '11:45', 'Classificações': 'Louvor, Alegria, Contemplação',
    'Vídeo': 'https://youtu.be/abcdefghijk?si=1', 'Letra': 'https://www.google.com/url?sa=t&url=https://m.exemplo.com.br/farol/&ved=2', 'Áudio': 'https://www.youtube.com/watch?v=abcdefghijk' }),
  linha({ ...FAROL, 'Nome da versão': 'Ana ', Tom: 'B', BPM: '0', 'Álbum': 'Ao Norte', 'Observação da versão': 'Só voz no começo' }),
  linha({ 'Nome da música': 'Rio Calmo', Artista: 'Coral Sul', 'Nome da versão': 'Original', Tom: 'G' }),
  linha({ 'Nome da música': 'Rio Calmo', Artista: 'Coral Sul', 'Nome da versão': 'Original', Tom: 'C#m' }),
  linha({ 'Nome da música': 'Rio Calmo', Artista: 'Outra Gente' }),
  linha({ Artista: 'Sem nome' }), linha({}),
])!;

/** Um .xlsx pequeno, com texto comum, texto na célula, número e coluna pulada. */
const xlsx = () => zipSync({
  'xl/workbook.xml': strToU8('<workbook><sheets><sheet name="M" sheetId="1" r:id="rId3"/></sheets></workbook>'),
  'xl/_rels/workbook.xml.rels': strToU8('<Relationships><Relationship Id="rId3" Type="w" Target="worksheets/sheet2.xml"/></Relationships>'),
  'xl/sharedStrings.xml': strToU8('<sst><si><t>Nome da música</t></si><si><r><t xml:space="preserve">Rio </t></r><r><t>&amp; Mar</t></r></si><si/></sst>'),
  'xl/worksheets/sheet2.xml': strToU8('<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="inlineStr"><is><t>BPM</t></is></c></row><row r="2"><c r="A2" s="1" t="s"><v>1</v></c><c r="B2"/><c r="C2"><v>72</v></c></row><row r="3"/></sheetData></worksheet>'),
});

describe('trazer a planilha', () => {
  it('lê o Excel e o CSV, com aspas, e recusa outro arquivo', () => {
    const b = xlsx();
    expect(linhasDaPlanilha(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)).toEqual([['Nome da música', '', 'BPM'], ['Rio & Mar', '', '72'], []]);
    expect(lerCsv('\uFEFFTítulo;Tom\r\n"Rio; ""Calmo""\nde novo";G\r\n')).toEqual([['Título', 'Tom'], ['Rio; "Calmo"\nde novo', 'G'], ['']]);
    expect(() => linhasDaPlanilha(new Uint8Array([0x50, 0x4B, 1, 2]).buffer)).toThrow('Não consegui ler');
    expect(() => linhasDaPlanilha(new Uint8Array([1, 0, 1]).buffer)).toThrow('Não consegui ler');
  });

  it('junta as versões da mesma música e aproveita tom, BPM, duração, momentos e links', () => {
    const { musicas, semNome } = lida();
    expect(semNome).toBe(1);
    expect(musicas.map((m) => [m.titulo, m.interprete, m.versoes.map((v) => [v.nome, v.tom])])).toEqual([
      ['Farol (Ao Vivo)', 'Banda Norte', [['Original', 'Bb'], ['Ana', 'B']]],
      ['Rio Calmo', 'Coral Sul', [['Original', 'G'], ['Original em C#m', 'C#m']]],
      ['Rio Calmo', 'Outra Gente', [['Original', null]]],
    ]);
    expect(musicas[0]).toMatchObject({ temas: ['celebracao', 'adoracao'] });
    expect(musicas[0]!.versoes[0]).toMatchObject({ bpm: 132, duracaoSegundos: 705, observacoes: null, links: ['https://youtu.be/abcdefghijk?si=1', 'https://m.exemplo.com.br/farol/'] });
    expect(musicas[0]!.versoes[1]).toMatchObject({ bpm: null, observacoes: 'Só voz no começo\nÁlbum: Ao Norte' });
  });

  it('sem a linha com o nome das colunas, avisa em vez de adivinhar', () => {
    expect(musicasDaTabela([['Farol', 'G'], ['Rio Calmo', 'A']])).toBeNull();
  });

  it('entende a duração escrita, a do Excel e a digitada como hora', () => {
    expect(['5:12', '0:05:12', String(312 / 86_400), String((11 * 3600 + 45 * 60) / 86_400), '0:02', 'longa', ''].map(segundosDaCelula)).toEqual([312, 312, 312, 705, null, null, null]);
  });

  it('não cadastra de novo: completa as versões que faltam', () => {
    const { musicas } = lida();
    const versao = (nome: string, interprete: string | null): VersaoMusica => ({ id: nome, nome, interprete, tom: null, bpm: null, compasso: null, duracaoSegundos: null, links: [], mapa: [], observacoes: null, principal: true, daIgreja: true });
    const minha = (titulo: string, versoes: VersaoMusica[]): Musica => ({ id: titulo, titulo, autores: [], camada: 'igreja', tomOriginal: null, bpm: null, temas: [], origemDeclarada: 't', versoes });
    const [farol, rio, outra] = destinosDaPlanilha(musicas, [minha('Farol', [versao('original', 'Banda Norte')]), minha('Rio Calmo', [versao('Original', 'Outra Gente')])]);
    expect(farol).toMatchObject({ tipo: 'completar', faltam: [{ nome: 'Ana' }] });
    expect(rio).toEqual({ tipo: 'nova', mesmoNome: true });
    expect(outra).toEqual({ tipo: 'ja tem' });
  });

  it('a planilha que o app baixa volta igual', () => {
    const m = { ...paraCriar(lida().musicas[0]!, ''), id: 'x', camada: 'igreja' as const };
    const v = [m.versao!, ...m.outrasVersoes!].map((x, n) => ({ ...x, id: String(n), principal: n === 0, daIgreja: true, mapa: [], links: (x.links ?? []).map((url) => ({ servico: 'outro' as const, url })) }));
    const volta = musicasDaTabela(lerCsv(planilhaDasMusicas([{ ...m, versoes: v } as unknown as Musica])))!.musicas[0]!;
    expect(volta).toMatchObject({ titulo: 'Farol (Ao Vivo)', temas: ['celebracao', 'adoracao'], origem: 'Gravação de outro artista: Banda Norte' });
    expect(volta.versoes.map((x) => [x.nome, x.tom, x.bpm, x.duracaoSegundos, x.links])).toEqual(m.outrasVersoes && [m.versao!, ...m.outrasVersoes].map((x) => [x.nome, x.tom, x.bpm, x.duracaoSegundos, x.links]));
  });
});
