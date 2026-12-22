import { faltamNasVagas, indisponivelEm, vagasAbertasPara, type QuemPodePegar, type VagaAberta } from '@mgb/contratos';
import { and, eq } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, membros } from '../db/esquema/index.js';
import { indisponiveisEm, marcacoesDosMembros } from './indisponivel.js';
import { listarCultos } from './ministerio.js';
import { listarMinisterios } from './ministerios.js';

export const DIAS_VAGAS = 30;

/** Vagas abertas que a conta pode pegar nesta igreja. Roda dentro de comContexto. */
export async function vagasAbertas(tx: Transacao, igrejaId: string, usuarioId: string, agora = new Date(), apenasCulto?: string): Promise<VagaAberta[]> {
  const [eu] = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)));
  if (!eu) return [];
  const cultos = (await listarCultos(tx, agora, new Date(agora.getTime() + DIAS_VAGAS * 86_400_000)))
    // Com rascunho, a vaga pode já ter dono: só abre depois de publicar.
    .filter((c) => (!apenasCulto || c.id === apenasCulto) && !c.escalaEmRascunho);
  if (cultos.length === 0) return [];
  const marcacoes = await marcacoesDosMembros(tx, [eu.id]);
  const indisponivel = new Set(cultos.filter((c) => marcacoes.some((m) => indisponivelEm(m, new Date(c.data)))).map((c) => c.id));
  return vagasAbertasPara({ cultos, ministerios: await listarMinisterios(tx), usuarioId, agora, dias: DIAS_VAGAS, indisponivelEm: indisponivel });
}


/**
 * Para a liderança: o que falta no encontro e quem do ministério pode pegar cada vaga
 * (toca o instrumento, não está escalado, não marcou que não pode). null quando o encontro não existe ou já passou.
 */
export async function quemPodePegar(tx: Transacao, cultoId: string, agora = new Date()): Promise<QuemPodePegar | null> {
  const [c] = await tx.select({ data: cultos.data }).from(cultos).where(eq(cultos.id, cultoId));
  if (!c || c.data <= agora) return null;
  const [culto] = (await listarCultos(tx, new Date(c.data.getTime() - 1000), new Date(c.data.getTime() + 1000))).filter((x) => x.id === cultoId);
  if (!culto) return null;
  const base = { culto: { id: culto.id, data: culto.data, local: culto.local, tipo: culto.tipo, titulo: culto.titulo } };
  const min = culto.ministerioId ? (await listarMinisterios(tx, culto.ministerioId))[0] : undefined;
  if (!min?.vagas?.length) return { ...base, faltam: [], pessoas: [] };
  const faltam = faltamNasVagas(min.vagas, culto.escala);
  const fora = await indisponiveisEm(tx, new Date(culto.data), min.membros.map((m) => m.membroId));
  const pessoas = min.membros.flatMap((m) => {
    const [v] = vagasAbertasPara({
      cultos: [culto], ministerios: [min], usuarioId: m.usuarioId, agora, dias: 3650,
      indisponivelEm: fora.has(m.membroId) ? new Set([culto.id]) : undefined,
    });
    const funcoes = v?.faltam.filter((f) => f.possoPegar).map((f) => f.funcao) ?? [];
    return funcoes.length ? [{ usuarioId: m.usuarioId, nome: m.nome, funcoes }] : [];
  });
  return { ...base, faltam, pessoas };
}
