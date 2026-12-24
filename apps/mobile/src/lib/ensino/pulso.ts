import { tr } from '@/lib/idioma';
import type { AndamentoDoPulso, NivelOuvido } from '@mgb/contratos';
import { pontosDoDesvio } from './avaliacao';
import type { ToqueNoTempo } from './desenho-do-tempo';

/** Contas de segurar o tempo sem o clique, sem som nem tela. */

export interface PulsoDoTreino { forte: boolean; /** Em qual das vezes sem clique ele cai, a partir de zero. Nulo: tem clique. */ vez: number | null }

/** Todos os pulsos, em ordem. Termina com um compasso de clique, para a pessoa ouvir se ainda estava junto. */
export function pulsosDoTreino({ pulsos, comClique, semClique }: AndamentoDoPulso, vezes: number): PulsoDoTreino[] {
  const compasso = (vez: number | null) => Array.from({ length: pulsos }, (_, i) => ({ forte: i === 0, vez }));
  const compassos = (quantos: number, vez: number | null) => Array.from({ length: quantos }, () => compasso(vez)).flat();
  return [...Array.from({ length: vezes }, (_, v) => [...compassos(comClique, null), ...compassos(semClique, v)]).flat(), ...compasso(null)];
}

export interface ResultadoDoPulso {
  nota: number;
  /** O andamento que a pessoa segurou sozinha. Nulo se bateu pouco. */
  bpmSemClique: number | null;
  /** Quanto ela estava fora, em ms, na última batida de cada vez sem clique. Negativo é adiantada. */
  voltas: (number | null)[];
  retorno: string;
  toques: ToqueNoTempo[];
}

const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  return o.length ? (o[Math.floor((o.length - 1) / 2)]! + o[Math.floor(o.length / 2)]!) / 2 : 0;
};

/** Junta cada toque ao pulso mais perto, até meio tempo. Um pulso fica só com o toque mais próximo. */
function juntar(toques: number[], inicio: number, intervalo: number, total: number) {
  const desvios = new Map<number, number>();
  const sobras: number[] = [];
  for (const t of toques) {
    const i = Math.round((t - inicio) / intervalo);
    if (i < 0 || i >= total) continue;
    const d = t - inicio - i * intervalo;
    const antes = desvios.get(i);
    if (antes !== undefined) sobras.push(i);
    if (antes === undefined || Math.abs(d) < Math.abs(antes)) desvios.set(i, d);
  }
  return { desvios, sobras };
}

/**
 * Só o silêncio vale nota. O erro que a pessoa já tinha com o clique tocando é do aparelho, do fone ou do jeito dela,
 * e sai da conta: aqui importa se ela mantém o mesmo tempo sozinha.
 */
export function avaliarPulso({ bpm }: Pick<AndamentoDoPulso, 'bpm'>, pulsos: PulsoDoTreino[], inicio: number, toques: number[]): ResultadoDoPulso {
  const intervalo = 60_000 / bpm;
  const comClique = [...juntar(toques, inicio, intervalo, pulsos.length).desvios].flatMap(([i, d]) => (pulsos[i]!.vez === null ? [d] : []));
  const { desvios, sobras } = juntar(toques, inicio + mediana(comClique), intervalo, pulsos.length);

  const silencio = pulsos.flatMap(({ vez }, i) => (vez === null ? [] : [{ i, vez, desvio: desvios.get(i) }]));
  const batidos = silencio.flatMap((s) => (s.desvio === undefined
    ? [] : [{ vez: s.vez, desvio: s.desvio, passou: s.i - silencio.find((x) => x.vez === s.vez)!.i + 1 }]));
  const aMais = sobras.filter((i) => pulsos[i]!.vez !== null).length;
  const pontos = batidos.reduce((s, b) => s + Math.max(0, pontosDoDesvio(b.desvio)), 0) - aMais * 50;
  const nota = Math.max(0, Math.round(pontos / silencio.length));

  // Quantos ms a pessoa ganha ou perde a cada batida, contando do último clique ouvido.
  const porBatida = batidos.reduce((s, b) => s + b.passou * b.desvio, 0) / Math.max(1, batidos.reduce((s, b) => s + b.passou ** 2, 0));
  const bpmSemClique = batidos.length * 2 >= silencio.length ? Math.round(60_000 / (intervalo + porBatida)) : null;
  const voltas = [...new Set(silencio.map((s) => s.vez))].map((vez) => {
    const ultima = batidos.findLast((b) => b.vez === vez);
    return ultima ? Math.round(ultima.desvio) + 0 : null;
  });
  const todos = pulsos.map(({ vez }, tempo) => ({ tempo, desvio: desvios.get(tempo) ?? null, sozinho: vez !== null }));
  return { nota, bpmSemClique, voltas, toques: todos, retorno: retornoDoPulso() };

  function retornoDoPulso(): string {
    if (batidos.length < silencio.length * 0.7) return tr('Quando o clique some, continue batendo. É aí que o treino acontece.');
    if (aMais > silencio.length / 4) return tr('Vieram batidas a mais. É uma batida por tempo, sem dobrar.');
    if (nota >= 90) return tr('O clique voltou e você ainda estava lá. A banda pode confiar.');
    if (bpmSemClique! > bpm) return tr('Sem o clique você correu: o tempo era {0} e foi a {1}. Respire e conte em voz alta.', bpm, bpmSemClique);
    if (bpmSemClique! < bpm) return tr('Sem o clique você arrastou: o tempo era {0} e caiu para {1}. Pense na próxima batida antes dela chegar.', bpm, bpmSemClique);
    return tr('Você não correu nem arrastou, mas o tempo balançou. Conte em voz alta para as batidas ficarem iguais.');
  }
}

/** Uma frase para cada vez que o clique sumiu. */
export function comoVoltou(desvio: number | null): string {
  if (desvio === null) return tr('○ sem batida');
  if (Math.abs(desvio) <= 40) return tr('✓ junto com o clique');
  return desvio < 0 ? tr('← {0} ms adiantada', -desvio) : tr('→ {0} ms atrasada', desvio);
}

export const NIVEIS_PULSO: Record<NivelOuvido, { nome: string; explica: string }> = {
  1: { nome: tr('Fácil'), explica: tr('O clique some por pouco tempo.') },
  2: { nome: tr('Normal'), explica: tr('Metade do tempo é sem clique.') },
  3: { nome: tr('Difícil'), explica: tr('Quase tudo é com você.') },
};
