import { acordesPorParte, transporAcorde } from '@mgb/contratos';
import { semitons, tomComCapo } from '../tom';
import { formaNoViolao, lerAcorde } from './acorde';

const CASA_MAXIMA = 7;

/** Quatro cordas presas ou mais e nenhuma solta: é a mão fechada (quase sempre pestana) que cansa quem está começando. */
function pesado(acorde: string): boolean {
  const lido = lerAcorde(acorde);
  const forma = lido && formaNoViolao(lido);
  return !!forma && !forma.includes(0) && forma.filter((c) => c !== null).length >= 4;
}

export interface SugestaoCapo { casa: number; tom: string; semPestana: boolean }

/** Casa do capotraste que deixa a cifra mais fácil no tom do culto. Nulo quando sem ele já está bom, ou quando quase não ajudaria. */
export function sugerirCapo(conteudo: string, tomEscrito: string | null, tomDoCulto: string | null): SugestaoCapo | null {
  const mover = semitons(tomEscrito, tomDoCulto);
  if (mover === null) return null;
  const vezes = new Map<string, number>();
  for (const a of acordesPorParte(conteudo).flatMap((p) => p.acordes)) vezes.set(a, (vezes.get(a) ?? 0) + 1);
  const pesados = (casa: number) => [...vezes].reduce((s, [a, n]) => s + (pesado(transporAcorde(a, mover - casa, tomComCapo(tomDoCulto, casa))) ? n : 0), 0);
  const sem = pesados(0);
  // Cada casa para cima encurta o braço e afina o som: só vale subir muito se poupar bastante a mão.
  const porCasa = [...vezes.values()].reduce((s, n) => s + n, 0) * 0.05;
  let melhor = { casa: 0, pesados: sem };
  for (let casa = 1; casa <= CASA_MAXIMA; casa += 1) {
    const p = pesados(casa);
    if (p + casa * porCasa < melhor.pesados + melhor.casa * porCasa) melhor = { casa, pesados: p };
  }
  // Se dá no mesmo, a casa que mantém os acordes como foram escritos: é a mesma que o ensaio indica para tocar junto com a gravação.
  const comoEscrita = (mover + 12) % 12;
  if (melhor.casa > 0 && comoEscrita > 0 && comoEscrita <= CASA_MAXIMA && pesados(comoEscrita) <= melhor.pesados) melhor = { casa: comoEscrita, pesados: pesados(comoEscrita) };
  if (melhor.casa === 0 || melhor.pesados > sem / 2) return null;
  return { casa: melhor.casa, tom: tomComCapo(tomDoCulto, melhor.casa)!, semPestana: melhor.pesados === 0 };
}

/** Casa escolhida em cada versão e tom. No tom novo a casa antiga não serve, por isso o tom entra na chave. */
export type Capos = Record<string, number>;

/** O cofre do celular aceita pouco texto por chave: basta o fim do código da versão (o começo é a hora, igual em músicas cadastradas juntas), e saem as escolhas mais antigas. */
const MAXIMO_GUARDADO = 80;

export function chaveDoCapo(versaoId: string | undefined, tom: string | null): string | null {
  return versaoId && tom ? `${versaoId.slice(-8)}|${tom}` : null;
}

export function lembrarCapo(capos: Capos, chave: string, casa: number): Capos {
  const outros = Object.entries(capos).filter(([c]) => c !== chave);
  return Object.fromEntries((casa > 0 ? [...outros, [chave, casa] as const] : outros).slice(-MAXIMO_GUARDADO));
}

export function lerCapos(texto: string | null): Capos {
  try {
    const v: unknown = JSON.parse(texto ?? 'null');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([, casa]) => Number.isInteger(casa) && casa >= 1 && casa <= 9)) as Capos;
  } catch { return {}; }
}
