import { tr } from '@/lib/idioma';
import { strFromU8, unzipSync } from 'fflate';
import { decodificar } from './chordpro';

/** Lê .xlsx e .csv como linhas de texto, no próprio aparelho. Sem React, para poder testar. */

export const TAMANHO_MAXIMO_PLANILHA = 5 * 1024 * 1024;
const NAO_LI = tr('Não consegui ler. Escolha uma planilha do Excel (.xlsx) ou um arquivo .csv.');
/** Uma planilha de músicas aberta tem poucos MB; o que passa disso não é uma. */
const MAXIMO_ABERTO = 40 * 1024 * 1024;

const texto = (xml: string) => xml.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (tudo, dec: string, hex: string, nome: string) => {
  const n = dec ? Number(dec) : hex ? parseInt(hex, 16) : null;
  if (n !== null) return n > 0 && n <= 0x10FFFF ? String.fromCodePoint(n) : '';
  return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[nome.toLowerCase()] ?? tudo;
});
const atributo = (tag: string, nome: string) => new RegExp(`(?:^|\\s)${nome}="([^"]*)"`).exec(tag)?.[1];
/** Um texto pode vir em pedaços, quando parte da célula está em negrito. A leitura fonética (rPh) não faz parte dele. */
const pedacos = (xml: string) => [...xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map((m) => texto(m[1]!)).join('');

/** "AB12" → 27, contando a coluna A como zero. */
const coluna = (ref: string) => [...ref.replace(/\d+$/, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;

/** A primeira aba da pasta de trabalho, linha por linha. */
export function lerXlsx(bytes: Uint8Array): string[][] {
  let total = 0;
  const arquivos = unzipSync(bytes, {
    filter: (a) => /^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(a.name) && (total += a.originalSize) <= MAXIMO_ABERTO,
  });
  const abrir = (nome: string) => (arquivos[nome] ? strFromU8(arquivos[nome]) : '');
  const id = /<(?:\w+:)?sheet\s[^>]*?r:id="([^"]+)"/.exec(abrir('xl/workbook.xml'))?.[1];
  const relacao = [...abrir('xl/_rels/workbook.xml.rels').matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => atributo(r, 'Id') === id);
  const alvo = relacao && atributo(relacao, 'Target')?.replace(/^\/?(?:xl\/)?/, 'xl/');
  const aba = abrir(alvo ?? '') || abrir('xl/worksheets/sheet1.xml');
  if (!aba) throw new Error(NAO_LI);
  const comuns = [...abrir('xl/sharedStrings.xml').matchAll(/<(?:\w+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?si>)/g)].map((m) => pedacos(m[1] ?? ''));
  return [...aba.matchAll(/<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)].map((linha) => {
    const celulas: string[] = [];
    for (const c of (linha[1] ?? '').matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = atributo(c[1]!, 'r');
      const n = ref ? coluna(ref) : celulas.length;
      if (n > 200) continue;
      const valor = texto(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/.exec(c[2] ?? '')?.[1] ?? '');
      const tipo = atributo(c[1]!, 't');
      while (celulas.length < n) celulas.push('');
      celulas[n] = (tipo === 's' ? comuns[Number(valor)] ?? '' : tipo === 'inlineStr' ? pedacos(c[2] ?? '') : tipo === 'e' ? '' : valor).trim();
    }
    return celulas;
  });
}

/** CSV com vírgula, ponto e vírgula ou tabulação; aspas podem guardar separador e quebra de linha. */
export function lerCsv(conteudo: string): string[][] {
  const t = conteudo.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const cabecalho = t.slice(0, t.indexOf('\n') < 0 ? undefined : t.indexOf('\n'));
  const separador = ['\t', ';', ','].map((s) => ({ s, n: cabecalho.split(s).length })).sort((a, b) => b.n - a.n)[0]!.s;
  const linhas: string[][] = [[]];
  let celula = '';
  let aspas = false;
  const fechar = () => { linhas[linhas.length - 1]!.push(celula.trim()); celula = ''; };
  for (let i = 0; i < t.length; i++) {
    const l = t[i]!;
    if (aspas) {
      if (l !== '"') celula += l;
      else if (t[i + 1] === '"') { celula += '"'; i += 1; } else aspas = false;
    } else if (l === '"' && !celula.trim()) { aspas = true; celula = ''; }
    else if (l === separador) fechar();
    else if (l === '\n') { fechar(); linhas.push([]); }
    else celula += l;
  }
  fechar();
  return linhas;
}

export function linhasDaPlanilha(bytes: ArrayBuffer): string[][] {
  if (bytes.byteLength > TAMANHO_MAXIMO_PLANILHA) throw new Error(tr('A planilha passa de 5 MB. Escolha uma menor.'));
  const b = new Uint8Array(bytes);
  try {
    // Todo .xlsx é um zip, que começa com "PK".
    if (b[0] === 0x50 && b[1] === 0x4B) return lerXlsx(b);
  } catch { throw new Error(NAO_LI); }
  if (b.includes(0)) throw new Error(NAO_LI);
  return lerCsv(decodificar(bytes));
}
