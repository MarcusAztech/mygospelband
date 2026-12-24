import { tr } from '@/lib/idioma';
import type { PecaBateria } from '@mgb/contratos';

/** Notas do padrão General MIDI, usado pelas baterias eletrônicas, agrupadas pela peça que a aula pede. */
const DO_MIDI: Record<PecaBateria, number[]> = {
  bumbo: [35, 36],
  caixa: [37, 38, 40],
  chimbal: [42, 44, 46],
  prato: [49, 51, 52, 53, 55, 57, 59],
};

/** Teclas do computador, para treinar sem bateria. */
export const TECLAS: Record<PecaBateria, string> = { bumbo: 'F', caixa: 'J', chimbal: 'K', prato: 'L' };

export const NOME_PECA: Record<PecaBateria, string> = { bumbo: tr('Bumbo'), caixa: tr('Caixa'), chimbal: tr('Chimbal'), prato: tr('Prato') };

const PECAS = Object.keys(DO_MIDI) as PecaBateria[];

/** A nota mais comum de cada peça, para acender a caixinha dela. */
export const notaDaPeca = (peca: PecaBateria): number => ({ bumbo: 36, caixa: 38, chimbal: 42, prato: 49 })[peca];
export const pecaDoMidi = (nota: number): PecaBateria | null => PECAS.find((p) => DO_MIDI[p].includes(nota)) ?? null;
export const pecaDaTecla = (tecla: string): PecaBateria | null => PECAS.find((p) => TECLAS[p] === tecla.toUpperCase()) ?? null;
