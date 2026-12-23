import type { NotaDoSolo } from '@mgb/contratos';
import { casaDeOrigem, desvioDaCorda } from './altura-da-corda';

/** Onde cada dedo está em cada instante do solo. Sem desenho nem relógio, para poder testar. */

export interface Dedo { casa: number; corda: number; /** 0 aperta a corda; 1 descansa no alto. */ altura: number }
export interface QuadroDaMao {
  /** A nota que soa agora, ou -1. */
  nota: number;
  /** Casa do indicador; anda entre duas casas enquanto a mão muda de lugar. */
  posicao: number;
  /** Indicador, médio, anelar e mínimo. */
  dedos: Dedo[];
  /** O dedo da mão direita, no tapping. */
  tapping: Dedo;
  /** Semitons que a corda foi esticada: ela sai do lugar. */
  esticada: number;
  /** De 1, no golpe da palheta, a 0. */
  golpe: number;
}

const suave = (x: number) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
const mistura = (a: number, b: number, x: number) => a + (b - a) * x;
/** Quanto antes da nota o dedo sai para buscá-la. */
const ANTECEDENCIA_S = 0.16;
const GOLPE_S = 0.12;
const DESCANSO = 0.75;

/** A última nota que já começou; -1 antes da primeira. */
export function notaEm(notas: Pick<NotaDoSolo, 'em'>[], pulso: number): number {
  let de = 0, ate = notas.length;
  while (de < ate) { const meio = (de + ate) >> 1; if (notas[meio]!.em <= pulso) de = meio + 1; else ate = meio; }
  return de - 1;
}

/** A casa do indicador em cada nota. Corda solta e tapping não dizem nada: a mão fica onde estava. */
export function posicoesDaMao(notas: NotaDoSolo[]): number[] {
  const primeira = notas.find((n) => n.dedo > 0);
  let atual = primeira ? primeira.casa - primeira.dedo + 1 : 1;
  return notas.map((n) => (n.dedo > 0 ? (atual = Math.max(1, n.casa - n.dedo + 1)) : atual));
}

export function quadroDaMao(notas: NotaDoSolo[], posicoes: number[], pulso: number, segundosPorPulso: number): QuadroDaMao {
  const i = notaEm(notas, pulso);
  const agora = notas[Math.max(0, i)]!;
  const depois = notas[i + 1];
  const s = i < 0 ? 0 : (pulso - agora.em) * segundosPorPulso;
  const segundos = agora.dura * segundosPorPulso;
  const soando = i >= 0 && s < segundos + 0.02;

  // A mão só parte para a próxima nota no fim desta, e chega na hora.
  const falta = depois ? (depois.em - pulso) * segundosPorPulso : Infinity;
  const intervalo = depois ? (depois.em - (i < 0 ? -Infinity : agora.em)) * segundosPorPulso : Infinity;
  const ida = depois ? suave(1 - falta / Math.min(ANTECEDENCIA_S, intervalo * 0.5)) : 0;
  const posicao = mistura(posicoes[Math.max(0, i)]!, depois ? posicoes[i + 1]! : posicoes[Math.max(0, i)]!, ida);

  const alvo = (nota: NotaDoSolo | undefined, dedo: number) => (nota && nota.dedo === dedo ? nota : null);
  const dedos = [1, 2, 3, 4].map((dedo): Dedo => {
    const meu = soando ? alvo(agora, dedo) : null;
    const proximo = alvo(depois, dedo);
    const casaDaMao = posicao + dedo - 1;
    const de: Dedo = meu ? { casa: meu.casa, corda: meu.corda, altura: 0 } : { casa: casaDaMao, corda: agora.corda + 0.35, altura: DESCANSO };
    const para: Dedo = proximo ? { casa: proximo.casa, corda: proximo.corda, altura: 0 } : { casa: casaDaMao, corda: (depois ?? agora).corda + 0.35, altura: DESCANSO };
    // No meio do caminho o dedo levanta, menos no deslize, que não solta a corda.
    const deslizando = !!meu && !!proximo && proximo.tecnica === 'deslize';
    const arco = deslizando || (de.altura > 0 && para.altura > 0) ? 0 : Math.sin(Math.PI * ida) * 0.35;
    return { casa: mistura(de.casa, para.casa, ida), corda: mistura(de.corda, para.corda, ida), altura: mistura(de.altura, para.altura, ida) + arco };
  });

  const batendo = soando && agora.tecnica === 'tapping' ? agora : null;
  const vaiBater = depois?.tecnica === 'tapping' ? depois : null;
  const onde = batendo ?? vaiBater ?? agora;
  const tapping: Dedo = { casa: onde.casa, corda: onde.corda, altura: mistura(batendo ? 0 : 1, vaiBater ? 0 : 1, ida) };

  const palhetada = agora.tecnica === 'palheta' || agora.tecnica === 'harmonico';
  return {
    nota: soando ? i : -1, posicao, dedos, tapping,
    esticada: soando ? Math.max(0, desvioDaCorda({ ...agora, tecnica: 'palheta' }, s, segundos, casaDeOrigem(notas, i))) : 0,
    golpe: soando && palhetada ? Math.max(0, 1 - s / GOLPE_S) : 0,
  };
}
