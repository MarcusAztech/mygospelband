import { tr } from '@/lib/idioma';
import type { NivelOuvido, PerguntaTonica } from '@mgb/contratos';

/** Regras do treino de achar o tom, sem som nem tela. */

export interface TomDito { tonica: number; menor: boolean }
type TomCerto = Pick<PerguntaTonica, 'tonica' | 'menor' | 'tomFalado'>;
type Nota = PerguntaTonica['melodia'][number];

const NOMES = [tr('Dó'), tr('Ré♭'), tr('Ré'), 'Mi♭', 'Mi', tr('Fá'), tr('Fá#'), tr('Sol'), tr('Lá♭'), tr('Lá'), 'Si♭', 'Si'];
/** No tom menor alguns nomes mudam: ninguém diz Ré♭ menor. */
const NOMES_NO_MENOR: Record<number, string> = { 1: tr('Dó#'), 8: tr('Sol#') };
export const notaDoNome = ({ tonica, menor }: TomDito) => (menor && NOMES_NO_MENOR[tonica]) || NOMES[tonica]!;
export const nomeDoTom = (t: TomDito) => `${notaDoNome(t)} ${t.menor ? 'menor' : 'maior'}`;

export const acertou = (certo: TomDito, dito: TomDito) => certo.tonica === dito.tonica && certo.menor === dito.menor;

/** O que dizer depois da resposta: o engano quase sempre é um tom parente do certo. */
export function conferirTom(certo: TomCerto, dito: TomDito): string {
  const { tomFalado } = certo;
  if (acertou(certo, dito)) return tr('Isso! É {0}.', tomFalado);
  if (certo.tonica === dito.tonica) {
    return tr('Quase: a nota está certa, mas era {0}. Quem muda é a terça, a terceira nota da escala: no menor ela fica meio tom mais baixa.', tomFalado);
  }
  const relativo = { tonica: (certo.tonica + (certo.menor ? 3 : 9)) % 12, menor: !certo.menor };
  if (dito.tonica === relativo.tonica) {
    return tr('Era {0}. Você foi para {1}, o tom relativo: ele usa quase os mesmos acordes, mas a melodia descansa em outro lugar.', tomFalado, nomeDoTom(relativo));
  }
  const distancia = (dito.tonica - certo.tonica + 12) % 12;
  if (distancia === 7) return tr('Era {0}. Você achou a quinta dele, que soa firme, mas ainda pede para voltar para casa.', tomFalado);
  if (distancia === 5) return tr('Era {0}. Você achou a quarta dele, que combina com a melodia, mas não é onde ela descansa.', tomFalado);
  return tr('Era {0}. Compare os dois sons abaixo: no certo, o acorde soa como chegar em casa.', tomFalado);
}

export const notaDoTom = (acertos: boolean[]) => Math.round((acertos.filter(Boolean).length / Math.max(1, acertos.length)) * 100);

const PAUSA = 0.4, ACORDE = 2.2;

/** A melodia e, em seguida, o acorde do tom dito: se for o certo, soa como chegar em casa. */
export function somDaConferencia(melodia: Nota[], { tonica, menor }: TomDito): Nota[] {
  const ultima = melodia.at(-1)!;
  const em = ultima.em + ultima.dura + PAUSA;
  return [...melodia, ...[0, 12, menor ? 15 : 16, 19].map((i) => ({ nota: 48 + tonica + i, em, dura: ACORDE }))];
}

export const NIVEIS_TONICA: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('A melodia termina descansando na nota do tom.') },
  2: { nome: tr('Normal'), explica: tr('Quase sempre a melodia para antes de descansar, e aparecem mais tons.') },
  3: { nome: tr('Difícil'), explica: tr('Qualquer tom, maior ou menor.') },
};
