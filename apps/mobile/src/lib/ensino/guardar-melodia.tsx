import { tr } from '@/lib/idioma';
import { Guardados, type TipoGuardado } from './guardados';
import type { Melodia } from './melodia-cantada';
import { escreverMelodias, guardarMelodia, lerMelodias, MAXIMO_DE_MELODIAS, type MelodiaGuardada } from './melodias-guardadas';

const MELODIAS: TipoGuardado<MelodiaGuardada> = {
  chave: 'mgb.melodias', titulo: tr('Minhas melodias'), doNome: tr('Nome da melodia'), guardarEsta: tr('Guardar esta melodia'), varias: 'melodias',
  maximo: MAXIMO_DE_MELODIAS, ler: lerMelodias, escrever: escreverMelodias, guardar: guardarMelodia,
};

/** Dar nome à melodia cantada e voltar a ela depois. `atual` nulo quando ainda não há melodia. */
export function GuardarMelodia({ atual, aoAbrir }: { atual: Melodia | null; aoAbrir: (m: Melodia) => void }) {
  return <Guardados tipo={MELODIAS} atual={atual && { notas: atual.notas, ritmo: atual.ritmo }} aoAbrir={({ notas, ritmo }) => aoAbrir({ notas, ritmo, solta: true })} />;
}
