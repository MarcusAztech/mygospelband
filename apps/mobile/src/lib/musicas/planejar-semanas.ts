import type { Culto, Musica } from '@mgb/contratos';
import { sugerirLista, type Escolhida } from './sugerir-lista';

/** Sugere de uma vez o repertório dos próximos cultos que ainda não têm músicas. Sem React, para poder testar. */

const DIA = 86_400_000;
const SEMANAS = 5;

export interface PlanoDoCulto { culto: Culto; escolhidas: Escolhida[] }
export interface Regras {
  quantas: number;
  /** Distância mínima entre dois cultos com a mesma música. */
  semanasSemRepetir: number;
  /** 0 = a melhor sugestão; cada número seguinte embaralha um pouco. */
  vez: number;
}
/** O que se toca em cada data: repertórios já salvos e o que o plano pôs. */
type Tocadas = { data: number; ids: string[] }[];

/** Cultos (não ensaios nem eventos) sem músicas nas próximas cinco semanas. */
export function cultosVazios(cultos: Culto[], agora: Date): Culto[] {
  const fim = agora.getTime() + SEMANAS * 7 * DIA;
  return cultos.filter((c) => c.tipo === 'culto' && c.repertorio.length === 0 && Date.parse(c.data) >= agora.getTime() && Date.parse(c.data) <= fim)
    .sort((a, b) => a.data.localeCompare(b.data));
}

const jaMarcadas = (cultos: Culto[]): Tocadas =>
  cultos.filter((c) => c.tipo !== 'ensaio' && c.repertorio.length > 0).map((c) => ({ data: Date.parse(c.data), ids: c.repertorio.map((r) => r.musicaId) }));

/** Músicas livres para a data, com a última vez vista a partir dela. */
function livres(musicas: Musica[], tocadas: Tocadas, data: number, semanas: number): Musica[] {
  return musicas.flatMap((m) => {
    const datas = tocadas.filter((t) => t.ids.includes(m.id)).map((t) => t.data);
    // Um dia de folga: culto de domingo de manhã e o de domingo à noite, semanas depois, contam semanas inteiras.
    if (datas.some((d) => Math.abs(d - data) < semanas * 7 * DIA - DIA)) return [];
    const antes = Math.max(...datas.filter((d) => d < data), m.uso?.ultimaVez ? Date.parse(m.uso.ultimaVez) : -Infinity);
    const uso = { ultimoTom: null, vezesRecentes: 0, ...m.uso, ultimaVez: Number.isFinite(antes) ? new Date(antes).toISOString() : null, proximaVez: null };
    // O pedido da banda já foi atendido no culto anterior.
    return [{ ...m, uso, sugestao: datas.length > 0 ? null : m.sugestao }];
  });
}

/** Devolve as músicas como estão no catálogo, sem o ajuste da conta. */
const originais = (escolhidas: Escolhida[], musicas: Musica[]) =>
  escolhidas.map((e) => ({ ...e, musica: musicas.find((m) => m.id === e.musica.id)! }));

export function planejar(musicas: Musica[], cultos: Culto[], agora: Date, r: Regras): PlanoDoCulto[] {
  const tocadas = jaMarcadas(cultos);
  return cultosVazios(cultos, agora).map((culto) => {
    const data = Date.parse(culto.data);
    const escolhidas = originais(sugerirLista(livres(musicas, tocadas, data, r.semanasSemRepetir),
      { data: new Date(data), quantas: r.quantas, tema: null, jaTem: [], vez: r.vez }), musicas);
    tocadas.push({ data, ids: escolhidas.map((e) => e.musica.id) });
    return { culto, escolhidas };
  });
}

/**
 * Troca uma música por outra que caiba naquela data. Os outros cultos do plano não mudam.
 * `recusadas` são as que a pessoa já trocou neste culto. Nulo = não há outra.
 */
export function trocarNoPlano(plano: PlanoDoCulto[], cultoId: string, musicaId: string, recusadas: string[], musicas: Musica[], cultos: Culto[], r: Regras): PlanoDoCulto[] | null {
  const alvo = plano.find((p) => p.culto.id === cultoId);
  if (!alvo) return null;
  const data = Date.parse(alvo.culto.data);
  const tocadas = [...jaMarcadas(cultos), ...plano.filter((p) => p !== alvo).map((p) => ({ data: Date.parse(p.culto.data), ids: p.escolhidas.map((e) => e.musica.id) }))];
  const fora = new Set([musicaId, ...recusadas, ...alvo.escolhidas.map((e) => e.musica.id)]);
  const [outra] = originais(sugerirLista(livres(musicas, tocadas, data, r.semanasSemRepetir).filter((m) => !fora.has(m.id)),
    { data: new Date(data), quantas: 1, tema: null, jaTem: [], vez: 0 }), musicas);
  if (!outra) return null;
  return plano.map((p) => (p === alvo ? { ...p, escolhidas: p.escolhidas.map((e) => (e.musica.id === musicaId ? outra : e)) } : p));
}
