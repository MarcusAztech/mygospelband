import { NOTA_FIRME, type AreaDaPratica, type AvaliacaoExercicio, type InstrumentoEnsino, type PontosDaPratica, type PraticaLivre } from '@mgb/contratos';

const AREA: Record<AvaliacaoExercicio['tipo'], AreaDaPratica | null> = {
  ritmo: 'tempo', batida: 'tempo', levada: 'tempo', musica: 'tempo', acompanhar: 'tempo',
  notas: 'notas', cordas: 'notas', acorde: 'acordes', progressao: 'acordes', cifras: 'acordes',
  cantar: 'canto', 'musica-canto': 'canto',
  // Afinar é cuidar do instrumento, não de como se toca.
  afinar: null,
};

const TREINO: Record<AreaDaPratica, Partial<Record<InstrumentoEnsino, PraticaLivre>>> = {
  tempo: { teclado: 'pulso', violao: 'pulso', guitarra: 'pulso', baixo: 'pulso', bateria: 'pulso', voz: 'pulso' },
  notas: { teclado: 'escalas', violao: 'escalas', guitarra: 'escalas', baixo: 'escalas' },
  acordes: { teclado: 'inversoes', violao: 'trocas', guitarra: 'trocas' },
  canto: { voz: 'numeros' },
};

/** Com menos exercícios do que isto, uma nota ruim sozinha pareceria um problema. */
const MINIMO = 5;
export const DIAS_DOS_PONTOS = 30;

export const diasAntes = (dia: string, n: number): string => new Date(Date.parse(dia) - n * 86_400_000).toISOString().slice(0, 10);
const media = (notas: number[]) => (notas.length < MINIMO ? null : Math.round(notas.reduce((s, n) => s + n, 0) / notas.length));

type Praticado = { dia: string; instrumento: InstrumentoEnsino; avaliacoes: AvaliacaoExercicio[] };

/** A nota de cada área nos últimos 30 dias, ao lado dos 30 anteriores. O que a pessoa contestou e o que o app ouviu mal não contam. */
export function resumirPontos(praticado: Praticado[], hoje: string): PontosDaPratica['itens'] {
  const [desde, antesDesde] = [diasAntes(hoje, DIAS_DOS_PONTOS - 1), diasAntes(hoje, 2 * DIAS_DOS_PONTOS - 1)];
  const grupos = new Map<string, { instrumento: InstrumentoEnsino; area: AreaDaPratica; agora: number[]; antes: number[] }>();
  for (const { dia, instrumento, avaliacoes } of praticado) {
    if (dia < antesDesde) continue;
    for (const a of avaliacoes) {
      const area = AREA[a.tipo];
      if (!area || a.contestada || a.confianca === 'baixa') continue;
      const chave = `${instrumento} ${area}`;
      const grupo = grupos.get(chave) ?? { instrumento, area, agora: [], antes: [] };
      grupos.set(chave, grupo);
      grupo[dia >= desde ? 'agora' : 'antes'].push(a.nota);
    }
  }
  return [...grupos.values()].flatMap(({ instrumento, area, agora, antes }) => {
    const nota = media(agora);
    if (nota === null) return [];
    return [{ instrumento, area, nota, exercicios: agora.length, antes: media(antes), treino: nota < NOTA_FIRME ? TREINO[area][instrumento] ?? null : null }];
  }).sort((a, b) => a.nota - b.nota);
}
