import { buscarPlano, PLANOS, reais, type PlanoDaIgreja } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { Mensagem } from '../auth/email.js';
import { comContexto, type Banco, type Contexto, type Transacao } from '../db/cliente.js';
import { assinaturas, igrejas, membros, ministerios, usuarios } from '../db/esquema/index.js';
import { FUSO_AVISOS, type OpcoesAvisos } from './avisos.js';
import type { Cobranca } from './cobranca-stripe.js';

type Ctx = Required<Contexto>;

/** Plano, uso e assinatura da igreja. Roda dentro de comContexto da igreja. */
export async function planoDaIgreja(tx: Transacao, igrejaId: string, cobranca: Cobranca | null): Promise<PlanoDaIgreja> {
  const [a] = await tx.select().from(assinaturas).where(eq(assinaturas.igrejaId, igrejaId));
  const plano = buscarPlano(a?.plano ?? '');
  return {
    ligada: cobranca !== null,
    teste: cobranca?.teste ?? false,
    planos: [...PLANOS],
    uso: {
      pessoas: await tx.$count(membros, eq(membros.igrejaId, igrejaId)),
      ministerios: await tx.$count(ministerios, eq(ministerios.igrejaId, igrejaId)),
    },
    assinatura: a?.situacao && plano ? {
      plano: plano.id, centavos: a.centavos ?? plano.centavos, situacao: a.situacao,
      proximaCobranca: a.proximaCobranca?.toISOString() ?? null, cancelaNoFim: a.cancelaNoFim,
    } : null,
  };
}

/**
 * Pergunta ao Stripe como está a assinatura e guarda. Os avisos chegam fora de ordem e repetidos, então nenhum
 * é usado como dado: cada um só faz perguntar de novo, um por vez para cada cliente.
 */
export async function atualizarAssinatura(banco: Banco, cobranca: Cobranca, clienteId: string): Promise<void> {
  await banco.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`assinatura:${clienteId}`}))`);
    const a = await cobranca.assinaturaDe(clienteId);
    if (!a) return;
    await tx.execute(sql`select mgb_assinatura_gravar(${clienteId}, ${a.id}, ${a.plano}, ${a.centavos}, ${a.situacao},
      ${a.proximaCobranca?.toISOString() ?? null}::timestamptz, ${a.cancelaNoFim})`);
  });
}

const clienteDa = async (banco: Banco, ctx: Contexto & { igrejaId: string }) => comContexto(banco, ctx, async (tx) =>
  (await tx.select({ cliente: assinaturas.stripeCliente, assinatura: assinaturas.stripeAssinatura, situacao: assinaturas.situacao })
    .from(assinaturas).where(eq(assinaturas.igrejaId, ctx.igrejaId)))[0] ?? null);

/** Cliente da igreja no Stripe, com a situação conferida agora. Nulo quando a igreja nunca abriu um pagamento. */
export async function conferirAssinatura(banco: Banco, cobranca: Cobranca, ctx: Ctx) {
  const antes = await clienteDa(banco, ctx);
  if (!antes) return null;
  await atualizarAssinatura(banco, cobranca, antes.cliente);
  return clienteDa(banco, ctx);
}

/** O cliente da igreja no Stripe, criado na primeira vez. Quem está contratando vira o responsável. */
export async function garantirCliente(banco: Banco, cobranca: Cobranca, ctx: Ctx, existente?: string): Promise<string> {
  let cliente = existente;
  if (!cliente) {
    const [dados] = await comContexto(banco, ctx, (tx) => tx.select({ nome: igrejas.nome, email: usuarios.email })
      .from(igrejas).innerJoin(usuarios, eq(usuarios.id, ctx.usuarioId)).where(eq(igrejas.id, ctx.igrejaId)));
    cliente = await cobranca.criarCliente({ igrejaId: ctx.igrejaId, ...dados! });
  }
  const { rows } = await comContexto(banco, ctx, (tx) => tx.execute<{ cliente: string }>(sql`select mgb_assinatura_cliente(${cliente}) as cliente`));
  return rows[0]!.cliente;
}

/**
 * Cancela na hora a assinatura da igreja no Stripe; chame antes de apagar a igreja. Lança erro se não conseguir,
 * inclusive quando a cobrança foi desligada com a assinatura ainda valendo: nesse caso, não apague.
 */
export async function encerrarAssinaturaDaIgreja(banco: Banco, cobranca: Cobranca | null, igrejaId: string): Promise<void> {
  const a = await clienteDa(banco, { igrejaId });
  if (!a) return;
  if (!cobranca) {
    if (!a.situacao || a.situacao === 'encerrada') return;
    throw new Error('A igreja tem assinatura e a cobrança está desligada neste servidor.');
  }
  await cobranca.encerrar(a.cliente);
  await atualizarAssinatura(banco, cobranca, a.cliente);
}

interface Renovacao { igreja_id: string; igreja: string; email: string; nome: string; plano: string; centavos: number; proxima_cobranca: Date | string }

export function mensagemDaRenovacao(r: Renovacao, urlPublica: string, teste: boolean): Mensagem {
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_AVISOS, day: 'numeric', month: 'long' }).format(new Date(r.proxima_cobranca));
  const plano = buscarPlano(r.plano)?.nome ?? r.plano;
  return {
    para: r.email,
    assunto: `${teste ? '[Teste] ' : ''}A assinatura da ${r.igreja} renova em ${dia}`,
    texto: [
      `Oi, ${r.nome.split(' ')[0]}!`, '',
      `O plano ${plano} da ${r.igreja} renova em ${dia}, por ${reais(r.centavos)}.`,
      ...(teste ? ['Esta assinatura é de teste: nenhum valor vai ser cobrado.'] : []), '',
      'Para trocar de plano, mudar a forma de pagamento ou cancelar antes disso:',
      `${urlPublica.replace(/\/$/, '')}/plano?igrejaId=${r.igreja_id}`, '',
      `—\nMyGospelBand · ${r.igreja}`,
    ].join('\n'),
  };
}

/** Avisa por e-mail quem contratou, até 7 dias antes de cada renovação e uma vez por cobrança. */
export async function rodarAvisosDeRenovacao(banco: Banco, o: Pick<OpcoesAvisos, 'enviador' | 'urlPublica' | 'limite' | 'log'>, teste: boolean): Promise<number> {
  const { rows } = await banco.execute<Renovacao & Record<string, unknown>>(sql`select * from mgb_renovacoes_reservar(${o.limite ?? 50})`);
  let enviados = 0;
  for (const r of rows) {
    try {
      await o.enviador.enviar(mensagemDaRenovacao(r, o.urlPublica, teste));
      enviados++;
    } catch (e) { o.log?.(`aviso de renovação da igreja ${r.igreja_id} falhou`, e); }
  }
  return enviados;
}
