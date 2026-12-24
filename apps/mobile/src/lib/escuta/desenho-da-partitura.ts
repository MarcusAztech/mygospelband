import { LOCALE, tr } from '@/lib/idioma';
import { AFINACOES, numerosDaTablatura, type Partitura, partituraEmAbc } from '@mgb/escuta';
import { ESTILO, seguro } from '../musicas/folha-impressa';

/** Desenha a partitura com o abcjs. Só no navegador. */

/** As cordas soltas em ABC, da mais grave para a mais aguda. O nome é o do abcjs, que só conhece quatro cordas como violino. */
const TABLATURA: Record<number, { instrument: string; tuning: string[]; label: string }> = {
  [AFINACOES.violao.length]: { instrument: 'guitar', tuning: ['E,,', 'A,,', 'D,', 'G,', 'B,', 'E'], label: '' },
  [AFINACOES.baixo.length]: { instrument: 'violin', tuning: ['E,,,', 'A,,,', 'D,,', 'G,,'], label: '' },
};
const LINHA = /M\s*[\d.]+\s+([\d.]+)/;

/** O abcjs põe cada nota na corda mais aguda que der. Aqui ela vai para onde a mão alcança sem pular (lugaresNoBraco). */
function porNoBraco(onde: HTMLElement, p: Partitura): void {
  const numeros = numerosDaTablatura(p);
  const textos = [...onde.querySelectorAll<SVGTextElement>('text.abcjs-tab-number')];
  if (textos.length !== numeros.length) return;
  textos.forEach((t, i) => {
    const lugar = numeros[i];
    const [, linha] = /abcjs-l(\d+)/.exec(t.parentElement?.getAttribute('class') ?? '') ?? [];
    const pauta = t.ownerSVGElement?.querySelector(`.abcjs-staff.abcjs-l${linha}.abcjs-v1`);
    const altura = LINHA.exec(pauta?.children[(lugar?.corda ?? 1) - 1]?.getAttribute('d') ?? '')?.[1];
    if (lugar && !altura) return;
    const numero = t.querySelector('tspan') ?? t;
    numero.textContent = lugar ? String(lugar.casa) : '';
    if (altura) t.setAttribute('y', String(Number(altura) + 5.2));
  });
}

/** `porLinha`: compassos em cada linha. */
export async function desenharPartitura(onde: HTMLElement, p: Partitura, { titulo, porLinha, largura }: { titulo?: string; porLinha: number; largura: number }): Promise<void> {
  // Meio mega de código: só baixa quem abre uma partitura.
  const { default: abcjs } = await import('abcjs');
  const tablatura = p.afinacao && TABLATURA[p.afinacao.length];
  abcjs.renderAbc(onde, partituraEmAbc(p, { titulo, porLinha }), {
    add_classes: true, staffwidth: largura, responsive: 'resize', oneSvgPerLine: true, paddingtop: 6, paddingbottom: 6, paddingleft: 4, paddingright: 4,
    format: { gchordfont: 'Arial 14 bold', annotationfont: 'Arial 13 bold', titlefont: 'Arial 18 bold' },
    ...(tablatura && { tablature: [tablatura] }),
  } as never);
  // Com tablatura, o abcjs mede a linha por baixo e corta o nome da parte.
  for (const linha of onde.querySelectorAll('svg')) {
    linha.style.overflow = 'visible';
    if (linha.parentElement !== onde) linha.parentElement!.style.overflow = 'visible';
    if (tablatura) linha.parentElement!.style.marginTop = '18px';
  }
  if (tablatura) porNoBraco(onde, p);
}

const DO_COMPASSO = /abcjs-mm(\d+)/;
/** De onde até onde cada compasso vai numa linha, na medida do desenho dela. */
function compassosDaLinha(svg: SVGSVGElement): Map<number, { de: number; ate: number }> {
  const lugares = new Map<number, { de: number; ate: number }>();
  for (const e of svg.querySelectorAll<SVGGraphicsElement>('[class*="abcjs-mm"]')) {
    const compasso = Number(DO_COMPASSO.exec(e.getAttribute('class') ?? '')?.[1]);
    const { x, width } = e.getBBox();
    if (!width) continue;
    const l = lugares.get(compasso);
    lugares.set(compasso, { de: Math.min(l?.de ?? x, x), ate: Math.max(l?.ate ?? 0, x + width) });
  }
  return lugares;
}

/** Pinta por trás os compassos de `de` até antes de `ate`. */
export function marcarCompassos(onde: HTMLElement, { de, ate }: { de: number; ate: number }): void {
  const FOLGA = 5;
  onde.querySelectorAll('.mgb-marca').forEach((m) => m.remove());
  for (const svg of onde.querySelectorAll('svg')) {
    const marcados = [...compassosDaLinha(svg)].filter(([c]) => c >= de && c < ate).map(([, l]) => l);
    if (!marcados.length) continue;
    const comeco = Math.min(...marcados.map((l) => l.de)) - FOLGA;
    const marca = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const { y, height } = svg.viewBox.baseVal;
    for (const [nome, valor] of Object.entries({ class: 'mgb-marca', x: comeco, y, width: Math.max(...marcados.map((l) => l.ate)) + FOLGA - comeco, height, rx: 8, fill: MARCA, stroke: 'none' })) marca.setAttribute(nome, String(valor));
    svg.prepend(marca);
  }
}
/** O papel é branco nos dois temas, então a marca também é a mesma. */
const MARCA = '#E4E1FB';

/** O compasso em que a pessoa tocou: o mais perto, na linha. */
export function compassoTocado({ target, clientX }: MouseEvent): number | null {
  const svg = (target as Element | null)?.closest('svg');
  const tela = svg?.getScreenCTM();
  if (!svg || !tela) return null;
  const x = (clientX - tela.e) / tela.a;
  const longe = ({ de, ate }: { de: number; ate: number }) => Math.max(de - x, x - ate, 0);
  return [...compassosDaLinha(svg)].sort((a, b) => longe(a[1]) - longe(b[1]))[0]?.[0] ?? null;
}

/** A página para a impressora: uma linha da partitura não quebra no meio. */
export async function folhaDaPartitura(p: Partitura, { titulo, instrumento }: { titulo: string; instrumento: string }): Promise<string> {
  const rascunho = document.createElement('div');
  rascunho.style.cssText = 'position:absolute;left:-9999px;top:0;width:760px';
  document.body.append(rascunho);
  try {
    await desenharPartitura(rascunho, p, { porLinha: 4, largura: 750 });
    return `<!doctype html><html lang="${LOCALE}"><head><meta charset="utf-8"><title>${seguro(`${titulo} - ${instrumento}`)}</title><style>${ESTILO}.pauta>div,.pauta svg{break-inside:avoid}</style></head>`
      + `<body><button type="button" id="imprimir">${tr('Imprimir ou salvar em PDF')}</button><h1>${seguro(titulo)}</h1><p class="suave">${seguro(instrumento)}. ${tr('Rascunho feito pelo app a partir da gravação: confira de ouvido.')}</p><div class="pauta">${rascunho.innerHTML}</div></body></html>`;
  } finally { rascunho.remove(); }
}
