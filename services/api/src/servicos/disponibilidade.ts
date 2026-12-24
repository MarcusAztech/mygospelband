import { nosTresIdiomas, vocabulario } from '../idioma/email.js';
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
    ...nosTresIdiomas(p.usuario_id, (idioma) => {
      const { t, locale, rodape } = vocabulario(idioma);
      const noIdioma = (opcoes: Intl.DateTimeFormatOptions, d: Date) => new Intl.DateTimeFormat(locale, opcoes).format(d);
      const meio = new Date(`${o.mes.slice(0, 7)}-15T12:00:00Z`);
      const ate = idioma === 'pt' ? prazo : noIdioma({ timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit' }, o.prazo);
      const qual = idioma === 'pt' ? mes : noIdioma({ month: 'long', timeZone: 'UTC' }, meio);
      const completo = idioma === 'pt' ? nomeDoMes(o.mes, true) : noIdioma({ month: 'long', year: 'numeric', timeZone: 'UTC' }, meio);
      const primeiro = p.nome.split(' ')[0];
      return {
        assunto: t(`Até ${ate}: marque os dias em que você não pode em ${qual}`, `Hasta el ${ate}: marca los días en que no puedes en ${qual}`, `By ${ate}: mark the days you can't make in ${qual}`),
        texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`${o.quemPede} vai montar a escala de ${completo} da ${o.igreja} e pediu que todos marquem, até ${ate}, os dias em que não podem tocar.`,
          `${o.quemPede} va a armar la programación de ${completo} de ${o.igreja} y pidió que todos marquen, hasta el ${ate}, los días en que no pueden tocar.`,
          `${o.quemPede} is building the ${completo} schedule for ${o.igreja} and asked everyone to mark, by ${ate}, the days they can't play.`)}\n\n`
          + `${t('Leva um minuto', 'Toma un minuto', 'It takes a minute')}: ${base}/indisponibilidade?mes=${o.mes}&igrejaId=${o.igrejaId}\n\n`
          + t('Se pode em todos os dias, é só tocar em "Posso em todos" no app.', 'Si puedes todos los días, toca "Puedo en todos" en la app.', 'If you can make every day, just tap "I can make all" in the app.')
          + rodape(o.igreja, linkParar(o.urlPublica, o.segredo, p.usuario_id)),
      };
    }),
  }));
}
