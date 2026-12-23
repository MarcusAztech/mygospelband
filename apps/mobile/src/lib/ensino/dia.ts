import type { ItemDoDia, PassarRepertorio, TreinoDoDia } from '@mgb/contratos';
import type { Href } from 'expo-router';

/** O que o cartão "Treino de hoje" precisa, tirado da resposta da API. */
export function resumoDoDia(t: Pick<TreinoDoDia, 'metaMinutos' | 'minutosFeitos' | 'itens'>) {
  return {
    percentual: Math.min(100, Math.round((t.minutosFeitos / t.metaMinutos) * 100)),
    bateuMeta: t.minutosFeitos >= t.metaMinutos,
    proximo: t.itens.find((i) => !i.feito) ?? null,
  };
}

/** Aquecer antes de começar. Nas aulas do primeiro módulo ainda não: elas já são leves. */
export function antesDoTreino(t: Pick<TreinoDoDia, 'metaMinutos' | 'minutosFeitos' | 'itens'>): { titulo: string; rota: Href } | null {
  const { proximo } = resumoDoDia(t);
  if (!proximo || t.minutosFeitos > 0 || (proximo.tipo !== 'musica' && proximo.aulaId.split('-')[1] === '1')) return null;
  const { instrumento } = proximo;
  if (instrumento === 'voz') return { titulo: 'Aquecer a voz antes', rota: '/aquecer' };
  return { titulo: 'Aquecer as mãos antes', rota: instrumento === 'bateria' ? '/maos' : { pathname: '/dedos', params: { instrumento } } };
}

export function fraseSequencia({ sequencia: { atual }, minutosFeitos, paradoHa, itens }: Pick<TreinoDoDia, 'sequencia' | 'minutosFeitos' | 'paradoHa' | 'itens'>): string {
  if (atual === 0 && paradoHa) return `Que bom que você voltou. ${itens.some((i) => i.tipo === 'revisao') ? 'Hoje é dia de relembrar, sem pressa.' : 'Pratique hoje para começar uma sequência.'}`;
  if (atual === 0) return 'Pratique hoje para começar uma sequência.';
  if (minutosFeitos === 0) return `${atual} ${atual === 1 ? 'dia seguido' : 'dias seguidos'}. Pratique hoje para não perder.`;
  return atual === 1 ? 'Primeiro dia da sequência. Amanhã vira dois.' : `${atual} dias seguidos.`;
}

const NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function letrasDaSemana(semana: TreinoDoDia['semana']) {
  return semana.map(({ dia, minutos }) => {
    const nome = NOMES[new Date(`${dia}T12:00:00Z`).getUTCDay()]!;
    return { dia, letra: nome[0]!.toUpperCase(), nome, minutos };
  });
}

export function rotaDoItem(item: ItemDoDia): Href {
  return item.tipo === 'musica'
    ? { pathname: '/treino/[id]', params: { id: item.musicaId, cultoId: item.cultoId, igrejaId: item.igrejaId } }
    : `/aula/${item.aulaId}`;
}

/** O convite da véspera: passar o repertório inteiro, na ordem do culto. */
export function linhaDoRepertorio({ cultoId, igrejaId, dias, musicas, passadasHoje }: PassarRepertorio) {
  const feito = passadasHoje >= musicas;
  return {
    feito, quando: `Você está na escala ${dias ? 'amanhã' : 'hoje'}`,
    falta: feito ? 'Todas passadas hoje' : passadasHoje ? `${passadasHoje} de ${musicas} músicas passadas hoje` : `${musicas} músicas em sequência`,
    rota: { pathname: '/passar/[id]', params: { id: cultoId, igrejaId } } satisfies Href,
  };
}

/** Tudo o que muda quando a pessoa termina uma prática. */
export const CHAVES_DA_PRATICA = [['treino-do-dia'], ['conquistas'], ['aulas-indicadas'], ['treinos-rapidos'], ['mes-de-pratica'], ['dia-de-pratica'], ['pontos-da-pratica'], ['revisao-rapida']];

/** O treino de uma música indica aulas ainda não concluídas: concluir uma ou mudar de nível muda a lista. */
export const DO_TREINO_DA_MUSICA = { predicate: ({ queryKey: c }: { queryKey: readonly unknown[] }) => c[0] === 'cultos' && c[2] === 'treino' };
