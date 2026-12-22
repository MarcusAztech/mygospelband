import type { NivelOuvido, PraticaLivre, TreinoDoDia, TreinosRapidos } from '@mgb/contratos';
import { resumoDoDia } from './dia';

/** Nome, texto e tela de cada treino fora das aulas. */
export const RAPIDOS = {
  ouvido: { icone: '👂', nome: 'Treino de ouvido', explica: 'Diga que acorde tocou.', rota: '/ouvido' },
  ritmo: { icone: '🥁', nome: 'Ler ritmo', explica: 'Leia as figuras e toque no tempo.', rota: '/ritmo' },
  pulso: { icone: '🧭', nome: 'Segurar o tempo', explica: 'O metrônomo some e você continua.', rota: '/pulso' },
  leitura: { icone: '🎼', nome: 'Ler notas', explica: 'Leia a pauta e toque no tecladinho.', rota: '/notas' },
  tom: { icone: '🔀', nome: 'Mudar de tom', explica: 'Troque os acordes de cabeça.', rota: '/mudar-tom' },
  escalas: { icone: '🎶', nome: 'Escalas', explica: 'Ache as notas do tom no instrumento.', rota: '/escalas' },
  trocas: { icone: '⏱️', nome: 'Troca de acordes', explica: 'Um minuto entre dois acordes no violão.', rota: '/trocas-acordes' },
  graus: { icone: '🔢', nome: 'Acordes em graus', explica: 'Entenda por que a música soa assim.', rota: '/graus' },
  vozes: { icone: '🎤', nome: 'Cantar em vozes', explica: 'Aprenda a linha da sua voz.', rota: '/vozes' },
  aquecer: { icone: '🔥', nome: 'Aquecer a voz', explica: 'Dois minutos antes de cantar, na sua extensão.', rota: '/aquecer' },
} as const satisfies Record<PraticaLivre, { icone: string; nome: string; explica: string; rota: string }>;

const NIVEL: Record<NivelOuvido, string> = { 1: 'fácil', 2: 'normal', 3: 'difícil' };

function quando(dia: string, hoje: string): string {
  const dias = Math.round((Date.parse(hoje) - Date.parse(dia)) / 86_400_000);
  return dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
}

export function situacaoDoTreino({ minutos, nivel, ultima }: TreinosRapidos['itens'][number], hoje: string): string {
  if (!ultima) return `${minutos} min · ainda não fez`;
  return [`${minutos} min`, ...(nivel ? [`nível ${NIVEL[nivel]}`] : []), `nota ${ultima.nota} ${quando(ultima.dia, hoje)}`].join(' · ');
}

type Item = TreinosRapidos['itens'][number];

/** Os que servem para o instrumento da pessoa vêm na frente; os outros continuam à mão. */
export const separarTreinos = (itens: Item[]) => ({ meus: itens.filter((i) => i.paraMim), outros: itens.filter((i) => !i.paraMim) });

/** O plano de hoje acabou e a meta ainda não: um treino rápido completa o dia. */
export function rapidoParaSeguir(t: Pick<TreinoDoDia, 'metaMinutos' | 'minutosFeitos' | 'itens' | 'precisaNivelar'> | undefined, rapidos: TreinosRapidos | undefined) {
  if (!t || t.precisaNivelar) return null;
  const { bateuMeta, proximo } = resumoDoDia(t);
  const item = rapidos?.itens.find((i) => i.tipo === rapidos.sugestao);
  return bateuMeta || proximo || !item ? null : { ...item, ...RAPIDOS[item.tipo] };
}
