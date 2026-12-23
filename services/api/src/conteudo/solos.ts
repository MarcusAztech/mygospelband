import type { NotaDoSolo, ResumoDoSolo, Solo, TecnicaDoSolo } from '@mgb/contratos';

/*
 * Solos de guitarra do MyGospelBand. As melodias são de domínio público ou nossas, e os arranjos foram escritos
 * aqui: nunca entra solo, tablatura ou gravação de outra pessoa.
 *
 * Cada compasso é um texto. A nota é `corda/casa:duração`, em pulsos, com as marcas:
 *   l ligado (hammer-on ou pull-off)   d deslize   t tapping   x harmônico de palheta   b2 bend de 2 semitons   v vibrato
 * `@7` põe o indicador na casa 7 dali em diante. `-:1` é pausa.
 */

const AFINACAO = [40, 45, 50, 55, 59, 64];
const TECNICAS: Record<string, TecnicaDoSolo> = { l: 'ligado', d: 'deslize', t: 'tapping', x: 'harmonico' };
const NOTA = /^(\d)\/(\d+):([\d.]+)([ldtx]?)(?:b(\d))?(v?)$/;
/** O dedo 3 empurra a corda com o 1 e o 2 ajudando atrás. */
const DEDO_DO_BEND = 3;

/** Lê os compassos e confere se cada um tem o tamanho certo; o primeiro pode ser só a anacruse. */
export function lerCompassos(compassos: string[], porCompasso: number, anacruse: number): NotaDoSolo[] {
  const notas: NotaDoSolo[] = [];
  let em = 0;
  let mao = 1;
  compassos.forEach((texto, i) => {
    const comeco = em;
    for (const parte of texto.trim().split(/\s+/)) {
      if (parte.startsWith('@')) { mao = Number(parte.slice(1)); continue; }
      if (parte.startsWith('-:')) { em += Number(parte.slice(2)); continue; }
      const m = NOTA.exec(parte);
      if (!m) throw new Error(`Não entendi "${parte}" no compasso ${i + 1}.`);
      const [, corda, casa, dura, marca, sobe, vibrato] = m;
      const tecnica = marca ? TECNICAS[marca]! : 'palheta';
      const dedo = tecnica === 'tapping' || casa === '0' ? 0 : sobe ? DEDO_DO_BEND : Math.min(4, Math.max(1, Number(casa) - mao + 1));
      notas.push({ em, dura: Number(dura), corda: Number(corda), casa: Number(casa), dedo, tecnica, sobe: Number(sobe ?? 0), vibrato: !!vibrato });
      em = Math.round((em + Number(dura)) * 1000) / 1000;
    }
    const esperado = i === 0 && anacruse ? anacruse : porCompasso;
    if (Math.abs(em - comeco - esperado) > 0.001) throw new Error(`O compasso ${i + 1} tem ${em - comeco} pulsos e precisava de ${esperado}.`);
  });
  return notas;
}

/** Um texto por compasso inteiro; dois acordes no mesmo texto dividem o compasso ao meio. */
function lerAcordes(compassos: string[], porCompasso: number, anacruse: number): Solo['acordes'] {
  return compassos.flatMap((texto, i) => {
    const nomes = texto.split(' ');
    const dura = porCompasso / nomes.length;
    return nomes.map((nome, j) => ({ nome, em: anacruse + i * porCompasso + j * dura, dura }));
  });
}

type Escrito = Pick<Solo, 'id' | 'titulo' | 'credito' | 'descricao' | 'nivel' | 'tomFalado' | 'compasso' | 'pulsosPorCompasso' | 'pulsosPorMinuto' | 'base' | 'timbre'>
  & { anacruse?: number; compassos: string[]; cifra: string[]; partes: [nome: string, compassos: number][] };

function montar({ compassos, cifra, partes, anacruse = 0, ...resto }: Escrito): Solo {
  const n = resto.pulsosPorCompasso;
  let em = 0;
  const trechos = partes.map(([nome, quantos], i) => {
    const de = em;
    em += quantos * n + (i === 0 ? anacruse : 0);
    return { nome, de, ate: em };
  });
  return {
    ...resto, anacruse, afinacao: AFINACAO, notas: lerCompassos(compassos, n, anacruse), acordes: lerAcordes(cifra, n, anacruse), partes: trechos,
    segundos: Math.round((em / resto.pulsosPorMinuto) * 60),
  };
}

const CIFRA_NOITE = ['G', 'G', 'D7', 'G', 'C', 'G', 'C', 'G', 'D7', 'G', 'G D7', 'G'];
const noiteDePaz = montar({
  id: 'noite-de-paz', titulo: 'Noite de Paz',
  credito: 'Melodia de Franz Xavier Gruber (1787-1863), em domínio público. Arranjo do MyGospelBand.',
  descricao: 'A melodia simples primeiro, com a mão parada, e depois uma oitava acima, com bends e ligados.',
  nivel: 1, tomFalado: 'Sol maior', compasso: '6/8', pulsosPorCompasso: 6, pulsosPorMinuto: 138, base: 'dedilhado', timbre: 'quente',
  compassos: [
    '@7 3/7:1.5 3/9:.5 3/7:1 4/9:3v', '3/7:1.5 3/9:.5l 3/7:1l 4/9:3v', '2/10:2 2/10:1 2/7:3', '2/8:2 2/8:1 3/7:3v',
    '3/9:2 3/9:1 2/8:1.5 2/7:.5l 3/9:1', '3/7:1.5 3/9:.5l 3/7:1l 4/9:3v', '3/9:2 3/9:1 2/8:1.5 2/7:.5l 3/9:1', '3/7:1.5 3/9:.5l 3/7:1l 4/9:3v',
    '2/10:2 2/10:1 1/8:1.5 2/10:.5 2/7:1', '2/8:3 1/7:3v', '2/8:1 3/7:1 4/9:1 3/7:1.5 4/10:.5 4/7:1', '@5 4/5:4v -:2',
    '@12 2/15:1.5 2/17:.5d 2/15:1d 2/12:3v', '2/15:1 2/17:.5l 2/15:.5l 2/15:1 2/12:3v', '@14 1/15:2b2 1/17:1 1/14:3v', '1/15:2 1/15:1 2/15:3v',
    '2/17:2 2/17:1 1/15:1.5 1/14:.5l 2/17:1', '@12 2/15:1.5 2/17:.5d 2/15:1d 2/12:3v', '2/15:2b2 2/17:1 1/15:1.5 1/14:.5l 1/12:1l', '2/15:1 2/17:.5l 2/15:.5l 2/15:1 2/12:3v',
    '@17 1/17:2 1/17:1 1/20:1.5 1/17:.5l 1/14:1d', '@15 1/15:3v 1/17:3b2v', '@12 1/15:1 2/15:1 2/12:1 2/15:1.5 2/13:.5l 3/14:1', '3/12:6v',
  ],
  cifra: [...CIFRA_NOITE, ...CIFRA_NOITE], partes: [['Melodia', 12], ['Uma oitava acima', 12]],
});

const CIFRA_GRACA = ['G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'Em', 'D', 'G', 'G'];
const gracaSublime = montar({
  id: 'graca-sublime', titulo: 'Graça Sublime (Amazing Grace)',
  credito: 'Melodia New Britain, tradicional, publicada em 1829, em domínio público. Arranjo do MyGospelBand.',
  descricao: 'A pentatônica de Sol cantando a melodia. Na volta, bends, deslizes e vibrato respondem a cada frase.',
  nivel: 2, tomFalado: 'Sol maior', compasso: '3/4', pulsosPorCompasso: 3, pulsosPorMinuto: 84, base: 'dedilhado', timbre: 'quente', anacruse: 1,
  compassos: [
    '@7 3/7:1',
    '2/8:2 1/7:.5 2/8:.5', '1/7:2 2/10:1', '2/8:2 3/9:1', '3/7:3v', '2/8:2 1/7:.5 2/8:.5', '1/7:2 2/10:1', '1/10:3v', '1/10:2 1/7:1',
    '1/10:2 1/7:.5 2/8:.5', '1/7:2 2/10:1', '2/8:2 3/9:1', '3/7:3v', '2/8:2 1/7:.5 2/8:.5', '1/7:2 2/10:1', '2/8:3v', '2/8:1 -:1 @12 2/15:1',
    '@15 1/15:2v 1/19:.5d 1/15:.5d', '1/17:2b2v 1/17:1', '1/15:1.5 1/17:.25l 1/15:.25l 2/17:1', '@12 2/15:3v',
    '1/15:1 1/12:.5l 1/15:.5l 1/19:.5d 1/15:.5d', '@17 1/19:1 1/17:.5l 1/19:.5l 1/17:1l', '1/20:2b2v 1/19:1', '1/20:1b2 1/17:1 1/19:1',
    '1/22:2v 1/19:.5 1/17:.5l', '@15 1/17:1.5b2 1/17:.5 1/15:1l', '1/15:1.5 1/17:.25l 1/15:.25l 2/17:1', '@12 2/15:1.5v 2/12:.5l 2/15:1l',
    '1/15:2v 1/19:.5d 1/15:.5d', '@15 1/17:2b2v 1/17:1', '1/15:3v', '1/15:3v',
  ],
  cifra: [...CIFRA_GRACA, ...CIFRA_GRACA], partes: [['Melodia', 16], ['Com alma', 16]],
});

const quatroVezes = (grupo: string) => Array(4).fill(grupo).join(' ');
const chamaAcesa = montar({
  id: 'chama-acesa', titulo: 'Chama Acesa',
  credito: 'Estudo original do MyGospelBand.',
  descricao: 'Um estudo de solo rápido: bends, ligados, tapping com a mão direita e um harmônico para fechar.',
  nivel: 3, tomFalado: 'Mi menor', compasso: '4/4', pulsosPorCompasso: 4, pulsosPorMinuto: 104, base: 'rock', timbre: 'rock',
  compassos: [
    '@12 3/14:1b2v 2/12:.5 1/12:.5 2/15:1b2 2/12:.5 3/14:.5',
    '1/15:.25 1/12:.25l 2/15:.25 2/12:.25l 3/14:.25 3/12:.25l 4/14:.5 3/12:.5 3/14:1.5b2v',
    '3/14:.5b2 2/12:.25 1/12:.25 3/14:.5b2 2/12:.25 1/12:.25 1/15:.5 1/12:.5l 2/15:1v',
    '1/12:.5 1/15:.5l 1/17:1d 1/15:.5d 1/12:.5l 2/15:1v',
    `@12 ${quatroVezes('1/20:.25t 1/15:.25l 1/12:.25l 1/15:.25l')}`,
    `@10 ${quatroVezes('1/17:.25t 1/14:.25l 1/10:.25l 1/14:.25l')}`,
    `@12 ${quatroVezes('1/19:.25t 1/15:.25l 1/12:.25l 1/15:.25l')}`,
    `@11 ${quatroVezes('1/19:.25t 1/14:.25l 1/11:.25l 1/14:.25l')}`,
    '@15 1/19:1 1/17:.5l 1/15:.5l 1/17:2b2v',
    '@12 1/15:1v 1/12:.5l 2/17:.5 2/13:1 3/12:1',
    '3/14:.5 2/15:.5 1/14:.5 1/17:.5d 1/14:1d 1/17:1d',
    '4/14:4xv',
  ],
  cifra: ['Em', 'Em', 'C', 'Am', 'C', 'D', 'Em', 'B', 'Em', 'C', 'D', 'Em'],
  partes: [['Abertura', 4], ['Tapping', 4], ['Final', 4]],
});

export const SOLOS: Solo[] = [noiteDePaz, gracaSublime, chamaAcesa];

export const RESUMOS_DOS_SOLOS: ResumoDoSolo[] = SOLOS.map(({ id, titulo, credito, descricao, nivel, tomFalado, segundos }) => ({ id, titulo, credito, descricao, nivel, tomFalado, segundos }));

export const buscarSolo = (id: string) => SOLOS.find((s) => s.id === id);
