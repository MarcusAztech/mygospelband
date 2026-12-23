import { descreverIndisponibilidade, tempoNoMinisterio, descreverRegraFixa, lerRegraFixa, type FichaCompleta } from '@mgb/contratos';
import { and, asc, eq, gte, sql } from 'drizzle-orm';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, escalasFixas, membros, ministerioMembros, ministerios } from '../db/esquema/index.js';
import { listarMembros } from './consultas.js';
import { marcacoesDosMembros } from './indisponivel.js';
import { meuHistoricoEscala } from './meu-historico.js';

/**
 * Ficha de uma pessoa da igreja para a liderança: dados, histórico dos últimos `dias`,
 * próximas escalas e os dias em que avisou que não pode. Null se não for da igreja. Roda dentro de comContexto.
 */
export async function fichaDoMembro(tx: Transacao, igrejaId: string, membroId: string, dias: number, agora = new Date()): Promise<FichaCompleta | null> {
  const todos = await listarMembros(tx, igrejaId);
  const membro = todos.find((m) => m.id === membroId);
  if (!membro) return null;
  const pares = await tx.select({ id: membros.id, juntoCom: membros.juntoCom }).from(membros)
    .where(and(eq(membros.igrejaId, igrejaId), sql`(${membros.id} = ${membroId} OR ${membroId} = ANY(${membros.juntoCom}))`));
  const ligados = new Set(pares.flatMap((p) => (p.id === membroId ? p.juntoCom : [p.id])));
  const vaiJuntoCom = todos.filter((m) => ligados.has(m.id)).map((m) => ({ membroId: m.id, nome: m.nome }));
  const historico = await meuHistoricoEscala(tx, igrejaId, membro.usuarioId, dias, agora);
  const linhas = await tx.select({
    cultoId: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, funcao: escalas.funcao, confirmacao: escalas.confirmacao,
  }).from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(eq(escalas.membroId, membroId), eq(escalas.rascunho, false), gte(cultos.data, agora))).orderBy(asc(cultos.data), asc(escalas.criadoEm));
  const proximas: FichaCompleta['proximas'] = [];
  for (const l of linhas) {
    const ja = proximas.find((p) => p.cultoId === l.cultoId);
    if (ja) {
      ja.funcoes.push(l.funcao);
      if (l.confirmacao === 'pendente' || (ja.confirmacao === 'recusado' && l.confirmacao !== 'recusado')) ja.confirmacao = l.confirmacao;
      continue;
    }
    proximas.push({ cultoId: l.cultoId, data: l.data.toISOString(), tipo: l.tipo, titulo: l.titulo, funcoes: [l.funcao], confirmacao: l.confirmacao });
  }
  const naoPode = (await marcacoesDosMembros(tx, [membroId]))
    .filter((i) => i.recorrencia || i.fim.getTime() >= agora.getTime())
    .sort((a, b) => Number(!!b.recorrencia) - Number(!!a.recorrencia) || a.inicio.getTime() - b.inicio.getTime())
    .map(descreverIndisponibilidade);
  const FUNCAO: Record<string, string> = { teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro' };
  const lugaresFixos = (await tx.select({ instrumento: escalasFixas.instrumento, recorrencia: escalasFixas.recorrencia, ministerio: ministerios.nome })
    .from(escalasFixas).innerJoin(ministerios, eq(ministerios.id, escalasFixas.ministerioId))
    .innerJoin(ministerioMembros, and(eq(ministerioMembros.ministerioId, escalasFixas.ministerioId), eq(ministerioMembros.membroId, escalasFixas.membroId)))
    .where(eq(escalasFixas.membroId, membroId)).orderBy(asc(ministerios.nome), asc(escalasFixas.criadoEm)))
    .map((l) => {
      const regra = lerRegraFixa(l.recorrencia);
      const quando = regra ? descreverRegraFixa(regra) : 'Dia fixo';
      return `${FUNCAO[l.instrumento] ?? 'Instrumento'} · ${l.ministerio}: ${quando.charAt(0).toLowerCase()}${quando.slice(1)}`;
    });
  const ministeriosDela = (await tx.select({ nome: ministerios.nome, instrumentos: ministerioMembros.instrumentos, desde: ministerioMembros.criadoEm })
    .from(ministerioMembros).innerJoin(ministerios, eq(ministerios.id, ministerioMembros.ministerioId))
    .where(eq(ministerioMembros.membroId, membroId)).orderBy(asc(ministerios.nome)))
    .map((l) => {
      const toca = l.instrumentos.map((i) => FUNCAO[i] ?? 'Outro').join(', ');
      const tempo = tempoNoMinisterio(l.desde, agora);
      return `${l.nome}${toca ? ` (${toca})` : ''} · ${tempo === 'chegou neste mês' ? 'chegou neste mês' : `está ${tempo}`}`;
    });
  const { rows: [ob] } = await tx.execute<{ n: number }>(sql`SELECT count(*)::int AS n FROM ministerio_obrigados
    WHERE para_id = ${membro.usuarioId} AND criado_em > now() - interval '60 days'`);
  return { membroId, membro, historico, proximas: proximas.slice(0, 20), naoPode, vaiJuntoCom, lugaresFixos, ministerios: ministeriosDela, obrigadosRecebidos: ob?.n ?? 0 };
}
