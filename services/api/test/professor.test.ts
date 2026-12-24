import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { lerConfig } from '../src/config.js';
import { criarBanco } from '../src/db/cliente.js';
import { instrucoesDoProfessor } from '../src/conteudo/professor.js';
import { ProfessorClaude, ProfessorForaDoAr, type PedidoAoProfessor, type ProfessorIA } from '../src/servicos/professor-ia.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const mensagem = (extra: object = {}) => ({
  id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn', stop_sequence: null,
  content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: 'Conte até quatro.' }],
  usage: { input_tokens: 900, output_tokens: 120 }, ...extra,
});

/** O SDK de verdade, com a rede trocada. */
function claude(responder: () => Response) {
  const pedidos: { url: string; beta: string | null; corpo: any }[] = [];
  const ia = new ProfessorClaude('chave-de-teste', async (url, init) => {
    pedidos.push({ url: String(url), beta: new Headers(init?.headers).get('anthropic-beta'), corpo: JSON.parse(String(init?.body)) });
    return responder();
  });
  return { ia, pedidos };
}
const pedido: PedidoAoProfessor = { instrucoes: 'Você é o professor.', anteriores: [{ pergunta: 'Oi?', resposta: 'Olá.' }], pergunta: 'Como conto?' };

describe('ProfessorClaude', () => {
  it('manda as instruções e a conversa, e devolve só o texto com o consumo', async () => {
    const { ia, pedidos } = claude(() => Response.json(mensagem()));
    expect(await ia.perguntar(pedido)).toEqual({ texto: 'Conte até quatro.', tokensEntrada: 900, tokensSaida: 120 });
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]!.url).toContain('/v1/messages');
    expect(pedidos[0]!.beta).toContain('server-side-fallback-2026-07-01');
    expect(pedidos[0]!.corpo).toMatchObject({
      model: 'claude-opus-5-6', fallbacks: 'default', output_config: { effort: 'low' }, system: 'Você é o professor.',
      messages: [{ role: 'user', content: 'Oi?' }, { role: 'assistant', content: 'Olá.' }, { role: 'user', content: 'Como conto?' }],
    });
  });

  it('recusa vira texto nulo, mesmo com um pedaço de resposta', async () => {
    const { ia } = claude(() => Response.json(mensagem({ stop_reason: 'refusal' })));
    expect((await ia.perguntar(pedido)).texto).toBeNull();
  });

  it('erro da API vira "fora do ar", sem repetir o que veio dela', async () => {
    const { ia } = claude(() => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }, { status: 401 }));
    await expect(ia.perguntar(pedido)).rejects.toThrow(ProfessorForaDoAr);
    await expect(ia.perguntar(pedido)).rejects.not.toThrow(/x-api-key/);
  });
});

describe('instruções do professor', () => {
  it('sem aula, leva o catálogo e nenhuma nota', () => {
    const texto = instrucoesDoProfessor();
    expect(texto).toContain('Teclado para o louvor');
    expect(texto).not.toContain('Melhor nota');
  });

  it('com aula, leva a teoria, os exercícios e a nota', () => {
    const texto = instrucoesDoProfessor({ aulaId: 'bateria-1-1', nivel: 2, melhorNota: 62 });
    expect(texto).toMatch(/Melhor nota da pessoa nesta aula: 62/);
    expect(texto).toMatch(/Nível da pessoa neste instrumento: 2/);
    expect(texto).toMatch(/Exercícios:/);
  });
});

describe('instruções do professor em outro idioma', () => {
  it('pede a resposta no idioma do app e não manda usar o telefone do Brasil', () => {
    expect(instrucoesDoProfessor(undefined, false, 'en-US')).toContain('responda em inglês');
    expect(instrucoesDoProfessor(undefined, true, 'es-419')).toContain('responda em espanhol');
    expect(instrucoesDoProfessor(undefined, false, 'pt-BR')).toBe(instrucoesDoProfessor());
  });
});

describe('configuração', () => {
  const base = { DATABASE_URL_APP: 'postgres://x', SEGREDO_LOGIN: SEGREDO_TESTE };
  it('sem chave, fica desligado', () => expect(lerConfig(base).professor).toBeNull());
  it('com chave, tem limites padrão que dá para mudar', () => {
    expect(lerConfig({ ...base, ANTHROPIC_API_KEY: 'k' }).professor).toEqual({ chave: 'k', porDia: 10, porMes: 500 });
    expect(lerConfig({ ...base, ANTHROPIC_API_KEY: 'k', PROFESSOR_POR_DIA: '3', PROFESSOR_POR_MES: '40' }).professor).toEqual({ chave: 'k', porDia: 3, porMes: 40 });
  });
  it('limite que não é número inteiro impede de subir', () => {
    expect(() => lerConfig({ ...base, ANTHROPIC_API_KEY: 'k', PROFESSOR_POR_MES: 'muito' })).toThrow(/PROFESSOR_POR_MES/);
  });
});

class ProfessorDeTeste implements ProfessorIA {
  pedidos: PedidoAoProfessor[] = [];
  proxima: () => Promise<string | null> = async () => 'Resposta.';
  async perguntar(p: PedidoAoProfessor) {
    this.pedidos.push(p);
    return { texto: await this.proxima(), tokensEntrada: 10, tokensSaida: 5 };
  }
}

describe.skipIf(!temBanco)('perguntar ao professor', () => {
  const enviador = new EnviadorMemoria();
  const ia = new ProfessorDeTeste();
  let dono: pg.Client;
  const fechar: (() => Promise<unknown>)[] = [];

  async function subir(professor?: { ia: ProfessorIA; porDia: number; porMes: number }) {
    const { banco, pool } = criarBanco(URL_APP!);
    const app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000, professor });
    fechar.push(() => app.close(), () => pool.end());
    const pessoa = async (nascimento: string | null = '1990-05-20') => {
      const token = await logar(app, enviador, `prof-${randomUUID()}@exemplo.com`);
      const chamar = (method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) => app.inject({ method, url: `/v1${url}`, payload, headers: { authorization: `Bearer ${token}` } });
      if (nascimento && professor) expect((await chamar('PUT', '/professor/idade', { nascimento })).statusCode).toBe(200);
      return { chamar, perguntar: (extra: object = {}) => chamar('POST', '/professor/perguntas', { pergunta: 'Como conto o tempo?', ...extra }) };
    };
    return { app, pessoa };
  }

  beforeAll(async () => {
    await prepararCenario();
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
  });
  beforeEach(async () => {
    await dono.query('delete from professor_usos');
    ia.pedidos = [];
    ia.proxima = async () => 'Resposta.';
  });
  afterAll(async () => {
    for (const f of fechar) await f();
    await dono?.end();
  });

  it('sem chave no servidor: diz que está desligado e não aceita pergunta', async () => {
    const { pessoa } = await subir();
    const p = await pessoa();
    expect((await p.chamar('GET', '/professor')).json()).toEqual({ ligado: false, porDia: 0, restantesHoje: 0, acesso: 'falta_idade' });
    expect((await p.perguntar()).statusCode).toBe(404);
  });

  it('exige login', async () => {
    const { app } = await subir({ ia, porDia: 2, porMes: 100 });
    expect((await app.inject({ method: 'POST', url: '/v1/professor/perguntas', payload: { pergunta: 'Oi, tudo?' } })).statusCode).toBe(401);
  });

  it('responde com o contexto da aula, sem mandar quem é a pessoa, e guarda só o consumo', async () => {
    const { pessoa } = await subir({ ia, porDia: 2, porMes: 100 });
    const p = await pessoa();
    await p.chamar('POST', '/aulas/bateria-1-1/resultado', { nota: 55 });
    const r = await p.perguntar({ aulaId: 'bateria-1-1', anteriores: [{ pergunta: 'Antes?', resposta: 'Sim.' }] });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toEqual({ resposta: 'Resposta.', restantesHoje: 1 });
    expect(ia.pedidos[0]).toMatchObject({ pergunta: 'Como conto o tempo?', anteriores: [{ pergunta: 'Antes?', resposta: 'Sim.' }] });
    expect(ia.pedidos[0]!.instrucoes).toContain('Melhor nota da pessoa nesta aula: 55');
    expect(JSON.stringify(ia.pedidos[0])).not.toMatch(/@exemplo|prof-/);
    const { rows } = await dono.query('select * from professor_usos');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tokens_entrada: 10, tokens_saida: 5 });
    expect(JSON.stringify(rows[0])).not.toContain('tempo');
  });

  it('aula que não existe dá 404 e não gasta pergunta', async () => {
    const { pessoa } = await subir({ ia, porDia: 2, porMes: 100 });
    const p = await pessoa();
    expect((await p.perguntar({ aulaId: 'flauta-1-1' })).statusCode).toBe(404);
    expect((await p.chamar('GET', '/professor')).json().restantesHoje).toBe(2);
  });

  it('para no limite do dia, mesmo com perguntas ao mesmo tempo, sem mexer no de outra pessoa', async () => {
    const { pessoa } = await subir({ ia, porDia: 2, porMes: 100 });
    const p = await pessoa();
    const codigos = (await Promise.all([p.perguntar(), p.perguntar(), p.perguntar(), p.perguntar()])).map((r) => r.statusCode).sort();
    expect(codigos).toEqual([200, 200, 429, 429]);
    expect(ia.pedidos).toHaveLength(2);
    expect((await p.perguntar()).json()).toMatchObject({ erro: 'limite_do_dia' });
    expect((await (await pessoa()).perguntar()).statusCode).toBe(200);
  });

  it('para no limite do mês de todo o app', async () => {
    const { pessoa } = await subir({ ia, porDia: 5, porMes: 2 });
    const [a, b] = [await pessoa(), await pessoa()];
    await a.perguntar();
    await b.perguntar();
    expect((await a.perguntar()).json()).toMatchObject({ erro: 'limite_do_mes' });
    expect((await a.chamar('GET', '/professor')).json()).toEqual({ ligado: true, porDia: 5, restantesHoje: 0, acesso: 'liberado' });
  });

  it('professor fora do ar: 503 e a pergunta não conta', async () => {
    const { pessoa } = await subir({ ia, porDia: 2, porMes: 100 });
    const p = await pessoa();
    ia.proxima = async () => { throw new ProfessorForaDoAr(500); };
    expect((await p.perguntar()).statusCode).toBe(503);
    expect((await p.chamar('GET', '/professor')).json().restantesHoje).toBe(2);
  });

  it('recusa vira uma frase nossa e conta', async () => {
    const { pessoa } = await subir({ ia, porDia: 2, porMes: 100 });
    const p = await pessoa();
    ia.proxima = async () => null;
    const r = (await p.perguntar()).json();
    expect(r.resposta).toMatch(/não consigo ajudar/i);
    expect(r.restantesHoje).toBe(1);
  });

  describe('idade e responsável', () => {
    const haAnos = (n: number, dias = 0) => {
      const d = new Date(Date.now() - 3 * 3_600_000);
      d.setUTCFullYear(d.getUTCFullYear() - n);
      d.setUTCDate(d.getUTCDate() + dias);
      return d.toISOString().slice(0, 10);
    };
    const form = (o: Record<string, string>) => ({
      payload: new URLSearchParams(o).toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    const aceite = { nome: 'Ana <b>Souza</b>', contato: '(11) 90000-0000', confirmo: 'sim' };
    async function menor() {
      const { app, pessoa } = await subir({ ia, porDia: 5, porMes: 100 });
      const p = await pessoa(haAnos(12));
      const url = new URL((await p.chamar('GET', '/professor/link-responsavel')).json().url);
      return { app, p, caminho: url.pathname + url.search, acesso: async () => (await p.chamar('GET', '/professor')).json().acesso };
    }

    it('sem dizer quando nasceu, não pergunta e não gasta', async () => {
      const { pessoa } = await subir({ ia, porDia: 5, porMes: 100 });
      const p = await pessoa(null);
      expect((await p.chamar('GET', '/professor')).json().acesso).toBe('falta_idade');
      const r = await p.perguntar();
      expect(r.statusCode).toBe(403);
      expect(r.json().erro).toBe('falta_idade');
      expect(ia.pedidos).toHaveLength(0);
      expect((await dono.query('select 1 from professor_usos')).rowCount).toBe(0);
    });

    it('faz 16 hoje: liberado; faz amanhã: precisa do responsável', async () => {
      const { pessoa } = await subir({ ia, porDia: 5, porMes: 100 });
      expect((await (await pessoa(haAnos(16))).perguntar()).statusCode).toBe(200);
      const quase = await pessoa(haAnos(16, 1));
      expect((await quase.perguntar()).json().erro).toBe('falta_responsavel');
    });

    it('a data não muda depois de informada, e data impossível não entra', async () => {
      const { pessoa } = await subir({ ia, porDia: 5, porMes: 100 });
      const p = await pessoa(haAnos(12));
      expect((await p.chamar('PUT', '/professor/idade', { nascimento: '1980-01-01' })).statusCode).toBe(409);
      expect((await p.chamar('GET', '/professor')).json().acesso).toBe('falta_responsavel');
      const q = await pessoa(null);
      for (const nascimento of ['2010-02-30', haAnos(-1), '1850-01-01']) {
        expect((await q.chamar('PUT', '/professor/idade', { nascimento })).statusCode).toBe(400);
      }
    });

    it('o responsável abre sem conta, autoriza, e pode retirar pelo mesmo link', async () => {
      const { app, p, caminho, acesso } = await menor();
      const aberta = await app.inject({ url: caminho });
      expect(aberta.statusCode).toBe(200);
      expect(aberta.body).toContain('Anthropic');
      expect(aberta.body).toContain('30 dias');
      expect(aberta.body).not.toContain('@exemplo');
      expect(await acesso()).toBe('falta_responsavel');

      const feito = await app.inject({ method: 'POST', url: caminho, ...form({ ...aceite, acao: 'autorizar' }) });
      expect(feito.statusCode).toBe(200);
      expect(feito.body).not.toContain('<b>Souza');
      expect(await acesso()).toBe('liberado');
      expect((await p.perguntar()).statusCode).toBe(200);
      expect(ia.pedidos[0]!.instrucoes).toContain('menos de 16 anos');

      expect((await app.inject({ method: 'POST', url: caminho, ...form({ acao: 'retirar' }) })).statusCode).toBe(200);
      expect(await acesso()).toBe('falta_responsavel');
      expect((await p.perguntar()).statusCode).toBe(403);
      // Fica o registro de quem autorizou e quando retirou.
      const { rows } = await dono.query('select responsavel_nome, aceito_em, retirado_em from consentimentos order by criado_em desc limit 1');
      expect(rows[0]).toMatchObject({ responsavel_nome: aceite.nome, aceito_em: expect.any(Date), retirado_em: expect.any(Date) });
    });

    it('autorizar duas vezes guarda uma só', async () => {
      const { app, caminho } = await menor();
      const antes = Number((await dono.query('select count(*) from consentimentos')).rows[0].count);
      await Promise.all([1, 2].map(() => app.inject({ method: 'POST', url: caminho, ...form({ ...aceite, acao: 'autorizar' }) })));
      expect(Number((await dono.query('select count(*) from consentimentos')).rows[0].count)).toBe(antes + 1);
    });

    it('sem nome, contato ou confirmação, não vale', async () => {
      const { app, caminho, acesso } = await menor();
      for (const falta of [{ nome: ' ' }, { contato: '' }, { confirmo: '' }]) {
        expect((await app.inject({ method: 'POST', url: caminho, ...form({ ...aceite, ...falta, acao: 'autorizar' }) })).statusCode).toBe(400);
      }
      expect(await acesso()).toBe('falta_responsavel');
    });

    it('link trocado não abre nem autoriza', async () => {
      const { app, caminho, acesso } = await menor();
      const falso = caminho.replace(/t=.*/, `t=${'a'.repeat(32)}`);
      expect((await app.inject({ url: falso })).statusCode).toBe(404);
      expect((await app.inject({ method: 'POST', url: falso, ...form({ ...aceite, acao: 'autorizar' }) })).statusCode).toBe(404);
      expect(await acesso()).toBe('falta_responsavel');
    });

    it('quem tem 16 ou mais não recebe link', async () => {
      const { pessoa } = await subir({ ia, porDia: 5, porMes: 100 });
      expect((await (await pessoa()).chamar('GET', '/professor/link-responsavel')).statusCode).toBe(404);
    });
  });
});
