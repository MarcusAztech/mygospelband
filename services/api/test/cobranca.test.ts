import { randomUUID } from 'node:crypto';
import { limitesDoPlano, passaDoPlano, PLANOS, reais, buscarPlano } from '@mgb/contratos';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { lerConfig } from '../src/config.js';
import { criarBanco, type Banco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { encerrarAssinaturaDaIgreja, mensagemDaRenovacao, rodarAvisosDeRenovacao } from '../src/servicos/cobranca.js';
import { AvisoInvalido, CobrancaStripe, lerAssinatura, PagamentoForaDoAr, type AssinaturaNoStripe, type Cobranca } from '../src/servicos/cobranca-stripe.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe('planos', () => {
  it('têm os preços decididos e só abrem os da primeira fase', () => {
    expect(PLANOS.map((p) => [p.id, reais(p.centavos)])).toEqual([
      ['grupo', 'R$ 80'], ['essencial', 'R$ 150'], ['plus', 'R$ 300'], ['premium', 'R$ 600'], ['enterprise', 'R$ 1.050']]);
    expect(PLANOS.filter((p) => p.aberto).map((p) => p.id)).toEqual(['grupo', 'essencial']);
    expect(reais(8050)).toBe('R$ 80,50');
  });
  it('dizem os limites e o que passa deles', () => {
    const essencial = buscarPlano('essencial')!;
    expect(limitesDoPlano(essencial)).toBe('Até 20 pessoas · 1 ministério');
    expect(passaDoPlano(essencial, { pessoas: 20, ministerios: 1 })).toBeNull();
    expect(passaDoPlano(essencial, { pessoas: 23, ministerios: 2 })).toBe('A igreja tem 23 pessoas (o plano vai até 20) e 2 ministérios (o plano vai até 1).');
    expect(passaDoPlano(buscarPlano('enterprise')!, { pessoas: 9999, ministerios: 99 })).toBeNull();
  });
});

describe('configuração da cobrança', () => {
  const env = { NODE_ENV: 'test', DATABASE_URL_APP: 'postgres://x', SEGREDO_LOGIN: SEGREDO_TESTE } as NodeJS.ProcessEnv;
  it('fica desligada sem chave', () => { expect(lerConfig(env).cobranca).toBeNull(); });
  it('recusa chave de cobrança real, sem mostrar a chave', () => {
    for (const chave of ['sk_live_abc', 'rk_live_abc', 'qualquer']) {
      expect(() => lerConfig({ ...env, STRIPE_SECRET_KEY: chave, STRIPE_WEBHOOK_SECRET: 'whsec_x' })).toThrow(/chave de teste/);
    }
  });
  it('exige o segredo do aviso junto', () => {
    expect(() => lerConfig({ ...env, STRIPE_SECRET_KEY: 'sk_test_abc' })).toThrow(/STRIPE_WEBHOOK_SECRET/);
    expect(lerConfig({ ...env, STRIPE_SECRET_KEY: 'sk_test_abc', STRIPE_WEBHOOK_SECRET: 'whsec_x' }).cobranca).toEqual({ chave: 'sk_test_abc', segredoAviso: 'whsec_x', pix: false });
  });
});

describe('leitura do Stripe', () => {
  const sub = (o: Record<string, unknown>, plano = 'essencial') => ({
    id: 'sub_1', created: 1, status: 'active', cancel_at_period_end: false, cancel_at: null,
    items: { data: [{ current_period_end: 1_800_000_000, price: { unit_amount: 15000, metadata: { plano } } }] }, ...o,
  }) as unknown as Stripe.Subscription;

  it('a que vale ganha da encerrada, e a mais nova ganha da antiga', () => {
    expect(lerAssinatura([sub({ id: 'velha', status: 'canceled', created: 9 }), sub({ id: 'boa' })])?.id).toBe('boa');
    expect(lerAssinatura([sub({ id: 'a', status: 'canceled', created: 1 }), sub({ id: 'b', status: 'canceled', created: 2 })])?.id).toBe('b');
    expect(lerAssinatura([])).toBeNull();
    expect(lerAssinatura([sub({}, 'outro-produto')])).toBeNull();
  });
  it('traduz a situação e as duas formas de cancelar no fim', () => {
    expect(lerAssinatura([sub({ status: 'past_due' })])?.situacao).toBe('atrasada');
    expect(lerAssinatura([sub({ status: 'incomplete' })])?.situacao).toBe('processando');
    expect(lerAssinatura([sub({ cancel_at_period_end: true })])?.cancelaNoFim).toBe(true);
    expect(lerAssinatura([sub({ cancel_at: 1_800_000_000 })])?.cancelaNoFim).toBe(true);
  });

  const stripe = new CobrancaStripe({ chave: 'sk_test_x', segredoAviso: 'whsec_teste' });
  const assinado = (tipo: string, customer: unknown, segredo = 'whsec_teste') => {
    const payload = JSON.stringify({ id: 'evt_1', object: 'event', type: tipo, data: { object: { customer } } });
    return [Buffer.from(payload), Stripe.webhooks.generateTestHeaderString({ payload, secret: segredo })] as const;
  };
  it('só aceita aviso com a assinatura certa', () => {
    expect(stripe.clienteDoAviso(...assinado('customer.subscription.updated', 'cus_1'))).toBe('cus_1');
    expect(stripe.clienteDoAviso(...assinado('invoice.paid', { id: 'cus_2' }))).toBe('cus_2');
    expect(stripe.clienteDoAviso(...assinado('product.created', 'cus_1'))).toBeNull();
    expect(() => stripe.clienteDoAviso(...assinado('invoice.paid', 'cus_1', 'whsec_outro'))).toThrow(AvisoInvalido);
    expect(() => stripe.clienteDoAviso(Buffer.from('{}'), '')).toThrow(AvisoInvalido);
  });
});

/** Um Stripe de mentira, com uma assinatura por cliente. */
class CobrancaMemoria implements Cobranca {
  teste = true;
  assinaturas = new Map<string, AssinaturaNoStripe>();
  clientes: { igrejaId: string; nome: string; email: string }[] = [];
  chamadas: string[] = [];
  fora = false;
  private bater() { if (this.fora) throw new PagamentoForaDoAr('segredo_interno'); }
  async criarCliente(d: { igrejaId: string; nome: string; email: string }) { this.bater(); this.clientes.push(d); return `cus_${d.igrejaId}`; }
  async abrirPagamento(d: { clienteId: string; plano: { id: string }; volta: string }) { this.bater(); this.chamadas.push(`pagar ${d.plano.id} ${d.volta}`); return 'https://checkout.stripe.com/x'; }
  async abrirPortal(d: { cancelar?: string }) { this.bater(); this.chamadas.push(`portal ${d.cancelar ?? '-'}`); return 'https://billing.stripe.com/x'; }
  async assinaturaDe(c: string) { this.bater(); return this.assinaturas.get(c) ?? null; }
  async encerrar(c: string) { this.bater(); const a = this.assinaturas.get(c); if (a) this.assinaturas.set(c, { ...a, situacao: 'encerrada' }); }
  clienteDoAviso(corpo: Buffer, assinatura: string) { if (assinatura !== 'certa') throw new AvisoInvalido(); return (JSON.parse(corpo.toString()) as { cliente: string | null }).cliente; }
}

describe.skipIf(!temBanco)('assinatura da igreja', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let desligado: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const cobranca = new CobrancaMemoria();
  const rodada = randomUUID().slice(0, 8);
  const pedir = (token: string, method: 'GET' | 'POST', url: string, payload?: object, em = app) =>
    em.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const avisar = (cliente: string | null, assinatura = 'certa') =>
    app.inject({ method: 'POST', url: '/v1/cobranca/aviso', headers: { 'content-type': 'application/json', 'stripe-signature': assinatura }, payload: JSON.stringify({ cliente }) });
  const dono = async (texto: string, params: unknown[] = []) => {
    const c = new pg.Client({ connectionString: URL_DONO });
    await c.connect();
    try { return (await c.query(texto, params)).rows; } finally { await c.end(); }
  };
  const daqui = (dias: number) => new Date(Date.now() + dias * 86_400_000);
  const ativa = (o: Partial<AssinaturaNoStripe> = {}): AssinaturaNoStripe =>
    ({ id: 'sub_1', plano: 'essencial', centavos: 15000, situacao: 'ativa', proximaCobranca: daqui(30), cancelaNoFim: false, ...o });
  let lider: string; let musico: string; let fora: string; let igreja: string; let cliente: string;
  let n = 0;

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, cobranca, urlPublica: 'https://app.teste' });
    desligado = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await desligado.close(); await b.pool.end(); };
    const conta = (nome: string) => logar(app, enviador, `co-${nome}-${rodada}@exemplo.com`);
    [lider, musico, fora] = [await conta('lider'), await conta('musico'), await conta('fora')];
  });
  // Uma igreja nova por teste: nenhum depende do outro, nem do limite de pedidos por minuto.
  beforeEach(async () => {
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Cobrança ${rodada} ${++n}` })).json().id;
    cliente = `cus_${igreja}`;
    cobranca.fora = false; cobranca.chamadas = []; cobranca.clientes = [];
  });
  afterAll(async () => { await fechar?.(); });
  const url = (resto = '') => `/igrejas/${igreja}/assinatura${resto}`;
  const contratar = async (a: AssinaturaNoStripe) => {
    expect((await pedir(lider, 'POST', url(), { plano: a.plano })).statusCode).toBe(200);
    cobranca.assinaturas.set(cliente, a);
    expect((await avisar(cliente)).statusCode).toBe(200);
  };

  it('só a liderança vê e contrata', async () => {
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    for (const [quem, status] of [[musico, 403], [fora, 404]] as const) {
      expect((await pedir(quem, 'GET', url())).statusCode).toBe(status);
      expect((await pedir(quem, 'POST', url(), { plano: 'grupo' })).statusCode).toBe(status);
      expect((await pedir(quem, 'POST', url('/portal'), {})).statusCode).toBe(status);
      expect((await pedir(quem, 'POST', url('/conferir'))).statusCode).toBe(status);
    }
    expect((await app.inject({ method: 'GET', url: `/v1${url()}` })).statusCode).toBe(401);
    const r = (await pedir(lider, 'GET', url())).json();
    expect(r).toMatchObject({ ligada: true, teste: true, uso: { pessoas: 2 }, assinatura: null });
    expect(r.planos).toHaveLength(5);
  });

  it('abre o pagamento, e a assinatura só vale depois do aviso', async () => {
    const r = await pedir(lider, 'POST', url(), { plano: 'essencial' });
    expect(r.json()).toEqual({ url: 'https://checkout.stripe.com/x' });
    expect(cobranca.chamadas).toEqual([`pagar essencial https://app.teste/plano?igrejaId=${igreja}`]);
    expect(cobranca.clientes).toEqual([{ igrejaId: igreja, nome: `Cobrança ${rodada} ${n}`, email: `co-lider-${rodada}@exemplo.com` }]);
    expect((await pedir(lider, 'GET', url())).json().assinatura).toBeNull();

    // Desistiu e tentou de novo: usa o mesmo cliente.
    await pedir(lider, 'POST', url(), { plano: 'grupo' });
    expect(cobranca.clientes).toHaveLength(1);

    cobranca.assinaturas.set(cliente, ativa());
    await avisar(cliente);
    expect((await pedir(lider, 'GET', url())).json().assinatura).toMatchObject({ plano: 'essencial', centavos: 15000, situacao: 'ativa', cancelaNoFim: false });
  });

  it('na volta do pagamento confere sem esperar o aviso', async () => {
    await pedir(lider, 'POST', url(), { plano: 'grupo' });
    cobranca.assinaturas.set(cliente, ativa({ plano: 'grupo', centavos: 8000 }));
    expect((await pedir(lider, 'POST', url('/conferir'))).json().assinatura).toMatchObject({ plano: 'grupo', situacao: 'ativa' });
  });

  it('não abre plano que ainda não existe nem segunda assinatura', async () => {
    expect((await pedir(lider, 'POST', url(), { plano: 'premium' })).json().erro).toBe('plano_fechado');
    expect((await pedir(lider, 'POST', url(), { plano: 'inventado' })).statusCode).toBe(400);
    await pedir(lider, 'POST', url(), { plano: 'essencial' });
    // O aviso ainda não chegou, mas o Stripe já diz que está paga.
    cobranca.assinaturas.set(cliente, ativa());
    expect((await pedir(lider, 'POST', url(), { plano: 'essencial' })).json()).toMatchObject({ erro: 'ja_assina' });
    cobranca.assinaturas.set(cliente, ativa({ situacao: 'processando' }));
    expect((await pedir(lider, 'POST', url(), { plano: 'essencial' })).json()).toMatchObject({ erro: 'pagamento_em_andamento' });
    cobranca.assinaturas.set(cliente, ativa({ situacao: 'encerrada' }));
    expect((await pedir(lider, 'POST', url(), { plano: 'essencial' })).statusCode).toBe(200);
  });

  it('portal: gerencia e cancela só quem assina', async () => {
    expect((await pedir(lider, 'POST', url('/portal'), {})).json().erro).toBe('sem_assinatura');
    await contratar(ativa());
    cobranca.chamadas = [];
    await pedir(lider, 'POST', url('/portal'), {});
    await pedir(lider, 'POST', url('/portal'), { acao: 'cancelar' });
    expect(cobranca.chamadas).toEqual(['portal -', 'portal sub_1']);
    cobranca.assinaturas.set(cliente, ativa({ situacao: 'encerrada' }));
    expect((await pedir(lider, 'POST', url('/portal'), { acao: 'cancelar' })).statusCode).toBe(404);
    expect((await pedir(lider, 'POST', url('/portal'), {})).statusCode).toBe(200);
  });

  it('aviso: recusa assinatura errada e ignora cliente desconhecido', async () => {
    expect((await avisar(cliente, 'errada')).statusCode).toBe(400);
    expect((await avisar(null)).statusCode).toBe(200);
    cobranca.assinaturas.set('cus_estranho', ativa());
    expect((await avisar('cus_estranho')).statusCode).toBe(200);
    cobranca.fora = true;
    expect((await avisar(cliente)).statusCode).toBe(503);
  });

  it('Stripe fora do ar vira 503, sem o motivo interno', async () => {
    cobranca.fora = true;
    const r = await pedir(lider, 'POST', url(), { plano: 'grupo' });
    expect(r.statusCode).toBe(503);
    expect(r.json().erro).toBe('pagamento_fora');
    expect(r.body).not.toContain('segredo_interno');
  });

  it('avisos repetidos contam uma vez no histórico', async () => {
    await contratar(ativa());
    await avisar(cliente); await avisar(cliente);
    cobranca.assinaturas.set(cliente, ativa({ cancelaNoFim: true }));
    await avisar(cliente);
    const frases = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens
      .filter((i: { via: string }) => i.via === 'sistema').map((i: { frase: string }) => i.frase);
    expect(frases).toEqual(['registrou o cancelamento do plano Igreja Essencial, que vale até o fim do período', 'registrou a assinatura do plano Igreja Essencial']);
  });

  it('outra igreja não lê, e o app não grava direto', async () => {
    await contratar(ativa());
    const outra = (await pedir(fora, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id as string;
    const visto = await banco.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.igreja_id', ${outra}, true)`);
      return (await tx.execute(sql`select id from assinaturas`)).rows;
    });
    expect(visto).toEqual([]);
    await expect(banco.execute(sql`update assinaturas set situacao = 'ativa'`)).rejects.toThrow();
    // Sem estar logado como liderança, ninguém amarra um cliente a uma igreja.
    await expect(banco.execute(sql`select mgb_assinatura_cliente('cus_x')`)).rejects.toThrow();
  });

  it('avisa antes de renovar, uma vez por cobrança', async () => {
    const eu = `co-lider-${rodada}@exemplo.com`;
    const rodar = async () => {
      const e = new EnviadorMemoria();
      await rodarAvisosDeRenovacao(banco, { enviador: e, urlPublica: 'https://app.teste', limite: 1000 }, true);
      return e.mensagens.filter((m) => m.texto.includes(igreja));
    };
    await contratar(ativa({ proximaCobranca: daqui(8) }));
    expect(await rodar()).toEqual([]);
    cobranca.assinaturas.set(cliente, ativa({ proximaCobranca: daqui(6), cancelaNoFim: true }));
    await avisar(cliente);
    expect(await rodar()).toEqual([]);
    cobranca.assinaturas.set(cliente, ativa({ proximaCobranca: daqui(6) }));
    await avisar(cliente);
    const [m, ...resto] = await rodar();
    expect(resto).toEqual([]);
    expect(m!.para).toBe(eu);
    expect(m!.assunto).toMatch(/^\[Teste\] /);
    expect(m!.texto).toContain('R$ 150');
    expect(m!.texto).toContain('nenhum valor vai ser cobrado');
    expect(await rodar()).toEqual([]);
    // A cobrança seguinte avisa de novo.
    await dono(`update assinaturas set renovacao_avisada = now() - interval '30 days' where igreja_id = $1`, [igreja]);
    expect(await rodar()).toHaveLength(1);
  });

  it('se quem contratou saiu da liderança, avisa a liderança', async () => {
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    await contratar(ativa({ proximaCobranca: daqui(3) }));
    await dono(`update membros m set papel = case when u.email like 'co-lider-%' then 'musico'::papel_membro else 'lider'::papel_membro end
      from usuarios u where u.id = m.usuario_id and m.igreja_id = $1`, [igreja]);
    const e = new EnviadorMemoria();
    await rodarAvisosDeRenovacao(banco, { enviador: e, urlPublica: 'https://app.teste', limite: 1000 }, true);
    expect(e.mensagens.filter((m) => m.texto.includes(igreja)).map((m) => m.para)).toEqual([`co-musico-${rodada}@exemplo.com`]);
  });

  it('sem modo de teste, a mensagem não fala em teste', () => {
    const m = mensagemDaRenovacao({ igreja_id: 'x', igreja: 'Cen', email: 'a@b.c', nome: 'Ana Lima', plano: 'grupo', centavos: 8000, proxima_cobranca: '2027-01-10T12:00:00Z' }, 'https://app.teste/', false);
    expect(m.assunto).toBe('A assinatura da Cen renova em 10 de janeiro');
    expect(m.texto).not.toMatch(/teste:/);
    expect(m.texto).toContain('https://app.teste/plano?igrejaId=x');
  });

  it('encerrar antes de apagar a igreja: cancela, ou lança erro', async () => {
    await encerrarAssinaturaDaIgreja(banco, null, igreja); // nunca assinou
    await contratar(ativa());
    await expect(encerrarAssinaturaDaIgreja(banco, null, igreja)).rejects.toThrow();
    cobranca.fora = true;
    await expect(encerrarAssinaturaDaIgreja(banco, cobranca, igreja)).rejects.toThrow();
    cobranca.fora = false;
    await encerrarAssinaturaDaIgreja(banco, cobranca, igreja);
    expect((await pedir(lider, 'GET', url())).json().assinatura.situacao).toBe('encerrada');
    await encerrarAssinaturaDaIgreja(banco, null, igreja); // já encerrada
  });

  it('excluir a conta de quem está sozinho cancela a assinatura antes; se o Stripe falha, nada é apagado', async () => {
    const email = `co-sozinho-${rodada}@exemplo.com`;
    const token = await logar(app, enviador, email);
    const id = (await pedir(token, 'POST', '/igrejas', { nome: `Sozinha ${rodada}` })).json().id as string;
    await dono(`insert into assinaturas (igreja_id, stripe_cliente, plano, centavos, situacao) values ($1, $2, 'essencial', 15000, 'ativa')`, [id, `cus_${id}`]);
    cobranca.assinaturas.set(`cus_${id}`, ativa());
    const excluir = () => app.inject({ method: 'DELETE', url: '/v1/eu', headers: { authorization: `Bearer ${token}` }, payload: { email } });
    cobranca.fora = true;
    expect((await excluir()).statusCode).toBe(503);
    cobranca.fora = false;
    expect(await dono('select 1 from igrejas where id = $1', [id])).toHaveLength(1);
    expect((await excluir()).statusCode).toBe(204);
    expect(cobranca.assinaturas.get(`cus_${id}`)?.situacao).toBe('encerrada');
    expect(await dono('select 1 from igrejas where id = $1', [id])).toHaveLength(0);
  });

  it('desligada: mostra os planos e não abre nada', async () => {
    expect((await pedir(lider, 'GET', url(), undefined, desligado)).json()).toMatchObject({ ligada: false, teste: false });
    for (const resto of ['', '/portal', '/conferir']) {
      expect((await pedir(lider, 'POST', url(resto), { plano: 'grupo' }, desligado)).json().erro).toBe('cobranca_desligada');
    }
    expect((await desligado.inject({ method: 'POST', url: '/v1/cobranca/aviso', headers: { 'content-type': 'application/json' }, payload: '{}' })).statusCode).toBe(404);
  });
});
