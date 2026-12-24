import { nosTresIdiomas, vocabulario } from '../idioma/email.js';
import type { Idioma } from './pagina.js';
import { buscarPlano, PLANO_INDIVIDUAL, PLANOS, reais, type Assinatura, type MeuPlano, type PlanoDaIgreja } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { Mensagem } from '../auth/email.js';
import { comContexto, type Banco, type Contexto, type Transacao } from '../db/cliente.js';
import { assinaturas, assinaturasPessoais, igrejas, membros, ministerios, usuarios } from '../db/esquema/index.js';
import { FUSO_AVISOS, type OpcoesAvisos } from './avisos.js';
import type { Cobranca } from './cobranca-stripe.js';

/** Com a igreja, a assinatura é dela; só com a pessoa, é o plano Individual. */
type Ctx = { usuarioId: string; igrejaId?: string };

type LinhaDoStripe = Pick<typeof assinaturas.$inferSelect, 'plano' | 'centavos' | 'situacao' | 'proximaCobranca' | 'cancelaNoFim'>;

/** Nulo quando o pagamento foi aberto e não terminou. */
function lerLinha(a: LinhaDoStripe | undefined): Assinatura | null {
  const plano = buscarPlano(a?.plano ?? '');
  return a?.situacao && plano ? {
    plano: plano.id, centavos: a.centavos ?? plano.centavos, situacao: a.situacao,
    proximaCobranca: a.proximaCobranca?.toISOString() ?? null, cancelaNoFim: a.cancelaNoFim,
  } : null;
}

/** Plano, uso e assinatura da igreja. Roda dentro de comContexto da igreja. */
export async function planoDaIgreja(tx: Transacao, igrejaId: string, cobranca: Cobranca | null): Promise<PlanoDaIgreja> {
  const [a] = await tx.select().from(assinaturas).where(eq(assinaturas.igrejaId, igrejaId));
  return {
    ligada: cobranca !== null,
    teste: cobranca?.teste ?? false,
    planos: [...PLANOS],
    uso: {
      pessoas: await tx.$count(membros, eq(membros.igrejaId, igrejaId)),
      ministerios: await tx.$count(ministerios, eq(ministerios.igrejaId, igrejaId)),
    },
    assinatura: lerLinha(a),
  };
}

/** O plano Individual da pessoa logada. */
export async function meuPlano(banco: Banco, usuarioId: string, cobranca: Cobranca | null): Promise<MeuPlano> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const [a] = await tx.select().from(assinaturasPessoais).where(eq(assinaturasPessoais.usuarioId, usuarioId));
    const { rows } = await tx.execute<{ nome: string | null }>(sql`select mgb_igreja_que_cobre() as nome`);
    return { ligada: cobranca !== null, teste: cobranca?.teste ?? false, plano: PLANO_INDIVIDUAL, igrejaQueCobre: rows[0]!.nome, assinatura: lerLinha(a) };
  });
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
    const dados = sql`${clienteId}, ${a.id}, ${a.plano}, ${a.centavos}, ${a.situacao}, ${a.proximaCobranca?.toISOString() ?? null}::timestamptz, ${a.cancelaNoFim}`;
    const { rows } = await tx.execute<{ achou: boolean }>(sql`select mgb_assinatura_gravar(${dados}) as achou`);
    if (!rows[0]!.achou) await tx.execute(sql`select mgb_assinatura_pessoal_gravar(${dados})`);
  });
}

const clienteDe = async (banco: Banco, ctx: Contexto) => comContexto(banco, ctx, async (tx) => {
  const [linha] = ctx.igrejaId
    ? await tx.select().from(assinaturas).where(eq(assinaturas.igrejaId, ctx.igrejaId))
    : await tx.select().from(assinaturasPessoais).where(eq(assinaturasPessoais.usuarioId, ctx.usuarioId!));
  return linha ? { cliente: linha.stripeCliente, assinatura: linha.stripeAssinatura, situacao: linha.situacao } : null;
});

/** O cliente no Stripe, com a situação conferida agora. Nulo quando nunca abriu um pagamento. */
export async function conferirAssinatura(banco: Banco, cobranca: Cobranca, ctx: Ctx) {
  const antes = await clienteDe(banco, ctx);
  if (!antes) return null;
  await atualizarAssinatura(banco, cobranca, antes.cliente);
  return clienteDe(banco, ctx);
}

/** O cliente no Stripe, criado na primeira vez. Na igreja, quem está contratando vira o responsável. */
export async function garantirCliente(banco: Banco, cobranca: Cobranca, ctx: Ctx, existente?: string): Promise<string> {
  let cliente = existente;
  if (!cliente) {
    const { igrejaId, usuarioId } = ctx;
    const dados = await comContexto(banco, ctx, async (tx) => {
      const [eu] = await tx.select({ nome: usuarios.nome, email: usuarios.email }).from(usuarios).where(eq(usuarios.id, usuarioId));
      const [igreja] = igrejaId ? await tx.select({ nome: igrejas.nome }).from(igrejas).where(eq(igrejas.id, igrejaId)) : [];
      return { ...eu!, ...igreja };
    });
    cliente = await cobranca.criarCliente({ quem: igrejaId ? { igrejaId } : { usuarioId }, ...dados });
  }
  const { rows } = await comContexto(banco, ctx, (tx) => tx.execute<{ cliente: string }>(ctx.igrejaId
    ? sql`select mgb_assinatura_cliente(${cliente}) as cliente` : sql`select mgb_assinatura_pessoal_cliente(${cliente}) as cliente`));
  return rows[0]!.cliente;
}

/**
 * Cancela na hora a assinatura da igreja no Stripe; chame antes de apagar a igreja. Lança erro se não conseguir,
 * inclusive quando a cobrança foi desligada com a assinatura ainda valendo: nesse caso, não apague.
 */
export const encerrarAssinaturaDaIgreja = (banco: Banco, cobranca: Cobranca | null, igrejaId: string) => encerrar(banco, cobranca, { igrejaId });

/** O mesmo para o plano Individual, antes de apagar a conta. */
export const encerrarAssinaturaPessoal = (banco: Banco, cobranca: Cobranca | null, usuarioId: string) => encerrar(banco, cobranca, { usuarioId });

async function encerrar(banco: Banco, cobranca: Cobranca | null, ctx: Contexto): Promise<void> {
  const a = await clienteDe(banco, ctx);
  if (!a) return;
  if (!cobranca) {
    if (!a.situacao || a.situacao === 'encerrada') return;
    throw new Error('Há uma assinatura valendo e a cobrança está desligada neste servidor.');
  }
  await cobranca.encerrar(a.cliente);
  await atualizarAssinatura(banco, cobranca, a.cliente);
}

/** Sem igreja, é o plano Individual da própria pessoa. */
interface Renovacao { igreja_id?: string; igreja?: string; email: string; nome: string; plano: string; centavos: number; proxima_cobranca: Date | string }

export function mensagemDaRenovacao(r: Renovacao & { usuario_id?: string }, urlPublica: string, teste: boolean): Mensagem {
  const plano = buscarPlano(r.plano)?.nome ?? r.plano;
  const link = `${urlPublica.replace(/\/$/, '')}${r.igreja ? `/plano?igrejaId=${r.igreja_id}` : '/meu-plano'}`;
  const escrever = (idioma: Idioma) => {
    const { t, locale } = vocabulario(idioma);
    const dia = new Intl.DateTimeFormat(locale, { timeZone: FUSO_AVISOS, day: 'numeric', month: 'long' }).format(new Date(r.proxima_cobranca));
    const primeiro = r.nome.split(' ')[0];
    const oQue = r.igreja ? t(`O plano ${plano} da ${r.igreja}`, `El plan ${plano} de ${r.igreja}`, `The ${plano} plan for ${r.igreja}`) : t(`O seu plano ${plano}`, `Tu plan ${plano}`, `Your ${plano} plan`);
    const assunto = r.igreja ? t(`A assinatura da ${r.igreja}`, `La suscripción de ${r.igreja}`, `The ${r.igreja} subscription`) : oQue;
    return {
      assunto: `${teste ? t('[Teste] ', '[Prueba] ', '[Test] ') : ''}${assunto} ${t('renova em', 'se renueva el', 'renews on')} ${dia}`,
      texto: [
        t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`), '',
        `${oQue} ${t(`renova em ${dia}, por ${reais(r.centavos)}.`, `se renueva el ${dia}, por ${reais(r.centavos)}.`, `renews on ${dia}, for ${reais(r.centavos)}.`)}`,
        ...(teste ? [t('Esta assinatura é de teste: nenhum valor vai ser cobrado.', 'Esta suscripción es de prueba: no se cobrará nada.', 'This is a test subscription: nothing will be charged.')] : []), '',
        r.igreja ? t('Para trocar de plano, mudar a forma de pagamento ou cancelar antes disso:', 'Para cambiar de plan, cambiar la forma de pago o cancelar antes de esa fecha:', 'To change plans, change the payment method or cancel before then:')
          : t('Para mudar a forma de pagamento ou cancelar antes disso:', 'Para cambiar la forma de pago o cancelar antes de esa fecha:', 'To change the payment method or cancel before then:'),
        link, '',
        `—\nMyGospelBand${r.igreja ? ` · ${r.igreja}` : ''}`,
      ].join('\n'),
    };
  };
  return r.usuario_id ? { para: r.email, ...nosTresIdiomas(r.usuario_id, escrever) } : { para: r.email, ...escrever('pt') };
}

/** Avisa por e-mail quem contratou, até 7 dias antes de cada renovação e uma vez por cobrança. */
export async function rodarAvisosDeRenovacao(banco: Banco, o: Pick<OpcoesAvisos, 'enviador' | 'urlPublica' | 'limite' | 'log'>, teste: boolean): Promise<number> {
  const limite = o.limite ?? 50;
  const { rows: deIgrejas } = await banco.execute<Renovacao & Record<string, unknown>>(sql`select * from mgb_renovacoes_reservar(${limite})`);
  const { rows: dePessoas } = await banco.execute<Renovacao & { usuario_id: string } & Record<string, unknown>>(sql`select * from mgb_renovacoes_pessoais_reservar(${limite})`);
  let enviados = 0;
  for (const r of [...deIgrejas, ...dePessoas]) {
    try {
      await o.enviador.enviar(mensagemDaRenovacao(r, o.urlPublica, teste));
      enviados++;
    } catch (e) { o.log?.(`aviso de renovação de ${r.igreja_id ?? r.usuario_id} falhou`, e); }
  }
  return enviados;
}
