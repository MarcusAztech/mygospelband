import { mesDe, nomeDoMes, type PedidoDisponibilidade } from '@mgb/contratos';
import { and, asc, eq, gte } from 'drizzle-orm';
import type { Mensagem } from '../auth/email.js';
import type { Transacao } from '../db/cliente.js';
import { membros, pedidosDisponibilidade, respostasDisponibilidade } from '../db/esquema/index.js';
import { linkParar } from './avisos.js';
import { listarMembros } from './consultas.js';

/** Pedidos do mês atual em diante, com "já respondi" e, para a liderança, quem respondeu e quem falta. */
export async function listarPedidos(tx: Transacao, igrejaId: string, usuarioId: string, gestao: boolean): Promise<PedidoDisponibilidade[]> {
  const pedidos = await tx.select().from(pedidosDisponibilidade)
    .where(and(eq(pedidosDisponibilidade.igrejaId, igrejaId), gte(pedidosDisponibilidade.mes, mesDe(new Date()))))
    .orderBy(asc(pedidosDisponibilidade.mes));
  if (pedidos.length === 0) return [];
  const respostas = await tx.select({ pedidoId: respostasDisponibilidade.pedidoId, membroId: respostasDisponibilidade.membroId })
    .from(respostasDisponibilidade).where(eq(respostasDisponibilidade.igrejaId, igrejaId));
  const [eu] = await tx.select({ id: membros.id }).from(membros).where(and(eq(membros.igrejaId, igrejaId), eq(membros.usuarioId, usuarioId)));
  const pessoas = gestao ? await listarMembros(tx, igrejaId) : [];
  return pedidos.map((p) => {
    const quem = new Set(respostas.filter((r) => r.pedidoId === p.id).map((r) => r.membroId));
    const pessoa = (m: (typeof pessoas)[number]) => ({ membroId: m.id, nome: m.nome, avatar: m.avatar });
    return {
      id: p.id, mes: p.mes, prazo: p.prazo.toISOString(), criadoEm: p.criadoEm.toISOString(),
      respondi: !!eu && quem.has(eu.id),
      acompanhamento: gestao
        ? { responderam: pessoas.filter((m) => quem.has(m.id)).map(pessoa), faltam: pessoas.filter((m) => !quem.has(m.id)).map(pessoa) }
        : null,
    };
  });
}

/** "dom., 27/12" no fuso de Brasília. */
function diaCurto(d: Date): string {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit' }).format(d);
}

/** Um e-mail por pessoa: marque até o prazo os dias em que não pode no mês. */
export function mensagensDePedidoDisponibilidade(o: {
  igreja: string; igrejaId: string; quemPede: string; mes: string; prazo: Date;
  pessoas: { usuario_id: string; email: string; nome: string }[];
  urlPublica: string; segredo: string;
}): Mensagem[] {
  const base = o.urlPublica.replace(/\/$/, '');
  const mes = nomeDoMes(o.mes);
  const prazo = diaCurto(o.prazo);
  return o.pessoas.map((p) => ({
    para: p.email,
    assunto: `Até ${prazo}: marque os dias em que você não pode em ${mes}`,
    texto: `Oi, ${p.nome.split(' ')[0]}!\n\n${o.quemPede} vai montar a escala de ${nomeDoMes(o.mes, true)} da ${o.igreja} `
      + `e pediu que todos marquem, até ${prazo}, os dias em que não podem tocar.\n\n`
      + `Leva um minuto: ${base}/indisponibilidade?mes=${o.mes}&igrejaId=${o.igrejaId}\n\n`
      + `Se pode em todos os dias, é só tocar em "Posso em todos" no app.`
      + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${linkParar(o.urlPublica, o.segredo, p.usuario_id)}`,
  }));
}
