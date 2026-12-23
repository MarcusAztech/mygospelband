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

/** A página para a impressora: uma linha da partitura não quebra no meio. */
export async function folhaDaPartitura(p: Partitura, { titulo, instrumento }: { titulo: string; instrumento: string }): Promise<string> {
  const rascunho = document.createElement('div');
  rascunho.style.cssText = 'position:absolute;left:-9999px;top:0;width:760px';
  document.body.append(rascunho);
  try {
    await desenharPartitura(rascunho, p, { porLinha: 4, largura: 750 });
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${seguro(`${titulo} - ${instrumento}`)}</title><style>${ESTILO}.pauta>div,.pauta svg{break-inside:avoid}</style></head>`
      + `<body><button type="button" id="imprimir">Imprimir ou salvar em PDF</button><h1>${seguro(titulo)}</h1><p class="suave">${seguro(instrumento)}. Rascunho feito pelo app a partir da gravação: confira de ouvido.</p><div class="pauta">${rascunho.innerHTML}</div></body></html>`;
  } finally { rascunho.remove(); }
}
