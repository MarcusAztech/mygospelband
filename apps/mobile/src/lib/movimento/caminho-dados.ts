import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';

/** As paradas entre "fui escalado" e "chegou o culto". Cada uma leva à área do app que resolve aquela parte. */
export type ChaveEtapa = 'escala' | 'musicas' | 'treino' | 'ensaio' | 'culto';
export type Rota = { pathname: '/culto/[id]' | '/ensaio/[id]' | '/passar/[id]' | '/aulas-do-culto/[id]' | '/acompanhar/[id]'; params: { id: string; igrejaId: string } };
export interface Etapa { chave: ChaveEtapa; nome: string; detalhe: string; feito: boolean; rota: Rota | null }

const DIA = 86_400_000;
const meiaNoite = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** "hoje", "amanhã", "em 4 dias". Conta dias do calendário, não de 24 horas. */
export function faltaQuanto(data: string, agora: Date): string {
  const dias = Math.round((meiaNoite(new Date(data)) - meiaNoite(agora)) / DIA);
  return dias < 0 ? tr('já foi') : dias === 0 ? 'hoje' : dias === 1 ? tr('amanhã') : tr('em {0} dias', dias);
}

/** O último ensaio marcado antes do culto, do mesmo ministério. */
export function ensaioAntes(culto: Culto, todos: Culto[]): Culto | null {
  return todos.filter((c) => c.tipo === 'ensaio' && c.id !== culto.id && c.ministerioId === culto.ministerioId && c.data < culto.data
    && new Date(culto.data).getTime() - new Date(c.data).getTime() <= 14 * DIA)
    .sort((a, b) => b.data.localeCompare(a.data))[0] ?? null;
}

const quantas = (n: number) => (n === 1 ? tr('1 música') : tr('{0} músicas', n));

interface Pedido { culto: Culto; todos: Culto[]; igrejaId: string; percentual: number | null; agora: Date }

function fim({ culto, todos, igrejaId, agora }: Pedido): Etapa[] {
  const ensaio = culto.tipo === 'ensaio' ? null : ensaioAntes(culto, todos);
  const passou = (c: Culto) => new Date(c.data) < agora;
  return [
    ...(ensaio ? [{ chave: 'ensaio' as const, nome: tr('Ensaio'), detalhe: faltaQuanto(ensaio.data, agora), feito: passou(ensaio),
      rota: { pathname: '/culto/[id]' as const, params: { id: ensaio.id, igrejaId } } }] : []),
    { chave: 'culto', nome: culto.tipo === 'ensaio' ? tr('Ensaio') : culto.tipo === 'evento' ? tr('Evento') : tr('Culto'), detalhe: faltaQuanto(culto.data, agora), feito: passou(culto),
      rota: culto.repertorio.length ? { pathname: '/acompanhar/[id]', params: { id: culto.id, igrejaId } } : null },
  ];
}

/** Para quem toca: a própria resposta e o próprio treino. */
export function caminhoDaPessoa(p: Pedido & { confirmacao: 'pendente' | 'confirmado' | 'recusado' }): Etapa[] {
  const { culto, igrejaId, percentual } = p;
  const params = { id: culto.id, igrejaId };
  const temMusica = culto.repertorio.length > 0;
  return [
    { chave: 'escala', nome: tr('Escala'), detalhe: { pendente: 'responder', confirmado: 'confirmada', recusado: tr('não vou') }[p.confirmacao], feito: p.confirmacao === 'confirmado',
      rota: { pathname: '/culto/[id]', params } },
    { chave: 'musicas', nome: tr('Músicas'), detalhe: temMusica ? quantas(culto.repertorio.length) : 'a escolher', feito: temMusica, rota: temMusica ? { pathname: '/ensaio/[id]', params } : null },
    { chave: 'treino', nome: tr('Treino'), detalhe: percentual === null ? 'a fazer' : `${percentual}%`, feito: percentual === 100, rota: temMusica ? { pathname: '/passar/[id]', params } : null },
    ...fim(p),
  ];
}

/** Para a liderança: a resposta de todos e o treino da equipe. */
export function caminhoDaEquipe(p: Pedido): Etapa[] {
  const { culto, igrejaId, percentual } = p;
  const params = { id: culto.id, igrejaId };
  const temMusica = culto.repertorio.length > 0;
  // Quem está em duas funções conta uma vez.
  const pessoas = new Map<string, boolean>();
  for (const e of culto.escala) {
    if (e.confirmacao === 'recusado') continue;
    const id = e.membroId ?? e.id;
    pessoas.set(id, (pessoas.get(id) ?? true) && e.confirmacao === 'confirmado');
  }
  const sim = [...pessoas.values()].filter(Boolean).length;
  return [
    { chave: 'escala', nome: tr('Escala'), detalhe: pessoas.size ? tr('{0} de {1}', sim, pessoas.size) : tr('a montar'), feito: pessoas.size > 0 && sim === pessoas.size, rota: null },
    { chave: 'musicas', nome: tr('Músicas'), detalhe: temMusica ? quantas(culto.repertorio.length) : 'a escolher', feito: temMusica, rota: temMusica ? { pathname: '/ensaio/[id]', params } : null },
    { chave: 'treino', nome: tr('Treino'), detalhe: percentual === null ? 'a fazer' : `${percentual}%`, feito: percentual === 100, rota: temMusica && culto.escala.length ? { pathname: '/aulas-do-culto/[id]', params } : null },
    ...fim(p),
  ];
}

/** A primeira parada que ainda falta: é para lá que o olho deve ir. */
export const etapaDeAgora = (etapas: Etapa[]) => etapas.findIndex((e) => !e.feito);

/** Os próximos encontros em que a música entra, do mais perto ao mais longe. */
export const encontrosDaMusica = (cultos: Culto[], musicaId: string, agora: Date): Culto[] =>
  cultos.filter((c) => new Date(c.data) > agora && c.repertorio.some((r) => r.musicaId === musicaId)).sort((a, b) => a.data.localeCompare(b.data));
