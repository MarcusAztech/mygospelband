import type { InstrumentoEnsino, RevisaoRapida } from '@mgb/contratos';
import { buscarAula, TRILHAS } from './trilhas.js';

/** Com menos do que isto, o treino de hoje já dá conta. */
const MINIMO = 3;
const MAXIMO = 5;

const INSTRUMENTO = new Map(TRILHAS.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => [a.id, t.instrumento] as const))));

/**
 * Um exercício de cada aula vencida, misturando assuntos. `praticados` vem do instrumento mais recente ao mais antigo.
 * O exercício muda com o dia, para a mesma aula não voltar sempre igual; afinar não é revisão.
 */
export function montarRevisao(vencidas: { aulaId: string; revisarEm: string }[], praticados: InstrumentoEnsino[], hoje: string): RevisaoRapida {
  const dia = Math.floor(Date.parse(hoje) / 86_400_000);
  const possiveis = [...vencidas].sort((a, b) => a.revisarEm.localeCompare(b.revisarEm)).flatMap(({ aulaId }) => {
    const [aula, instrumento] = [buscarAula(aulaId), INSTRUMENTO.get(aulaId)];
    const exercicios = aula?.exercicios.filter((e) => e.tipo !== 'afinar') ?? [];
    if (!aula || !instrumento || !exercicios.length) return [];
    return [{ instrumento, minutos: Math.ceil(aula.minutos / aula.exercicios.length), item: { aulaId, titulo: aula.titulo, exercicio: exercicios[dia % exercicios.length]! } }];
  });
  const instrumento = praticados.find((i) => possiveis.filter((p) => p.instrumento === i).length >= MINIMO) ?? null;
  const escolhidas = possiveis.filter((p) => p.instrumento === instrumento).slice(0, MAXIMO);
  return { instrumento, minutos: escolhidas.reduce((s, p) => s + p.minutos, 0), itens: escolhidas.map((p) => p.item) };
}
