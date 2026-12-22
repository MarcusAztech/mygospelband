import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';
import { novoDiaFixo } from '@mgb/contratos';

describe.skipIf(!temBanco)('escala, repertório e indisponibilidade', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const auth = (token: string) => ({ authorization: `Bearer ${token}` });
  type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  const pedir = (token: string, method: Metodo, url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: auth(token), ...(payload ? { payload } : {}) });

  let lider: string;
  let musico: string;
  let outroLider: string;
  let igreja: string;
  let outraIgreja: string;
  let membroMusico: string;
  let cultoId: string;
  let escalaId: string;
  const domingo = new Date(Date.now() + 5 * 86_400_000);

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => {
      await app.close();
      await pool.end();
    };
    lider = await logar(app, enviador, `lider-${rodada}@exemplo.com`);
    musico = await logar(app, enviador, `musico-${rodada}@exemplo.com`);
    outroLider = await logar(app, enviador, `outro-${rodada}@exemplo.com`);
    igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Escala ${rodada}` })).json().id;
    outraIgreja = (await pedir(outroLider, 'POST', '/igrejas', { nome: `Outra ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    await pedir(musico, 'POST', '/convites/aceitar', { codigo });
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens;
    membroMusico = membros.find((m: { papel: string }) => m.papel === 'musico').id;
  });
  afterAll(async () => {
    await fechar?.();
  });

  it('o líder cria o culto; o músico não pode', async () => {
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/cultos`, { data: domingo.toISOString() })).statusCode).toBe(403);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: domingo.toISOString(), local: 'Templo' });
    expect(r.statusCode).toBe(201);
    cultoId = r.json().id;
  });

  it('o músico marca indisponibilidade e o líder vê o aviso ao escalar', async () => {
    const inicio = new Date(domingo.getTime() - 3_600_000).toISOString();
    const fim = new Date(domingo.getTime() + 3_600_000).toISOString();
    const i = await pedir(musico, 'POST', `/igrejas/${igreja}/indisponibilidades`, { inicio, fim });
    expect(i.statusCode).toBe(201);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/indisponibilidades`)).json().itens).toHaveLength(1);

    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoId}/escala`,
      { membroId: membroMusico, funcao: 'Teclado', tom: 'G' });
    expect(r.statusCode).toBe(201);
    const item = r.json().escala[0];
    expect(item).toMatchObject({ funcao: 'Teclado', tom: 'G', confirmacao: 'pendente', indisponivel: true });
    escalaId = item.id;

    // Antes de escalar, o líder vê quem não pode; o músico não vê a lista.
    const ind = await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/indisponiveis`);
    expect(ind.json()).toEqual({ membroIds: [membroMusico] });
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/indisponiveis`)).statusCode).toBe(403);
    expect((await pedir(outroLider, 'GET', `/igrejas/${outraIgreja}/cultos/${cultoId}/indisponiveis`)).statusCode).toBe(404);

    await pedir(musico, 'DELETE', `/igrejas/${igreja}/indisponibilidades/${i.json().id}`);
    const cultos = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(cultos.find((c: { id: string }) => c.id === cultoId).escala[0].indisponivel).toBe(false);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/indisponiveis`)).json().membroIds).toEqual([]);
  });

  it('indisponibilidade com fim antes do início é recusada', async () => {
    const r = await pedir(musico, 'POST', `/igrejas/${igreja}/indisponibilidades`,
      { inicio: domingo.toISOString(), fim: new Date(domingo.getTime() - 1000).toISOString() });
    expect(r.statusCode).toBe(400);
  });

  it('dia fixo: "todo dia da semana do culto" vale para o culto, e regra estranha é recusada', async () => {
    const semana = new Date(domingo.getTime() - 3 * 3_600_000).getUTCDay();
    const corpo = novoDiaFixo({ semana, ordem: null }, 'dia');
    const i = await pedir(musico, 'POST', `/igrejas/${igreja}/indisponibilidades`, corpo);
    expect(i.statusCode).toBe(201);
    expect(i.json().recorrencia).toBe(corpo.recorrencia);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/indisponiveis`)).json().membroIds).toEqual([membroMusico]);
    const outro = novoDiaFixo({ semana: (semana + 1) % 7, ordem: null }, 'dia');
    const j = await pedir(musico, 'POST', `/igrejas/${igreja}/indisponibilidades`, outro);
    await pedir(musico, 'DELETE', `/igrejas/${igreja}/indisponibilidades/${i.json().id}`);
    expect((await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/indisponiveis`)).json().membroIds).toEqual([]);
    await pedir(musico, 'DELETE', `/igrejas/${igreja}/indisponibilidades/${j.json().id}`);

    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/indisponibilidades`,
      { ...corpo, recorrencia: 'FREQ=DAILY' })).statusCode).toBe(400);
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/indisponibilidades`,
      { ...corpo, fim: new Date(new Date(corpo.inicio).getTime() + 3 * 86_400_000).toISOString() })).statusCode).toBe(400);
  });

  it('escalar de novo a mesma pessoa na mesma função não duplica', async () => {
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoId}/escala`,
      { membroId: membroMusico, funcao: 'Teclado', tom: 'G' });
    expect(r.statusCode).toBe(201);
    expect(r.json().escala.filter((e: { funcao: string }) => e.funcao === 'Teclado')).toHaveLength(1);
  });

  it('só o próprio músico confirma a escala', async () => {
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/escalas/${escalaId}/confirmacao`,
      { confirmacao: 'confirmado' })).statusCode).toBe(404);
    const r = await pedir(musico, 'POST', `/igrejas/${igreja}/escalas/${escalaId}/confirmacao`, { confirmacao: 'confirmado' });
    expect(r.statusCode).toBe(200);
    const cultos = (await pedir(musico, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(cultos[0].escala[0].confirmacao).toBe('confirmado');
  });

  it('qualquer membro cadastra música da igreja, com origem obrigatória', async () => {
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/musicas`, { titulo: 'Sem origem' })).statusCode).toBe(400);
    const r = await pedir(musico, 'POST', `/igrejas/${igreja}/musicas`,
      { titulo: `Canção ${rodada}`, autores: ['Ministério Local'], tomOriginal: 'D', origemDeclarada: 'Composição própria do ministério' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ camada: 'igreja' });
  });

  it('o líder monta o repertório em ordem; música de outra igreja é recusada', async () => {
    const minha = (await pedir(lider, 'GET', `/igrejas/${igreja}/musicas`)).json().itens
      .find((m: { titulo: string }) => m.titulo === `Canção ${rodada}`);
    const deOutra = (await pedir(outroLider, 'POST', `/igrejas/${outraIgreja}/musicas`,
      { titulo: `Alheia ${rodada}`, origemDeclarada: 'teste' })).json();

    const recusado = await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${cultoId}/repertorio`,
      { itens: [{ musicaId: deOutra.id }] });
    expect(recusado.statusCode).toBe(422);

    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${cultoId}/repertorio`,
      { itens: [{ musicaId: minha.id, tom: 'E' }] });
    expect(r.statusCode).toBe(200);
    expect(r.json().repertorio).toEqual([{ musicaId: minha.id, titulo: `Canção ${rodada}`, tom: 'E', ordem: 1, versao: null, canta: null, recado: null }]);
    expect((await pedir(musico, 'PUT', `/igrejas/${igreja}/cultos/${cultoId}/repertorio`, { itens: [] })).statusCode).toBe(403);
  });

  it('o líder monta o roteiro com momentos entre as músicas; o músico só lê', async () => {
    const vazio = await pedir(musico, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/roteiro`);
    expect(vazio.json()).toEqual({ momentos: [] });
    const momentos = [
      { posicao: 0, titulo: 'Abertura', duracaoMin: 5, responsavel: 'Pr. João' },
      { posicao: 1, titulo: 'Palavra', duracaoMin: 40, notas: 'Romanos 8', telao: 'Texto do versículo' },
      { posicao: 9, titulo: 'Encerramento' },
    ];
    const r = await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${cultoId}/roteiro`, { momentos });
    expect(r.statusCode).toBe(200);
    expect(r.json().momentos.map((m: { titulo: string; posicao: number }) => [m.titulo, m.posicao]))
      .toEqual([['Abertura', 0], ['Palavra', 1], ['Encerramento', 9]]);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/roteiro`)).json().momentos[0])
      .toMatchObject({ titulo: 'Abertura', duracaoMin: 5, responsavel: 'Pr. João', notas: null, telao: null });
    expect(r.json().momentos[1].telao).toBe('Texto do versículo');
    expect((await pedir(musico, 'PUT', `/igrejas/${igreja}/cultos/${cultoId}/roteiro`, { momentos: [] })).statusCode).toBe(403);
    expect((await pedir(outroLider, 'GET', `/igrejas/${igreja}/cultos/${cultoId}/roteiro`)).statusCode).toBe(404);
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${cultoId}/roteiro`, { momentos: [{ posicao: 0, titulo: '' }] })).statusCode).toBe(400);
    const hist = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((i: { frase: string }) => i.frase);
    expect(hist.some((f: string) => f.startsWith('montou o roteiro do culto de '))).toBe(true);
  });

  it('a outra igreja não vê nem mexe nos cultos desta', async () => {
    expect((await pedir(outroLider, 'GET', `/igrejas/${igreja}/cultos`)).statusCode).toBe(404);
    expect((await pedir(outroLider, 'POST', `/igrejas/${outraIgreja}/cultos/${cultoId}/escala`,
      { membroId: membroMusico, funcao: 'Voz' })).statusCode).toBe(404);
    expect((await pedir(outroLider, 'GET', `/igrejas/${outraIgreja}/cultos`)).json().itens).toEqual([]);
  });

  it('o líder tira o músico da escala', async () => {
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas/${escalaId}`)).statusCode).toBe(204);
    const cultos = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(cultos[0].escala).toEqual([]);
  });

  it('o líder vê o histórico em frases, página por página; o músico não', async () => {
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${cultoId}/escala`,
      { convidado: { nome: 'Zé de Fora', contato: '11 99999-0000' }, funcao: 'Baixo' });
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/historico`);
    expect(r.statusCode).toBe(200);
    const frases = r.json().itens.map((i: { frase: string }) => i.frase);
    expect(frases[0]).toBe('escalou Zé de Fora (de fora) em Baixo');
    expect(frases).toContain('tirou alguém da escala');
    expect(frases.some((f: string) => /^escalou musico-.* em Teclado$/.test(f))).toBe(true);
    expect(frases.some((f: string) => f.startsWith('criou um culto para '))).toBe(true);
    expect(JSON.stringify(r.json())).not.toContain('99999');
    expect(r.json().itens[0].quem.nome).toMatch(/^lider-/);

    // Uma linha por página percorre tudo, sem repetir.
    const vistos: string[] = [];
    let antes: string | null = null;
    do {
      const q: string = antes ? `&antes=${encodeURIComponent(antes)}` : '';
      const p = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico?limite=1${q}`)).json();
      vistos.push(...p.itens.map((i: { id: string }) => i.id));
      antes = p.proximo;
    } while (antes && vistos.length < 200);
    expect(vistos).toEqual(r.json().itens.map((i: { id: string }) => i.id));

    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/historico`)).statusCode).toBe(403);
    expect((await pedir(outroLider, 'GET', `/igrejas/${igreja}/historico`)).statusCode).toBe(404);
  });

  it('a sugestão por rodízio preenche a formação sem repetir pessoa', async () => {
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens;
    const membroLider = membros.find((m: { papel: string }) => m.papel !== 'musico').id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: `Rodízio ${rodada}`, tipoBanda: 'Voz e violão' })).json();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min.id}/membros`, { membros: [
      { membroId: membroMusico, instrumentos: ['voz', 'violao'] }, { membroId: membroLider, instrumentos: ['voz'] },
    ] });
    const data = new Date(Date.now() + 9 * 86_400_000).toISOString();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, ministerioId: min.id })).json();
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto.id}/sugestao`);
    expect(r.statusCode).toBe(200);
    expect(r.json().sugestoes.map((s: { funcao: string; membroId: string }) => [s.funcao, s.membroId]))
      .toEqual([['Voz', membroLider], ['Violão', membroMusico]]);
    expect(r.json().semGente).toEqual([]);
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/cultos/${culto.id}/sugestao`)).statusCode).toBe(403);

    // Substituto de Voz: os dois cantam e ninguém está escalado ainda.
    const sub = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto.id}/substitutos?funcao=Voz`)).json();
    expect(sub.itens.map((i: { membroId: string }) => i.membroId).sort()).toEqual([membroLider, membroMusico].sort());
    const esc = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto.id}/escala`, { membroId: membroMusico, funcao: 'Violão' })).json();
    const sub2 = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos/${culto.id}/substitutos?funcao=Violão`)).json();
    expect(sub2.itens).toEqual([]); // quem toca violão já está na escala
    await pedir(lider, 'DELETE', `/igrejas/${igreja}/escalas/${esc.escala[0].id}`);
  });

  it('o relatório da escala conta quem tocou nos cultos que já passaram; só a liderança vê', async () => {
    const ontem = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: ontem })).json();
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto.id}/escala`, { membroId: membroMusico, funcao: 'Baixo' });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto.id}/escala`, { convidado: { nome: 'Zé de fora' }, funcao: 'Bateria' });
    const r = await pedir(lider, 'GET', `/igrejas/${igreja}/relatorio-escala?dias=30`);
    expect(r.statusCode).toBe(200);
    const rel = r.json();
    expect(rel.cultos).toBeGreaterThanOrEqual(1);
    const m = rel.pessoas.find((p: { membroId: string }) => p.membroId === membroMusico);
    expect(m.funcoes).toContainEqual({ funcao: 'Baixo', vezes: 1 });
    expect(m.ultima).not.toBeNull();
    expect(rel.convidados).toBeGreaterThanOrEqual(1);
    expect(rel.pessoas.length).toBe(2); // o líder aparece mesmo sem ter tocado
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/relatorio-escala`)).statusCode).toBe(403);
    expect((await pedir(lider, 'GET', `/igrejas/${outraIgreja}/relatorio-escala`)).statusCode).toBe(404);
    const csv = await pedir(lider, 'GET', `/igrejas/${igreja}/relatorio-escala/planilha?dias=30`);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body.split('\r\n')[0]).toBe('\uFEFFPessoa;Vezes;Confirmou;Não pôde;Sem resposta;Veio;Faltou;Funções;Última vez');
    expect(csv.body).toContain('Baixo (1)');
    expect((await pedir(musico, 'GET', `/igrejas/${igreja}/relatorio-escala/planilha`)).statusCode).toBe(403);
  });

  it('cria os cultos das próximas semanas pelos encontros e escala em rodízio', async () => {
    const membros = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens;
    const membroLider = membros.find((m: { papel: string }) => m.papel !== 'musico').id;
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, {
      nome: `Semanal ${rodada}`, tipoBanda: 'Voz e violão', local: 'Salão', encontros: [{ dia: 3, hora: '20:00', nome: 'Culto de quarta' }],
    })).json();
    const semEncontros = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: `Vazio ${rodada}` })).json();
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${semEncontros.id}/cultos/gerar`, {})).statusCode).toBe(422);
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min.id}/membros`, { membros: [
      { membroId: membroMusico, instrumentos: ['voz'] }, { membroId: membroLider, instrumentos: ['voz'] },
    ] });
    expect((await pedir(musico, 'POST', `/igrejas/${igreja}/ministerios/${min.id}/cultos/gerar`, {})).statusCode).toBe(403);

    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min.id}/cultos/gerar`, { semanas: 2, escalar: true });
    expect(r.statusCode).toBe(201);
    const { cultos, jaExistiam, vagasSemGente } = r.json();
    expect(cultos).toHaveLength(2);
    expect(jaExistiam).toBe(0);
    expect(vagasSemGente).toBe(2); // ninguém toca violão
    expect(cultos.every((c: { local: string; data: string }) => c.local === 'Salão' && new Date(c.data).getUTCDay() === 3)).toBe(true);
    // "Voz e violão" tem uma voz: quem cantou na primeira semana não repete na segunda.
    const vozes = cultos.map((c: { escala: { membroId: string; funcao: string }[] }) => c.escala.filter((e) => e.funcao === 'Voz').map((e) => e.membroId));
    expect(vozes.map((v: string[]) => v.length)).toEqual([1, 1]);
    expect(vozes[0][0]).not.toBe(vozes[1][0]);
    const again = await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min.id}/cultos/gerar`, { semanas: 2 });
    expect(again.json()).toMatchObject({ cultos: [], jaExistiam: 2 });
  });

  it('o horário fixo diz se é ensaio e a que horas chegar, e os encontros gerados já saem assim', async () => {
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, {
      nome: `Ensaios ${rodada}`, encontros: [
        { dia: 5, hora: '19:30', nome: 'Ensaio', tipo: 'ensaio', chegadaMin: 15 },
        { dia: 0, hora: '18:00', nome: 'Culto de domingo' },
      ],
    })).json();
    expect(min.encontros[0]).toMatchObject({ tipo: 'ensaio', chegadaMin: 15 });
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, {
      nome: `Ruim ${rodada}`, encontros: [{ dia: 5, hora: '19:30', nome: 'Ensaio', chegadaMin: 600 }],
    })).statusCode).toBe(400);
    const { cultos } = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${min.id}/cultos/gerar`, { semanas: 1 })).json();
    expect(cultos).toHaveLength(2);
    const ensaio = cultos.find((c: { data: string }) => new Date(c.data).getUTCDay() === 5);
    const culto = cultos.find((c: { data: string }) => new Date(c.data).getUTCDay() === 0);
    expect(ensaio).toMatchObject({ tipo: 'ensaio', chegadaMin: 15 });
    expect(culto).toMatchObject({ tipo: 'culto', chegadaMin: null });
  });

  it('o relatório por ministério conta só os cultos dele e mostra só quem participa', async () => {
    const min = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: `Jovens ${rodada}` })).json();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/ministerios/${min.id}/membros`, { membros: [{ membroId: membroMusico, instrumentos: ['voz'] }] });
    const data = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data, ministerioId: min.id })).json();
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto.id}/escala`, { membroId: membroMusico, funcao: 'Voz' });
    const rel = (await pedir(lider, 'GET', `/igrejas/${igreja}/relatorio-escala?dias=30&ministerioId=${min.id}`)).json();
    expect(rel.cultos).toBe(1);
    expect(rel.pessoas.map((p: { membroId: string; vezes: number }) => [p.membroId, p.vezes])).toEqual([[membroMusico, 1]]);
  });

  it('ensaio com título: o líder cria, muda a data e cancela; o músico só vê', async () => {
    const quarta = new Date(Date.now() + 9 * 86_400_000);
    const r = await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: quarta.toISOString(), tipo: 'ensaio', titulo: 'Ensaio geral' });
    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ tipo: 'ensaio', titulo: 'Ensaio geral' });
    const id = r.json().id as string;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${id}/escala`, { membroId: membroMusico, funcao: 'Violão' });

    // Culto antigo continua como "culto" sem título.
    const lista = (await pedir(musico, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(lista.find((c: { id: string }) => c.id === cultoId)).toMatchObject({ tipo: 'culto', titulo: null });

    expect((await pedir(musico, 'PATCH', `/igrejas/${igreja}/cultos/${id}`, { local: 'Sala 2' })).statusCode).toBe(403);
    expect((await pedir(lider, 'PATCH', `/igrejas/${igreja}/cultos/${id}`, {})).statusCode).toBe(400);
    const nova = new Date(quarta.getTime() + 86_400_000).toISOString();
    const paraMusico = () => enviador.mensagens.filter((x) => x.para === `musico-${rodada}@exemplo.com`);
    const antesMudar = paraMusico().length;
    const m = await pedir(lider, 'PATCH', `/igrejas/${igreja}/cultos/${id}`, { data: nova, local: 'Sala 2', titulo: null });
    expect(m.statusCode).toBe(200);
    await new Promise((r) => setTimeout(r, 50));
    const mudou = paraMusico().slice(antesMudar);
    expect(mudou).toHaveLength(1);
    expect(mudou[0]!.assunto).toMatch(/^Mudou o horário: ensaio agora é /);
    expect(mudou[0]!.texto).toContain('Antes: ');
    expect(mudou[0]!.texto).toContain('Onde: Sala 2');
    expect(mudou[0]!.texto).toContain('/v1/avisos/escala/');
    // Mudar só o nome não manda e-mail.
    await pedir(lider, 'PATCH', `/igrejas/${igreja}/cultos/${id}`, { titulo: 'Geral' });
    await pedir(lider, 'PATCH', `/igrejas/${igreja}/cultos/${id}`, { titulo: null });
    await new Promise((r) => setTimeout(r, 50));
    expect(paraMusico().length).toBe(antesMudar + 1);
    expect(m.json()).toMatchObject({ tipo: 'ensaio', titulo: null, local: 'Sala 2', data: nova });
    expect(m.json().escala).toHaveLength(1);

    expect((await pedir(outroLider, 'DELETE', `/igrejas/${outraIgreja}/cultos/${id}`)).statusCode).toBe(404);
    expect((await pedir(musico, 'DELETE', `/igrejas/${igreja}/cultos/${id}`)).statusCode).toBe(403);
    expect((await pedir(lider, 'DELETE', `/igrejas/${igreja}/cultos/${id}`)).statusCode).toBe(204);
    await new Promise((r) => setTimeout(r, 50));
    const cancelado = paraMusico().at(-1)!;
    expect(cancelado.assunto).toMatch(/^Cancelado: ensaio de /);
    expect(cancelado.texto).toContain('cancelou o ensaio de');
    expect(cancelado.texto).toContain('Violão');
    const depois = (await pedir(lider, 'GET', `/igrejas/${igreja}/cultos`)).json().itens;
    expect(depois.some((c: { id: string }) => c.id === id)).toBe(false);

    const frases: string[] = (await pedir(lider, 'GET', `/igrejas/${igreja}/historico`)).json().itens.map((h: { frase: string }) => h.frase);
    expect(frases.some((f: string) => f.startsWith('cancelou um ensaio'))).toBe(true);
    expect(frases.some((f: string) => f.startsWith('mudou a data de um ensaio'))).toBe(true);
    expect(frases.some((f: string) => f.includes('criou um ensaio “Ensaio geral”'))).toBe(true);
  });
});
