import { tr } from '@/lib/idioma';
import type { Batida } from '@mgb/contratos';
import type { ParteEscrita } from './acordes-da-musica';
import { escreverCompassos } from './compassos-escritos';
import { type BateriaOuvida, levadaOuvida } from './levada-ouvida';
import { acordesOuvidos, type MusicaOuvida } from './musica-ouvida';

/** O ritmo que o baixista repete em cada parte de uma gravação, tirado das notas que o app ouviu. Sem tela. */

export interface MusicaComBaixo extends Omit<BateriaOuvida, 'toques' | 'partes' | 'compassos'> {
  compassos: readonly (BateriaOuvida['compassos'][number] & MusicaOuvida['compassos'][number])[];
  partes: readonly { nome: string; compasso: number; compassos: number; /** Quanto cada um aparece na parte, de 0 a 1. */ tocam?: { bateria: number; baixo: number } | null }[];
  baixo: readonly { em: number }[] | null;
  bateria?: BateriaOuvida['toques'] | null;
}
export interface RitmoDoBaixo { batida: Batida; nomes: string[]; /** Os compassos da música, contados do 1, em que o baixo sai do ritmo. */ fora: number[]; acordes: ParteEscrita[]; /** De 0 a 1, quantas notas caem com o bumbo. Nulo quando não dá para dizer. */ comBumbo: number | null }

const JUNTOS = 0.06;
const POUCAS = 6;

function comOBumbo({ compassos, baixo, bateria }: MusicaComBaixo, { compasso, compassos: quantos }: MusicaComBaixo['partes'][number]): number | null {
  const [de, ate] = [compassos[compasso]!.em - JUNTOS, compassos[compasso + quantos - 1]!.ate - JUNTOS];
  const daParte = <N extends { em: number }>(notas: readonly N[]) => notas.filter((n) => n.em >= de && n.em < ate);
  const notas = daParte(baixo ?? []);
  const bumbos = daParte(bateria ?? []).filter((t) => t.peca === 'bumbo');
  if (notas.length < POUCAS || bumbos.length < POUCAS / 2) return null;
  return notas.filter((n) => bumbos.some((b) => Math.abs(b.em - n.em) < JUNTOS)).length / notas.length;
}

/** Cada ritmo diferente uma vez, com as partes que o usam. */
export function ritmosDoBaixo(musica: MusicaComBaixo): RitmoDoBaixo[] {
  const { baixo } = musica;
  if (!baixo) return [];
  // A conta do que se repete é a da bateria, com o baixo no lugar de uma peça.
  const comoBateria: BateriaOuvida = {
    ...musica, partes: musica.partes.map((p) => ({ ...p, tocam: p.tocam && { bateria: p.tocam.baixo } })),
    toques: baixo.map(({ em }) => ({ em, peca: 'bumbo' as const, forca: 1 })),
  };
  const juntos = new Map<string, RitmoDoBaixo>();
  musica.partes.forEach((parte, i) => {
    const l = levadaOuvida(comoBateria, i, 1);
    if (!l) return;
    const golpes = l.batida.golpes.map(({ tempo }) => ({ tempo }));
    const qual = JSON.stringify([l.batida.compasso, golpes]);
    const acordes = acordesOuvidos({ ...musica, partes: [parte] }).map((a) => ({ nome: a.partes[0]!, acordes: escreverCompassos(a.acordes) }));
    const ja = juntos.get(qual);
    if (ja) {
      ja.fora.push(...l.fora);
      for (const a of acordes) if (!ja.acordes.some((x) => x.acordes === a.acordes || x.nome === a.nome)) ja.acordes.push(a);
      if (!ja.nomes.includes(parte.nome)) ja.nomes.push(parte.nome);
      return;
    }
    const repetido = [...juntos.values()].some((r) => r.nomes.includes(parte.nome));
    juntos.set(qual, {
      batida: { ...l.batida, id: `baixo-${i}`, nome: tr('O ritmo do baixo: {0}', parte.nome), instrumentos: ['baixo'], golpes, quando: tr('É o que se repete na gravação, do jeito que o app ouviu. Aqui ele toca a fundamental de cada acorde; o baixista pode usar outras notas.') },
      nomes: [repetido ? tr('{0}, compasso {1}', parte.nome, parte.compasso + 1) : parte.nome], fora: l.fora, acordes, comBumbo: comOBumbo(musica, parte),
    });
  });
  return [...juntos.values()];
}
