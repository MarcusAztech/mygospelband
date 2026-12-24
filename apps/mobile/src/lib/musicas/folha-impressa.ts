import { tr, LOCALE } from '@/lib/idioma';
import { lerLetra, nomeNoHinario, notaDaParte, transporAcorde, type Culto, type ItemRepertorio, type Letra, type Trecho } from '@mgb/contratos';
import { nomeDoEvento } from '../evento';
import { dataDoCulto } from '../mensagem-culto';
import { semitons } from '../tom';
import { formaNoViolao, lerAcorde } from './acorde';
import { sugerirCapo } from './capo';
import { resumoVersao, tempoDoRepertorio, textoTempo } from './dados';
import { acordeEmGrau } from './cifra-em-graus';
import { acordesDaLetra } from './acordes-da-letra';
import { desenhoDoAcorde, O_QUE_E_O_NUMERO } from './desenho-acorde';

/*
 * Página de impressão do repertório, em HTML puro: as telas do app rolam por dentro, e o navegador
 * só imprimiria o pedaço visível. Sem React, para poder testar.
 */

export interface OpcoesImpressao { cifra: boolean; umaPorFolha: boolean; letraGrande: boolean; desenhos: boolean; /** Graus (I, IV, V) no lugar dos acordes. */ graus: boolean }

/** O que vai para o papel. `nome` nulo = uma música só, sem capa nem número. */
export interface ListaImpressa { nome: string | null; detalhe: string; arquivo: string; itens: ItemRepertorio[] }

export function doCulto(culto: Pick<Culto, 'data' | 'local' | 'tipo' | 'titulo' | 'repertorio'>): ListaImpressa {
  const nome = nomeDoEvento(culto);
  const quando = dataDoCulto(culto.data);
  return { nome, detalhe: [quando, culto.local].filter(Boolean).join(' · '), arquivo: `${tr('Repertório')} - ${nome} - ${quando}`, itens: culto.repertorio };
}

/** Tudo o que vem do cadastro passa por aqui: título ou letra com "<" não pode virar código na página. */
export const seguro = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const ESTILO = `
*{box-sizing:border-box}
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111;background:#fff;margin:0 auto;padding:16px;max-width:800px;font-size:12pt;line-height:1.35}
body.grande{font-size:15pt}
h1{font-size:1.5em;margin:0}h2{font-size:1.25em;margin:0;flex:1}h3{font-size:.95em;margin:.9em 0 .1em;text-transform:uppercase;letter-spacing:.04em;break-after:avoid}
p{margin:.2em 0}.suave{color:#444;font-size:.85em}
ol{padding-left:1.4em;margin:.8em 0}li b{margin-left:.4em}
.musica{border-top:2px solid #111;padding-top:.5em;margin-top:1.4em}
.folha .musica{break-before:page;border-top:0;margin-top:0}
.topo{display:flex;align-items:center;gap:.6em;break-after:avoid}
.tom{border:2px solid #111;border-radius:.3em;padding:0 .5em;font-weight:700;font-size:1.25em}
.linha{display:flex;flex-wrap:wrap;break-inside:avoid}.vazia{height:.7em}
.palavra{display:flex}.trecho{white-space:pre}.acorde{display:block;font-weight:700;font-size:.9em;line-height:1.3;padding-right:.4em}

.desenhos{display:flex;flex-wrap:wrap;gap:.5em .9em;margin:.6em 0}.desenhos figure{margin:0;text-align:center;font-weight:700;break-inside:avoid}.desenhos svg{display:block;width:80px}
button{font:inherit;font-weight:700;padding:.6em 1.2em;margin-bottom:1em;border:0;border-radius:.6em;background:#4b3fd9;color:#fff}
@page{margin:14mm}
@media print{button{display:none}body{padding:0;max-width:none}}
`;

function linhasDaLetra(letra: Pick<Letra, 'conteudo' | 'tom'>, tom: string | null, { cifra, graus }: OpcoesImpressao): string {
  const mover = semitons(letra.tom, tom);
  const chegada = mover === null ? letra.tom : tom;
  const escrever = (acorde: string) => { const noTom = transporAcorde(acorde, mover ?? 0, chegada); return graus ? acordeEmGrau(noTom, chegada) : noTom; };
  const pedaco = (t: Trecho, comAcorde: boolean) =>
    `<span class="trecho">${comAcorde ? `<span class="acorde">${t.acorde ? seguro(escrever(t.acorde)) : ' '}</span>` : ''}${seguro(t.texto)}</span>`;
  return lerLetra(letra.conteudo ?? '').map((l) => {
    if (l.tipo === 'vazia') return '<div class="vazia"></div>';
    if (l.tipo === 'secao') return `<h3>${seguro(l.nome)}</h3>`;
    if (!cifra && l.palavras.every((p) => p.every((t) => !t.texto.trim()))) return '';
    const comAcorde = cifra && l.palavras.some((p) => p.some((t) => t.acorde));
    return `<div class="linha">${l.palavras.map((p) => `<span class="palavra">${p.map((t) => pedaco(t, comAcorde)).join('')}</span>`).join('')}</div>`;
  }).join('\n');
}

/** Cada acorde da música uma vez, na ordem em que aparece, desenhado para o violão. */
function desenhos(letra: Letra, tom: string | null): string {
  const figuras = acordesDaLetra(letra, tom).flatMap((nome) => {
    const lido = lerAcorde(nome);
    const forma = lido && formaNoViolao(lido);
    return forma ? [`<figure>${seguro(nome)}${desenhoDoAcorde(forma)}</figure>`] : [];
  });
  if (figuras.length === 0) return '';
  const capo = sugerirCapo(letra.conteudo ?? '', letra.tom, tom);
  return `<div class="desenhos">${figuras.join('')}</div><p class="suave">${O_QUE_E_O_NUMERO}</p>${capo ? `<p class="suave">${tr('Mais fácil no violão: capotraste na casa {0}, com os acordes de {1}.', capo.casa, seguro(capo.tom))}</p>` : ''}`;
}

function musica(item: ItemRepertorio, numero: number | null, letra: Letra | undefined, opcoes: OpcoesImpressao): string {
  const { cifra, desenhos: comDesenhos } = opcoes;
  const v = item.versao;
  const tom = item.tom ?? v?.tom ?? null;
  const mapa = v?.mapa.map((p) => `${p.parte}${p.vezes > 1 ? ` ${p.vezes}x` : ''}${notaDaParte(p) ? ` (${notaDaParte(p)})` : ''}`).join(' · ');
  // Cifra sem tom informado não pode ser mudada: a folha avisa, para ninguém tocar no tom errado.
  const outroTom = cifra && letra && semitons(letra.tom, tom) === null && tom !== letra.tom;
  return `<section class="musica">
<div class="topo"><h2>${numero ? `${numero}. ` : ''}${seguro(item.titulo)}</h2>${tom ? `<span class="tom">${seguro(tom)}</span>` : ''}</div>
${v ? `<p class="suave">${seguro(resumoVersao(v))}</p>` : ''}
${item.canta ? `<p><b>${tr('Canta:')}</b> ${seguro(item.canta.nome)}</p>` : ''}
${item.recado ? `<p><b>${tr('Combinado:')}</b> ${seguro(item.recado)}</p>` : ''}
${mapa ? `<p><b>${item.arranjo ? tr('Arranjo deste encontro') : tr('Mapa')}:</b> ${seguro(mapa)}</p>` : ''}
${v?.observacoes ? `<p>${seguro(v.observacoes)}</p>` : ''}
${outroTom ? `<p class="suave">${letra.tom ? tr('Cifra em {0}, como foi escrita.', seguro(letra.tom)) : tr('Cifra como foi escrita, sem tom informado.')}</p>` : ''}
${letra && cifra && comDesenhos ? desenhos(letra, tom) : ''}
${letra ? `${linhasDaLetra(letra, tom, opcoes)}\n<p class="suave">${tr('Letra:')} ${seguro(letra.detalheOrigem)}</p>` : `<p class="suave">${tr('Sem letra e cifra guardadas no app.')}</p>`}
</section>`;
}

/** O `<title>` vira o nome do arquivo quando a pessoa salva em PDF. */
export function folhaImpressa(lista: ListaImpressa, letras: Letra[], opcoes: OpcoesImpressao): string {
  const itens = [...lista.itens].sort((a, b) => a.ordem - b.ordem);
  const tempo = textoTempo(tempoDoRepertorio(itens.map((i) => i.versao)));
  // Com uma música só, a lista não precisa de uma folha para ela.
  const classes = [opcoes.umaPorFolha && itens.length > 1 && 'folha', opcoes.letraGrande && 'grande'].filter(Boolean).join(' ');
  return `<!doctype html>
<html lang="${LOCALE}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${seguro(lista.arquivo)}</title><style>${ESTILO}</style></head>
<body class="${classes}"><button type="button" id="imprimir">${tr('Imprimir ou salvar em PDF')}</button>
${lista.nome === null ? '' : `<h1>${seguro(lista.nome)}</h1>${lista.detalhe ? `<p>${seguro(lista.detalhe)}</p>` : ''}
<ol>${itens.map((i) => `<li>${seguro(i.titulo)}${i.tom ?? i.versao?.tom ? `<b>${seguro((i.tom ?? i.versao?.tom)!)}</b>` : ''}${i.hino ? ` · ${nomeNoHinario(i.hino)}` : ''}${i.canta ? ` · ${seguro(i.canta.nome)}` : ''}</li>`).join('')}</ol>${tempo ? `<p>${seguro(tempo)}</p>` : ''}`}
${itens.map((i, n) => musica(i, lista.nome === null ? null : n + 1, letras.find((l) => l.versaoId === i.versao?.id && l.conteudo), opcoes)).join('\n')}
</body></html>`;
}
