import { tr } from '@/lib/idioma';
import type { Batida, PecaBateria } from '@mgb/contratos';
import { TEMPOS_DO_COMPASSO } from './batidas';
import { limitarBpm } from './ferramentas';

/** A levada que o baterista faz em cada parte de uma gravação, tirada dos toques que o app ouviu. Sem tela. */

export interface BateriaOuvida {
  bpm: number;
  /** Tempos em cada compasso. */
  tempos: number;
  compassos: readonly { em: number; ate: number }[];
  partes: readonly { nome: string; compasso: number; compassos: number; /** Quanto a bateria aparece na parte, de 0 a 1. */ tocam?: { bateria: number } | null }[];
  toques: readonly { em: number; peca: PecaBateria; forca: number; /** Foi num tambor, e não na peça escrita. */ tom?: string; /** Quanto o chimbal continua soando, de 0 a 1. */ soa?: number }[];
}
export interface LevadaOuvida { batida: Batida; /** Os compassos da música, contados do 1, em que a bateria sai dela. */ fora: number[]; /** Os tambores tocam em boa parte dos compassos, e o desenho não os mostra. */ tambores: boolean; /** Onde a mão do chimbal parece bater, se não for nele fechado. */ mao: 'aberto' | 'conducao' | null }

type Golpe = { tempo: number; peca: PecaBateria };
const PECAS: PecaBateria[] = ['prato', 'bumbo', 'caixa', 'chimbal'];
const chave = (passo: number, peca: PecaBateria) => `${passo} ${peca}`;

/** Em que tempo do compasso caiu cada toque, sem prender em nada. O que vem um pouco antes do 1 já é do compasso. */
function doCompasso({ toques, tempos }: BateriaOuvida, { em, ate }: { em: number; ate: number }): { golpes: Golpe[]; tambores: number; soam: number[] } {
  const tempo = (ate - em) / tempos;
  const daqui = toques.filter((t) => t.em >= em - tempo / 8 && t.em < ate - tempo / 8);
  return { golpes: daqui.filter((t) => !t.tom).map((t) => ({ tempo: (t.em - em) / tempo, peca: t.peca })), tambores: daqui.filter((t) => t.tom).length, soam: daqui.flatMap((t) => (t.peca === 'chimbal' && t.soa !== undefined ? [t.soa] : [])) };
}
/** O valor do meio, porque um toque só engana. Poucos toques não dizem nada. */
function maoDoChimbal(soam: number[]): LevadaOuvida['mao'] {
  const meio = soam.length < 6 ? 0 : [...soam].sort((a, b) => a - b)[Math.floor(soam.length / 2)]!;
  return meio >= 0.5 ? 'aberto' : meio >= 0.25 ? 'conducao' : null;
}
/** Só os que caem entre os tempos dizem se cada um se divide em quatro ou em três. */
const longeDaGrade = (golpes: Golpe[], porTempo: number) => golpes.filter((g) => Math.abs(g.tempo - Math.round(g.tempo)) > 0.15).reduce((s, g) => s + Math.abs(g.tempo - Math.round(g.tempo * porTempo) / porTempo), 0);

/** O chiado da caixa cobre o chimbal que bate com ela e o que vem logo depois. Se ele segue igual no resto do compasso, bateu ali também. */
function comOChimbalCoberto(golpes: Golpe[], tempos: number, porTempo: number): Golpe[] {
  const tem = (passo: number, ...pecas: PecaBateria[]) => golpes.some((g) => pecas.includes(g.peca) && Math.round(g.tempo * porTempo) === passo);
  for (const salto of porTempo === 4 ? [1, 2] : [1]) {
    const passos = Array.from({ length: (tempos * porTempo) / salto }, (_, i) => i * salto);
    const faltam = passos.filter((n) => !tem(n, 'chimbal', 'prato'));
    if (faltam.length >= passos.length * 0.4 || !faltam.every((n) => tem(n, 'caixa', 'bumbo') || tem(n - 1, 'caixa'))) continue;
    return [...golpes, ...faltam.map((n): Golpe => ({ tempo: n / porTempo, peca: 'chimbal' }))].sort((a, b) => a.tempo - b.tempo || PECAS.indexOf(a.peca) - PECAS.indexOf(b.peca));
  }
  return golpes;
}

/** O que se repete na maioria dos compassos inteiros da parte. Nulo quando se repetem menos de `minimo` toques ou a bateria quase não toca. */
export function levadaOuvida(musica: BateriaOuvida, qual: number, minimo = 2): LevadaOuvida | null {
  const { compassos, tempos } = musica;
  const parte = musica.partes[qual]!;
  const comum = compassos.reduce((s, c) => s + c.ate - c.em, 0) / (compassos.length || 1);
  const inteiros = compassos.map((c, i) => ({ c, i })).slice(parte.compasso, parte.compasso + parte.compassos).filter(({ c }) => c.ate - c.em > 0.8 * comum);
  if ((parte.tocam && parte.tocam.bateria < 0.25) || (tempos !== 4 && tempos !== 3) || inteiros.length < 2) return null;
  const lidos = inteiros.map(({ c }) => doCompasso(musica, c));
  const crus = lidos.map((l) => l.golpes);
  // Um toque perdido não diz como o tempo se divide.
  const entreOsTempos = crus.flat().filter((g) => Math.abs(g.tempo - Math.round(g.tempo)) > 0.15).length;
  const emTres = entreOsTempos > 0.15 * crus.flat().length && longeDaGrade(crus.flat(), 3) < 0.7 * longeDaGrade(crus.flat(), 4);
  if (emTres && tempos === 3) return null;
  const porTempo = emTres ? 3 : 4;
  const cada = crus.map((gs) => new Set(gs.map((g) => chave(Math.max(0, Math.round(g.tempo * porTempo)), g.peca))));
  const fica = (passo: number, peca: PecaBateria) => cada.filter((s) => s.has(chave(passo, peca))).length >= cada.length / 2;
  const certos = Array.from({ length: tempos * porTempo }, (_, passo) => PECAS.filter((peca) => fica(passo, peca)).map((peca): Golpe => ({ tempo: passo / porTempo, peca }))).flat();
  const fora = inteiros.filter((_, k) => {
    const faltam = certos.filter((g) => !cada[k]!.has(chave(Math.round(g.tempo * porTempo), g.peca))).length;
    return faltam + cada[k]!.size - (certos.length - faltam) + lidos[k]!.tambores > Math.max(2, certos.length * 0.35);
  }).map(({ i }) => i + 1);
  const golpes = comOChimbalCoberto(certos, tempos, porTempo);
  if (golpes.length < minimo || inteiros.length - fora.length < Math.max(2, inteiros.length / 2)) return null;

  const compasso = emTres ? '6/8' : tempos === 4 ? '4/4' : '3/4';
  const metade = TEMPOS_DO_COMPASSO[compasso];
  const dizer = (gs: Golpe[]) => gs.map((g) => chave(Math.round(g.tempo * porTempo), g.peca)).join();
  const repete = emTres && dizer(golpes.filter((g) => g.tempo < metade)) === dizer(golpes.filter((g) => g.tempo >= metade).map((g) => ({ ...g, tempo: g.tempo - metade })));
  const bpm = limitarBpm(Math.round(musica.bpm));
  return {
    batida: {
      id: `ouvida-${qual}`, nome: `A levada: ${parte.nome}`, instrumentos: ['bateria'], compasso, bpmDe: Math.min(40, bpm), bpmAte: bpm,
      quando: tr('É o que se repete na gravação, do jeito que o app ouviu. Confira de ouvido: ele pode perder toques fracos, e os tambores não aparecem no desenho.'),
      tempos: repete ? metade : tempos, golpes: repete ? golpes.filter((g) => g.tempo < metade) : golpes,
    },
    fora,
    tambores: lidos.filter((l) => l.tambores > 0).length >= lidos.length / 2,
    mao: maoDoChimbal(lidos.flatMap((l) => l.soam)),
  };
}

/** Cada levada diferente uma vez, com as partes que a usam. */
export function levadasOuvidas(musica: BateriaOuvida): (LevadaOuvida & { nomes: string[] })[] {
  const juntas = new Map<string, LevadaOuvida & { nomes: string[] }>();
  musica.partes.forEach(({ nome, compasso }, i) => {
    const l = levadaOuvida(musica, i);
    if (!l) return;
    const qual = JSON.stringify([l.batida.compasso, l.batida.golpes, l.mao]);
    const ja = juntas.get(qual);
    if (!ja) {
      const repetido = [...juntas.values()].some((x) => x.nomes.includes(nome));
      juntas.set(qual, { ...l, nomes: [repetido ? tr('{0}, compasso {1}', nome, compasso + 1) : nome] });
      return;
    }
    if (!ja.nomes.includes(nome)) ja.nomes.push(nome);
    ja.fora.push(...l.fora);
    ja.tambores ||= l.tambores;
  });
  return [...juntas.values()];
}
