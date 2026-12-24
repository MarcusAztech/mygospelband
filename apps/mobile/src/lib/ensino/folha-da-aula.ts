import { LOCALE, tr } from '@/lib/idioma';
import { type Aula, type Exercicio, PecaBateria } from '@mgb/contratos';
import { desenhoDoAcorde, O_QUE_E_O_NUMERO } from '../musicas/desenho-acorde';
import { ESTILO, seguro } from '../musicas/folha-impressa';
import { nomeNaAula } from './avaliacao';
import { NOME_PECA } from './bateria';
import { medidaDoExercicio } from './compasso';
import { marcasDaLevada } from './maos-da-levada';
import { desenhoDasTeclas } from './desenho-das-teclas';
import { dedosDaMao } from './dedo-da-nota';
import { dedosDasNotas, fraseDaMao } from './dedos-das-notas';
import { dedosNasTeclas, fraseDosDedos } from './dedos-do-acorde';

/* A aula, ou a trilha, numa página de impressão, em HTML puro. Sem React, para poder testar. */

type De<T extends Exercicio['tipo']> = Extract<Exercicio, { tipo: T }>;
type NoTempo = De<'batida' | 'levada' | 'acompanhar'>;

const DIAS_PARA_MARCAR = 7;
const LINHAS_DO_PARECER = 4;
const NOTAS_POR_TABLATURA = 16;
const CORDAS_DO_VIOLAO = 6;

const ESTILO_DA_AULA = `
section{break-inside:avoid;border-top:1px solid #999;margin-top:1em;padding-top:.6em}section h2{margin-bottom:.2em}
pre{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:1em;line-height:1.25;margin:.5em 0}
.grade{border-collapse:collapse;margin:.5em 0;break-inside:avoid}.grade td{border:1px solid #777;min-width:1.9em;height:1.7em;text-align:center;font-weight:700;padding:0 .15em}
.grade th{font-size:.8em;text-align:left;padding-right:.6em}.grade tr:last-child td{border:0;font-weight:400;font-size:.8em;height:auto}.grade .t{border-left:2.5px solid #111}
.notas{font-weight:700}.dias{display:flex;flex-wrap:wrap;gap:.6em;margin-top:.4em}.dias span{border:1.5px solid #111;border-radius:.3em;width:4.5em;height:2.6em;padding:.1em .3em;font-size:.8em}
.acorde{display:inline-block;vertical-align:top;margin:0 1.5em .4em 0;break-inside:avoid}svg.teclas{display:block;max-width:100%;margin:.3em 0;break-inside:avoid}
article{break-before:page;margin-top:2em}.escrever{border-bottom:1px solid #999;height:2em}
`;

const p = (texto: string, classe = '') => `<p${classe && ` class="${classe}"`}>${seguro(texto)}</p>`;
const emFila = (notas: number[]) => notas.map(nomeNaAula).join(' · ');
const doAcorde = (a: { nome: string; notas: number[] }) => {
  const dedos = fraseDosDedos(a.notas);
  return `<div class="acorde">${p(`${a.nome}: ${emFila(a.notas)}`, 'notas')}${desenhoDasTeclas(a.notas, dedosNasTeclas(a.notas))}${dedos ? p(dedos, 'suave') : ''}</div>`;
};
const semRepetir = <T extends { nome: string }>(acordes: T[]) => acordes.filter((a, i) => acordes.findIndex((b) => b.nome === a.nome) === i);

/** Uma linha por corda, a mais fina em cima, como nas revistas. */
export function tablatura({ afinacao, notas }: Pick<De<'cordas'>, 'afinacao' | 'notas'>): string {
  const dedos = dedosDaMao(notas);
  const pedacos = Array.from({ length: Math.ceil(notas.length / NOTAS_POR_TABLATURA) }, (_, i) => notas.slice(i * NOTAS_POR_TABLATURA, (i + 1) * NOTAS_POR_TABLATURA));
  const tabs = pedacos.map((parte, qual) => `<pre>${[...afinacao].reverse().map((solta, i) => {
    const casas = parte.map((n) => `-${n.corda === i + 1 ? n.casa : '-'.repeat(String(n.casa).length)}-`).join('');
    return `${nomeNaAula(solta).padEnd(4)}|${casas}|`;
  }).join('\n')}${dedos ? `\n${tr('Dedo')} ${parte.map((n, i) => ` ${String(dedos[qual * NOTAS_POR_TABLATURA + i] ?? '').padEnd(String(n.casa).length)} `).join('')}`.trimEnd() : ''}</pre>`).join('');
  return tabs + (dedos ? p(tr('Dedo da mão no braço: 1 é o indicador e 4 é o mindinho.'), 'suave') : '');
}

function formas({ afinacao, acordes }: De<'cifras'>): string {
  const cada = semRepetir(acordes);
  const ordem = acordes.length > 1 ? p(tr('Na ordem: {0}', acordes.map((a) => a.nome).join(' · ')), 'notas') : '';
  if (afinacao.length === CORDAS_DO_VIOLAO) return `${ordem}<div class="desenhos">${cada.map((a) => `<figure>${seguro(a.nome)}${desenhoDoAcorde(a.casas)}</figure>`).join('')}</div>${p(O_QUE_E_O_NUMERO, 'suave')}`;
  return ordem + cada.map((a) => p(`${a.nome}: ${a.casas.flatMap((c, i) => (c === null ? [] : [`${nomeNaAula(afinacao[i]!)} ${c}`])).join(' · ')}`, 'notas')).join('');
}

/** Um compasso por grade, com a contagem embaixo. Quando todos são iguais, vai só um. */
function grades(ex: NoTempo): string {
  const m = medidaDoExercicio(ex);
  // Terços de tempo não são exatos em ponto flutuante: compara pelo passo mais perto.
  const passoDe = (tempo: number) => Math.round(tempo * m.passosPorTempo);
  const maos = ex.tipo === 'levada' ? marcasDaLevada(ex.golpes) : null;
  const linhas: { nome: string; marca: (passo: number) => string }[] = ex.tipo === 'levada'
    ? PecaBateria.options.filter((peca) => ex.golpes.some((g) => g.peca === peca)).reverse()
      .map((peca) => ({ nome: NOME_PECA[peca], marca: (i) => maos?.marcas[ex.golpes.findIndex((g) => g.peca === peca && passoDe(g.tempo) === i)] ?? '' }))
    : ex.tipo === 'acompanhar' ? [{ nome: tr('Acorde'), marca: (i) => ex.acordes.find((a) => passoDe(a.tempo) === i)?.nome ?? '' }]
      : [{ nome: tr('Mão'), marca: (i) => { const g = ex.golpes.find((x) => passoDe(x.tempo) === i); return g ? (g.sentido === 'cima' ? '↑' : '↓') : ''; } }];
  const linha = (nome: string, celulas: string[]) =>
    `<tr><th>${nome}</th>${celulas.map((c, i) => `<td${i % m.passosPorTempo ? '' : ' class="t"'}>${seguro(c)}</td>`).join('')}</tr>`;
  const compassos = Array.from({ length: Math.ceil((ex.tempos * m.passosPorTempo) / m.passosPorCompasso) }, (_, c) =>
    `<table class="grade">${[...linhas.map((l) => linha(l.nome, m.rotulos.map((_r, i) => l.marca(c * m.passosPorCompasso + i)))), linha('', m.rotulos)].join('')}</table>`);
  const iguais = compassos.length > 1 && compassos.every((c) => c === compassos[0]);
  return `${p(tr('{0} BPM, em {1}', ex.bpm, ex.compasso ?? '4/4'), 'suave')}${iguais ? compassos[0]! + p(tr('Repita: {0} compassos iguais.', compassos.length), 'suave') : compassos.join('')}${maos?.legenda ? p(maos.legenda, 'suave') : ''}`;
}

function desenho(ex: Exercicio): string {
  switch (ex.tipo) {
    case 'notas': {
      const mao = dedosDasNotas(ex.notas);
      return p(emFila(ex.notas), 'notas') + desenhoDasTeclas(ex.notas, mao?.dedos) + (mao ? p(fraseDaMao(mao), 'suave') : '');
    }
    case 'cantar': return p(emFila(ex.notas), 'notas');
    case 'acorde': return doAcorde(ex);
    case 'progressao': return (ex.acordes.length > 1 ? p(tr('Na ordem: {0}', ex.acordes.map((a) => a.nome).join(' · ')), 'notas') : '') + semRepetir(ex.acordes).map(doAcorde).join('');
    case 'ritmo': return p(tr('{0}, {1} vezes, em {2} BPM', nomeNaAula(ex.nota), ex.batidas, ex.bpm), 'notas');
    case 'afinar': return p(tr('Cordas, da mais grossa para a mais fina: {0}', emFila(ex.afinacao)), 'notas');
    case 'cordas': return tablatura(ex);
    case 'cifras': return formas(ex);
    case 'batida': case 'levada': return grades(ex);
    case 'acompanhar': return semRepetir(ex.acordes).map(doAcorde).join('') + grades(ex);
    // Só no treino de uma música, que não é aula.
    case 'musica': case 'musica-canto': return '';
  }
}

/** O `<title>` vira o nome do arquivo quando a pessoa salva em PDF. */
const RODAPE = tr('No app, os exercícios são ouvidos e corrigidos na hora.');
export const pagina = (titulo: string, corpo: string, estilo = ESTILO_DA_AULA, rodape = RODAPE) => `<!doctype html>
<html lang="${LOCALE}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${seguro(titulo)}</title><style>${ESTILO}${estilo}</style></head>
<body><button type="button" id="imprimir">${tr('Imprimir ou salvar em PDF')}</button>
${corpo}
<p class="suave">MyGospelBand. ${rodape}</p>
</body></html>`;

const DIAS = `<section><h2>${tr('Marque cada dia que você treinou')}</h2><div class="dias">${`<span>${tr('Dia')}</span>`.repeat(DIAS_PARA_MARCAR)}</div></section>`;
/** O código diz qual aula corrigir, mesmo que o título mude. */
const parecer = (id: string) => `<section class="parecer"><h2>${tr('Parecer do professor')}</h2>${p(tr('Aula {0}', id), 'suave')}<p>☐ ${tr('Está certa')} &nbsp; ☐ ${tr('Precisa de ajuste')} &nbsp; ☐ ${tr('Está na ordem errada')}</p>${'<div class="escrever"></div>'.repeat(LINHAS_DO_PARECER)}</section>`;

const corpoDaAula = (aula: Aula, fim: string) => `<h1>${seguro(aula.titulo)}</h1>
${aula.teoria.map((t) => p(t)).join('\n')}
<p><b>${tr('Dica do Tico:')}</b> ${seguro(aula.dica)}</p>
${aula.exercicios.map((ex, i) => `<section><h2>${tr('Exercício {0}', i + 1)}</h2>${p(ex.instrucao)}${desenho(ex)}</section>`).join('\n')}
${fim}`;

export const folhaDaAula = (aula: Aula) => pagina(tr('Aula - {0}', aula.titulo), corpoDaAula(aula, DIAS));

export interface TrilhaParaImprimir { titulo: string; modulos: { titulo: string; aulas: Aula[] }[] }

/** Várias aulas numa página só, cada uma começando em folha nova. Para o professor revisar, com lugar para o parecer. */
export const apostila = ({ titulo, modulos }: TrilhaParaImprimir, paraRevisar: boolean) => pagina(`${paraRevisar ? tr('Revisão') : tr('Apostila')} - ${titulo}`, `<h1>${seguro(titulo)}</h1>
${modulos.map((m) => `<h3>${seguro(m.titulo)}</h3><ul>${m.aulas.map((a) => `<li>${seguro(a.titulo)}</li>`).join('')}</ul>`).join('\n')}
${modulos.flatMap((m) => m.aulas.map((a) => `<article>${p(m.titulo, 'suave')}${corpoDaAula(a, paraRevisar ? parecer(a.id) : DIAS)}</article>`)).join('\n')}`);
