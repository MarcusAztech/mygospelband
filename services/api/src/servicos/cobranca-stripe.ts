import { createHash } from 'node:crypto';
import { buscarPlano, PLANOS, type IdPlano, type Plano, type SituacaoAssinatura } from '@mgb/contratos';
import Stripe from 'stripe';

/** O que o Stripe diz da assinatura de um cliente. */
export interface AssinaturaNoStripe {
  id: string;
  plano: IdPlano;
  centavos: number;
  situacao: SituacaoAssinatura;
  proximaCobranca: Date | null;
  cancelaNoFim: boolean;
}

/** Quem cobra. Os testes trocam para não usar a internet. */
export interface Cobranca {
  /** Modo de teste: nenhum valor é cobrado. */
  teste: boolean;
  criarCliente(dados: { igrejaId: string; nome: string; email: string }): Promise<string>;
  /** Página do Stripe para pagar a primeira mensalidade. */
  abrirPagamento(dados: { clienteId: string; plano: Plano; volta: string }): Promise<string>;
  /** Página do Stripe com faturas, troca de plano, forma de pagamento e cancelamento. */
  abrirPortal(dados: { clienteId: string; cancelar?: string; volta: string }): Promise<string>;
  assinaturaDe(clienteId: string): Promise<AssinaturaNoStripe | null>;
  /** Cancela na hora tudo o que o cliente assina e fecha os pagamentos abertos. */
  encerrar(clienteId: string): Promise<void>;
  /** Confere a assinatura do aviso e devolve o cliente de que ele fala; nulo quando não interessa. */
  clienteDoAviso(corpo: Buffer, assinatura: string): string | null;
}

/** Não leva a mensagem do Stripe: só o tipo e o código, para o log. */
export class PagamentoForaDoAr extends Error {
  constructor(readonly codigo: string) {
    super(`O Stripe não respondeu (${codigo}).`);
  }
}
export class AvisoInvalido extends Error {}

const SITUACAO: Record<string, SituacaoAssinatura> = {
  active: 'ativa', trialing: 'ativa', past_due: 'atrasada', unpaid: 'atrasada', paused: 'atrasada', incomplete: 'processando',
  canceled: 'encerrada', incomplete_expired: 'encerrada',
};
const VALE: SituacaoAssinatura[] = ['ativa', 'atrasada', 'processando', 'encerrada'];

/** Escolhe a assinatura que vale (a ativa antes da encerrada, a mais nova antes da antiga) e traduz para o nosso formato. */
export function lerAssinatura(lista: Stripe.Subscription[]): AssinaturaNoStripe | null {
  const lidas = lista.flatMap((s) => {
    const item = s.items.data[0];
    const plano = buscarPlano(item?.price.metadata.plano ?? '');
    if (!item || !plano) return [];
    return [{
      criada: s.created, id: s.id, plano: plano.id, centavos: item.price.unit_amount ?? 0, situacao: SITUACAO[s.status] ?? 'encerrada' as const,
      proximaCobranca: new Date(item.current_period_end * 1000), cancelaNoFim: s.cancel_at_period_end || s.cancel_at !== null,
    }];
  });
  lidas.sort((a, b) => VALE.indexOf(a.situacao) - VALE.indexOf(b.situacao) || b.criada - a.criada);
  if (!lidas[0]) return null;
  const { criada: _c, ...escolhida } = lidas[0];
  return escolhida;
}

/** O valor entra na chave: se o preço do plano mudar no código, nasce um preço novo e quem já assina fica no antigo. */
const chaveDoPreco = (p: Plano) => `mgb_${p.id}_${p.centavos}`;

export class CobrancaStripe implements Cobranca {
  readonly teste = true;
  private readonly stripe: Stripe;
  private precos?: Promise<Map<IdPlano, Stripe.Price>>;
  private portal?: Promise<string>;

  constructor(private readonly o: { chave: string; segredoAviso: string; pix?: boolean; endereco?: { host: string; port: number; protocol: 'http' } }) {
    this.stripe = new Stripe(o.chave, { timeout: 15_000, maxNetworkRetries: 1, ...o.endereco });
  }

  private async pedir<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (erro) {
      if (erro instanceof Stripe.errors.StripeError) throw new PagamentoForaDoAr([erro.type, erro.code, erro.param].filter(Boolean).join(' '));
      throw erro;
    }
  }

  /** Acha os preços dos planos abertos e cria os que faltam, para ninguém precisar cadastrar nada no painel do Stripe. */
  private garantirPrecos() {
    this.precos ??= (async () => {
      const abertos = PLANOS.filter((p) => p.aberto);
      const achados = await this.stripe.prices.list({ lookup_keys: abertos.map(chaveDoPreco), active: true, limit: 100 });
      const mapa = new Map<IdPlano, Stripe.Price>();
      for (const p of abertos) {
        const chave = chaveDoPreco(p);
        mapa.set(p.id, achados.data.find((x) => x.lookup_key === chave) ?? await this.stripe.prices.create({
          currency: 'brl', unit_amount: p.centavos, recurring: { interval: 'month' }, lookup_key: chave, metadata: { plano: p.id },
          product_data: { name: `MyGospelBand ${p.nome}`, metadata: { plano: p.id } },
        }, { idempotencyKey: chave }));
      }
      return mapa;
    })().catch((e) => { this.precos = undefined; throw e; });
    return this.precos;
  }

  /** O portal precisa saber entre quais planos dá para trocar. Uma configuração por conjunto de preços. */
  private garantirPortal() {
    this.portal ??= (async () => {
      const precos = [...(await this.garantirPrecos()).values()];
      const versao = createHash('sha256').update(precos.map((p) => p.id).sort().join()).digest('hex').slice(0, 16);
      const prontas = await this.stripe.billingPortal.configurations.list({ active: true, limit: 100 });
      const pronta = prontas.data.find((c) => c.metadata?.mgb === versao);
      if (pronta) return pronta.id;
      const nova = await this.stripe.billingPortal.configurations.create({
        metadata: { mgb: versao },
        features: {
          invoice_history: { enabled: true },
          payment_method_update: { enabled: true },
          customer_update: { enabled: true, allowed_updates: ['email', 'name', 'address', 'tax_id'] },
          subscription_cancel: { enabled: true, mode: 'at_period_end' },
          // Sem acerto no meio do mês: subir de plano vale na hora e o preço novo entra na próxima cobrança; descer vale só na próxima.
          subscription_update: {
            enabled: true, default_allowed_updates: ['price'], proration_behavior: 'none',
            schedule_at_period_end: { conditions: [{ type: 'decreasing_item_amount' }] },
            products: precos.map((p) => ({ product: typeof p.product === 'string' ? p.product : p.product.id, prices: [p.id] })),
          },
        },
      }, { idempotencyKey: `portal-${versao}` });
      return nova.id;
    })().catch((e) => { this.portal = undefined; throw e; });
    return this.portal;
  }

  criarCliente({ igrejaId, nome, email }: { igrejaId: string; nome: string; email: string }) {
    return this.pedir(async () => (await this.stripe.customers.create(
      { name: nome, email, preferred_locales: ['pt-BR'], metadata: { igreja_id: igrejaId } },
    )).id);
  }

  abrirPagamento({ clienteId, plano, volta }: { clienteId: string; plano: Plano; volta: string }) {
    return this.pedir(async () => {
      const preco = (await this.garantirPrecos()).get(plano.id);
      if (!preco) throw new Error(`Plano sem preço no Stripe: ${plano.id}`);
      await this.fecharPagamentos(clienteId);
      const sessao = await this.stripe.checkout.sessions.create({
        mode: 'subscription', customer: clienteId, locale: 'pt-BR',
        line_items: [{ price: preco.id, quantity: 1 }],
        // CPF ou CNPJ, para a nota. As formas de pagamento são as ligadas no painel do Stripe.
        tax_id_collection: { enabled: true }, customer_update: { name: 'auto', address: 'auto' },
        ...(this.o.pix ? { payment_method_options: { pix: { mandate_options: { amount: plano.centavos, payment_schedule: 'monthly' as const } } } } : {}),
        success_url: `${volta}&volta=pago`, cancel_url: volta,
      });
      if (!sessao.url) throw new Error('O Stripe não devolveu a página de pagamento.');
      return sessao.url;
    });
  }

  abrirPortal({ clienteId, cancelar, volta }: { clienteId: string; cancelar?: string; volta: string }) {
    return this.pedir(async () => (await this.stripe.billingPortal.sessions.create({
      customer: clienteId, configuration: await this.garantirPortal(), locale: 'pt-BR', return_url: `${volta}&volta=portal`,
      ...(cancelar ? { flow_data: { type: 'subscription_cancel' as const, subscription_cancel: { subscription: cancelar } } } : {}),
    })).url);
  }

  assinaturaDe(clienteId: string) {
    return this.pedir(async () => lerAssinatura((await this.stripe.subscriptions.list({ customer: clienteId, status: 'all', limit: 100 })).data));
  }

  /** Um pagamento aberto por vez: dois cliques não viram duas assinaturas. */
  private async fecharPagamentos(clienteId: string) {
    const abertas = await this.stripe.checkout.sessions.list({ customer: clienteId, status: 'open', limit: 100 });
    for (const s of abertas.data) await this.stripe.checkout.sessions.expire(s.id);
  }

  encerrar(clienteId: string) {
    return this.pedir(async () => {
      await this.fecharPagamentos(clienteId);
      const todas = await this.stripe.subscriptions.list({ customer: clienteId, status: 'all', limit: 100 });
      for (const s of todas.data) if (SITUACAO[s.status] !== 'encerrada') await this.stripe.subscriptions.cancel(s.id);
    });
  }

  clienteDoAviso(corpo: Buffer, assinatura: string): string | null {
    let evento: Stripe.Event;
    try {
      evento = this.stripe.webhooks.constructEvent(corpo, assinatura, this.o.segredoAviso);
    } catch {
      throw new AvisoInvalido();
    }
    if (!/^(checkout\.session|customer\.subscription|invoice)\./.test(evento.type)) return null;
    const cliente = (evento.data.object as { customer?: string | { id: string } | null }).customer;
    return typeof cliente === 'string' ? cliente : cliente?.id ?? null;
  }
}
