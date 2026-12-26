import { tr } from '@/lib/idioma';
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

/** No teclado, o treino do dia abre pelos cinco dedos, com o metrônomo, e só depois vai para a aula. */
export function aquecimentoPrimeiro(t: Pick<TreinoDoDia, 'metaMinutos' | 'minutosFeitos' | 'itens'>): Href | null {
  const { proximo } = resumoDoDia(t);
  return proximo?.instrumento === 'teclado' && t.minutosFeitos === 0 ? { pathname: '/dedos', params: { instrumento: 'teclado', exercicio: 'cinco', treino: '1' } } : null;
}

/** Aquecer antes de começar. Nas aulas do primeiro módulo ainda não: elas já são leves. */
export function antesDoTreino(t: Pick<TreinoDoDia, 'metaMinutos' | 'minutosFeitos' | 'itens'>): { titulo: string; rota: Href } | null {
  const { proximo } = resumoDoDia(t);
  if (!proximo || t.minutosFeitos > 0 || (proximo.tipo !== 'musica' && proximo.aulaId.split('-')[1] === '1')) return null;
  const { instrumento } = proximo;
  if (instrumento === 'voz') return { titulo: tr('Aquecer a voz antes'), rota: '/aquecer' };
  return { titulo: tr('Aquecer as mãos antes'), rota: instrumento === 'bateria' ? '/maos' : { pathname: '/dedos', params: { instrumento } } };
}

export function fraseSequencia({ sequencia: { atual }, minutosFeitos, paradoHa, itens }: Pick<TreinoDoDia, 'sequencia' | 'minutosFeitos' | 'paradoHa' | 'itens'>): string {
  if (atual === 0 && paradoHa) return tr('Que bom que você voltou. {0}', itens.some((i) => i.tipo === 'revisao') ? tr('Hoje é dia de relembrar, sem pressa.') : tr('Pratique hoje para começar uma sequência.'));
  if (atual === 0) return tr('Pratique hoje para começar uma sequência.');
  if (minutosFeitos === 0) return tr('{0} {1}. Pratique hoje para não perder.', atual, atual === 1 ? tr('dia seguido') : tr('dias seguidos'));
  return atual === 1 ? tr('Primeiro dia da sequência. Amanhã vira dois.') : tr('{0} dias seguidos.', atual);
}

const NOMES = ['domingo', 'segunda', tr('terça'), 'quarta', 'quinta', 'sexta', tr('sábado')];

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
    feito, quando: tr('Você está na escala {0}', dias ? tr('amanhã') : 'hoje'),
    falta: feito ? tr('Todas passadas hoje') : passadasHoje ? tr('{0} de {1} músicas passadas hoje', passadasHoje, musicas) : tr('{0} músicas em sequência', musicas),
    rota: { pathname: '/passar/[id]', params: { id: cultoId, igrejaId } } satisfies Href,
  };
}

/** Tudo o que muda quando a pessoa termina uma prática. */
export const CHAVES_DA_PRATICA = [['treino-do-dia'], ['conquistas'], ['aulas-indicadas'], ['treinos-rapidos'], ['mes-de-pratica'], ['dia-de-pratica'], ['pontos-da-pratica'], ['revisao-rapida']];

/** O treino de uma música indica aulas ainda não concluídas: concluir uma ou mudar de nível muda a lista. */
export const DO_TREINO_DA_MUSICA = { predicate: ({ queryKey: c }: { queryKey: readonly unknown[] }) => c[0] === 'cultos' && c[2] === 'treino' };
