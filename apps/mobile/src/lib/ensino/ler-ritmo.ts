import { tr } from '@/lib/idioma';
import { type CompassoRitmo, type FiguraRitmo, inicios, MEDIDA_RITMO, type NivelOuvido } from '@mgb/contratos';
import type { Golpe, Golpes } from './avaliacao';

/** Regras da leitura de ritmo no app, sem som nem tela. As posições contam semicolcheias. */

export interface ItemRitmo extends FiguraRitmo { em: number; aberta: boolean; ponto: boolean; bandeiras: number }
/** Barra que liga colcheias (linha 1) ou semicolcheias (linha 2). */
export interface BarraRitmo { de: number; ate: number; linha: 1 | 2 }
export interface DesenhoRitmo { itens: ItemRitmo[]; barras: BarraRitmo[]; contagem: { em: number; texto: string }[] }

/** Tamanho da barra partida da semicolcheia depois da colcheia pontuada. */
const MEIA_BARRA = 0.6;

export function desenhar(figuras: FiguraRitmo[], compasso: CompassoRitmo): DesenhoRitmo {
  const { tempo, compasso: total } = MEDIDA_RITMO[compasso];
  let em = 0;
  const itens: ItemRitmo[] = figuras.map((f) => {
    const item = { ...f, em, aberta: f.dura >= 8, ponto: [3, 6, 12].includes(f.dura), bandeiras: f.dura === 1 ? 2 : f.dura < 4 ? 1 : 0 };
    em += f.dura;
    return item;
  });

  // Curtas vizinhas do mesmo tempo se ligam por barra em vez de levar bandeira.
  const grupos: ItemRitmo[][] = [];
  itens.forEach((item, i) => {
    if (item.pausa || !item.bandeiras) return;
    const ultimo = grupos.at(-1);
    const vizinho = ultimo && ultimo.at(-1) === itens[i - 1] && Math.floor(ultimo[0]!.em / tempo) === Math.floor(item.em / tempo);
    if (vizinho) ultimo.push(item); else grupos.push([item]);
  });
  const barras = grupos.filter((g) => g.length > 1).flatMap((g): BarraRitmo[] => {
    const curtas = g.filter((x) => x.dura === 1);
    g.forEach((x) => { x.bandeiras = 0; });
    const fim = g.at(-1)!.em;
    return [
      { de: g[0]!.em, ate: fim, linha: 1 },
      ...(curtas.length > 1 ? [{ de: curtas[0]!.em, ate: curtas.at(-1)!.em, linha: 2 as const }] : []),
      ...(curtas.length === 1 ? [{ de: curtas[0]!.em - MEIA_BARRA, ate: curtas[0]!.em, linha: 2 as const }] : []),
    ];
  });

  const tocadas = inicios(figuras);
  const contagem = Array.from({ length: total / 2 }, (_, i) => i * 2).flatMap((lugar) => {
    if (compasso === '6/8') return [{ em: lugar, texto: String(lugar / 2 + 1) }];
    if (lugar % 4 === 0) return [{ em: lugar, texto: String(lugar / 4 + 1) }];
    return tocadas.includes(lugar) ? [{ em: lugar, texto: 'e' }] : [];
  });
  return { itens, barras, contagem };
}

const NOMES: Record<FiguraRitmo['dura'], string> = {
  1: 'semicolcheia', 2: 'colcheia', 3: tr('colcheia pontuada'), 4: tr('semínima'), 6: tr('semínima pontuada'), 8: tr('mínima'), 12: tr('mínima pontuada'),
};
const nome = (f: FiguraRitmo) => `${f.pausa ? tr('pausa de ') : ''}${NOMES[f.dura]}`;

export const descrever = (figuras: FiguraRitmo[]) => figuras.map(nome).join(', ');

const EM_TEMPOS: Record<FiguraRitmo['dura'], string> = {
  1: tr('um quarto de tempo'), 2: tr('meio tempo'), 3: tr('três quartos de tempo'), 4: tr('1 tempo'), 6: tr('1 tempo e meio'), 8: tr('2 tempos'), 12: tr('3 tempos'),
};

/** Uma linha por figura diferente, da mais curta para a mais longa. No 6/8 conta em colcheias, de 1 a 6. */
export function legenda(figuras: FiguraRitmo[], compasso: CompassoRitmo): { figura: FiguraRitmo; texto: string }[] {
  const diferentes = figuras.filter((f, i) => figuras.findIndex((g) => g.dura === f.dura && g.pausa === f.pausa) === i);
  return diferentes.sort((a, b) => a.dura - b.dura || Number(a.pausa) - Number(b.pausa)).map((figura) => ({
    figura,
    texto: `${nome(figura)}: ${compasso === '6/8' ? tr('{0} dos seis', figura.dura / 2) : EM_TEMPOS[figura.dura]}${figura.pausa ? tr(' sem tocar') : ''}`,
  }));
}

export function golpesDoRitmo(compassos: FiguraRitmo[][], compasso: CompassoRitmo): Golpe[] {
  return inicios(compassos.flat()).map((em) => ({ tempo: em / MEDIDA_RITMO[compasso].tempo }));
}

const NOTA_DO_SOM = 72, RESPIRO = 0.1;

/** Uma nota para cada figura, com um respiro no fim para separar as vizinhas. */
export function sonsDoRitmo(figuras: FiguraRitmo[], compasso: CompassoRitmo, bpm: number): { nota: number; em: number; dura: number }[] {
  const segundos = 60 / bpm / MEDIDA_RITMO[compasso].tempo;
  const tocadas = figuras.filter((f) => !f.pausa);
  return inicios(figuras).map((em, i) => ({ nota: NOTA_DO_SOM, em: em * segundos, dura: tocadas[i]!.dura * segundos - RESPIRO }));
}

export type FaseDoRitmo = 'contando' | 'ouvindo' | 'tocando';
/** O passo 0 é o primeiro da pessoa. Antes dele vem a chamada, se houver, e antes dela a contagem. */
export const faseDoPasso = (passo: number, passosDaChamada: number): FaseDoRitmo => (passo >= 0 ? 'tocando' : passo >= -passosDaChamada ? 'ouvindo' : 'contando');

/** `feito`: o que a pessoa fez com o ritmo. */
export function retornoDoRitmo({ nota, acertos, sobras, desvioMs }: Pick<Golpes, 'nota' | 'acertos' | 'sobras' | 'desvioMs'>, total: number, feito: 'Leu' | 'Repetiu' = 'Leu'): string {
  if (acertos === 0) return tr('Não senti nenhum toque no tempo. Espere a contagem e toque junto.');
  if (acertos < total) return tr('{0} de {1} notas. Conte em voz alta e tente de novo.', total - acertos === 1 ? tr('Faltou 1') : tr('Faltaram {0}', total - acertos), total);
  if (sobras > 0) return tr('{0} a mais. Na pausa e na nota longa, a mão espera.', sobras === 1 ? tr('Veio 1 toque') : tr('Vieram {0} toques', sobras));
  if (desvioMs < -25) return tr('{0} certo, mas adiantou {1} ms em média. Espere o clique.', feito, -desvioMs);
  if (desvioMs > 25) return tr('{0} certo, mas atrasou {1} ms em média. Antecipe um pouquinho.', feito, desvioMs);
  return nota >= 90 ? tr('{0} certo, no tempo.', feito === 'Leu' ? tr('Leu e tocou') : tr(feito)) : tr('{0} certo, mas umas notas saíram tortas. Mais uma vez, contando em voz alta.', tr(feito));
}

/** Média dos exercícios feitos. Nulo quando todos foram pulados. */
export function notaDoRitmo(notas: (number | null)[]): number | null {
  const feitas = notas.filter((x) => x !== null);
  return feitas.length ? Math.round(feitas.reduce((a, b) => a + b, 0) / feitas.length) : null;
}

export const NIVEIS_ECO: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Um compasso, com notas de um tempo ou mais.') },
  2: { nome: tr('Normal'), explica: tr('Um compasso, e entram as notas de meio tempo.') },
  3: { nome: tr('Difícil'), explica: tr('Síncope, contratempo, 6/8 e dois compassos seguidos.') },
};

export const NIVEIS_RITMO: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('Semínimas, mínimas e pausas.') },
  2: { nome: tr('Normal'), explica: tr('Entram as colcheias e a semínima pontuada.') },
  3: { nome: tr('Difícil'), explica: tr('Síncope, contratempo, semicolcheias e 6/8.') },
};
