import { DIAS_PARA_REVER, VALOR_PREPARO, type EstadoPreparo, type PapelMembro, type Preparo, type ProntidaoCulto } from '@mgb/contratos';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, musicas, preparos, usuarios } from '../db/esquema/index.js';
import { PAPEIS_GESTAO } from './acesso.js';
import { itensPorCulto } from './repertorios.js';

type Ctx = { igrejaId: string; usuarioId: string };

/** Média sem arredondar; nulo quando não há o que medir. */
const media = (valores: number[]) => (valores.length ? valores.reduce((a, b) => a + b, 0) / valores.length : null);
const inteiro = (n: number | null) => (n === null ? null : Math.round(n));

/** Uma marcação "pronta" antiga volta a valer como treinando, com o aviso de rever. */
function estadoAtual(linha: { estado: 'treinando' | 'pronta'; alteradoEm: Date } | undefined): Omit<Preparo, 'musicaId'> {
  if (!linha) return { estado: 'nao_comecei', rever: false };
  const antiga = Date.now() - linha.alteradoEm.getTime() > DIAS_PARA_REVER * 86_400_000;
  return linha.estado === 'pronta' && antiga ? { estado: 'treinando', rever: true } : { estado: linha.estado, rever: false };
}

/**
 * Prontidão de um culto, usada pela rota REST e pelo MCP. Nulo se o culto não é da igreja.
 * Só a liderança vê a equipe; os demais veem o próprio preparo. Precisa rodar dentro de comContexto.
 */
export async function prontidaoDoCulto(tx: Transacao, ctx: Ctx & { papel: PapelMembro }, cultoId: string): Promise<ProntidaoCulto | null> {
  const [culto] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, cultoId));
  if (!culto) return null;
  const lideranca = PAPEIS_GESTAO.includes(ctx.papel);

  // A mesma música pode entrar duas vezes no culto, mas é um treino só.
  const itens = (await itensPorCulto(tx, [cultoId])).get(cultoId) ?? [];
  const lista = itens.filter((i, n) => itens.findIndex((x) => x.musicaId === i.musicaId) === n);

  // Convidado de fora não tem membro nem conta para marcar o preparo: o inner join o deixa de fora.
  const escalados = await tx.select({ membroId: membros.id, usuarioId: membros.usuarioId, nome: usuarios.nome, avatar: usuarios.avatar, funcao: escalas.funcao })
    .from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(
      eq(escalas.cultoId, cultoId),
      eq(escalas.rascunho, false),
      ne(escalas.confirmacao, 'recusado'),
      lideranca ? undefined : eq(membros.usuarioId, ctx.usuarioId),
    ))
    .orderBy(asc(escalas.criadoEm));
  const porMembro = Map.groupBy(escalados, (e) => e.membroId);

  const marcacoes = porMembro.size && lista.length
    ? await tx.select().from(preparos).where(and(
      inArray(preparos.membroId, [...porMembro.keys()]), inArray(preparos.musicaId, lista.map((i) => i.musicaId))))
    : [];

  const pessoas = [...porMembro.values()].map((linhas) => {
    const { membroId, usuarioId, nome, avatar } = linhas[0]!;
    const doMembro = lista.map((i) => ({
      musicaId: i.musicaId, titulo: i.titulo, tom: i.tom,
      ...estadoAtual(marcacoes.find((m) => m.membroId === membroId && m.musicaId === i.musicaId)),
    }));
    return {
      membroId, usuarioId, nome, avatar, funcoes: linhas.map((l) => l.funcao), musicas: doMembro,
      exato: media(doMembro.map((m) => VALOR_PREPARO[m.estado])),
    };
  }).sort((a, b) => (a.exato ?? 0) - (b.exato ?? 0) || a.nome.localeCompare(b.nome, 'pt-BR'));

  return {
    cultoId,
    percentual: lideranca ? inteiro(media(pessoas.flatMap((p) => p.exato ?? []))) : null,
    pessoas: pessoas.map(({ exato, ...p }) => ({ ...p, percentual: inteiro(exato) })),
    musicas: lista.map((i, n) => ({
      musicaId: i.musicaId, titulo: i.titulo, tom: i.tom,
      percentual: lideranca ? inteiro(media(pessoas.map((p) => VALOR_PREPARO[p.musicas[n]!.estado]))) : null,
    })),
  };
}

/** Marca como a própria pessoa está numa música. Nulo se a igreja não enxerga a música. */
export async function marcarPreparo(tx: Transacao, ctx: Ctx, musicaId: string, estado: EstadoPreparo): Promise<Preparo | null> {
  const [musica] = await tx.select({ id: musicas.id }).from(musicas).where(eq(musicas.id, musicaId));
  if (!musica) return null;
  const [membro] = await tx.select({ id: membros.id }).from(membros)
    .where(and(eq(membros.igrejaId, ctx.igrejaId), eq(membros.usuarioId, ctx.usuarioId)));
  if (estado === 'nao_comecei') {
    await tx.delete(preparos).where(and(eq(preparos.membroId, membro!.id), eq(preparos.musicaId, musicaId)));
  } else {
    // Marcar de novo o mesmo estado renova a data (gatilho de alterado_em).
    await tx.insert(preparos).values({ igrejaId: ctx.igrejaId, membroId: membro!.id, musicaId, estado })
      .onConflictDoUpdate({ target: [preparos.membroId, preparos.musicaId], set: { estado } });
  }
  return { musicaId, estado, rever: false };
}
