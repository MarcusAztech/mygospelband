import { aniversariosDaSemana, pausasDaSemana } from '@mgb/contratos';
import { randomUUID } from 'node:crypto';
import type { Culto, ItemEscala } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco, type Banco } from '../src/db/cliente.js';
import { migrar } from '../src/db/migrar.js';
import { faltaCriarNosMinisterios, mensagemDoResumo, mesQueVem, recadosAgendados, recadosPoucoLidos, rodarResumoSemanal, semanaDoResumo } from '../src/servicos/resumo-semanal.js';
import { lixeiraVencendo } from '../src/servicos/lixeira.js';
import { EnviadorMemoria, logar, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

const pessoa = (nome: string, funcao: string, confirmacao: ItemEscala['confirmacao']): ItemEscala => ({
  id: randomUUID(), membroId: randomUUID(), usuarioId: randomUUID(), nome, avatar: null, convidado: false, contato: null,
  funcao, tom: null, confirmacao, indisponivel: false, troca: null, presente: null, passouDoLimite: false,
});

describe('resumo semanal (texto)', () => {
  it('do dia 20 em diante lembra a escala do mês que vem', () => {
    const ministerios = [
      { id: 'm1', nome: 'Louvor', encontros: [{}] }, { id: 'm2', nome: 'Jovens', encontros: [{}] },
      { id: 'm3', nome: 'Coral', encontros: [] }, { id: 'm4', nome: 'Infantil', encontros: [{}] },
    ];
    const cultos = [
      { ministerioId: 'm1', escala: [] }, { ministerioId: 'm1', escala: [pessoa('Ana', 'Voz', 'pendente')] },
      { ministerioId: 'm1', escala: [pessoa('Bia', 'Voz', 'recusado')] },
      { ministerioId: 'm4', escala: [pessoa('Caio', 'Voz', 'confirmado')] },
    ];
    expect(mesQueVem(cultos, ministerios, new Date('2026-12-19T12:00:00Z'))).toEqual([]);
    expect(mesQueVem(cultos, ministerios, new Date('2026-12-21T12:00:00Z'))).toEqual([
      { ministerio: 'Louvor', frase: '2 de 3 encontros de janeiro ainda sem ninguém escalado' },
      { ministerio: 'Jovens', frase: 'janeiro ainda não tem encontros criados' },
    ]);
    expect(mesQueVem([{ ministerioId: 'm2', escala: [] }], ministerios.slice(1, 2), new Date('2026-12-28T11:00:00Z')))
      .toEqual([{ ministerio: 'Jovens', frase: 'o encontro de janeiro ainda não tem gente escalada' }]);
  });
  it('lembra os encontros fixos das próximas 2 semanas que ainda não foram criados', () => {
    const ministerios = [
      { id: 'm1', nome: 'Louvor', encontros: [{ dia: 0, hora: '19:00', nome: 'Culto' }] },
      { id: 'm2', nome: 'Jovens', encontros: [{ dia: 6, hora: '19:00', nome: 'Culto jovem' }] },
      { id: 'm3', nome: 'Coral', encontros: [] },
    ];
    const agora = new Date('2026-12-28T11:00:00Z'); // segunda
    const cultos = [{ ministerioId: 'm1', data: '2027-01-03T22:00:00.000Z' }, { ministerioId: 'm1', data: '2027-01-10T22:00:00.000Z' }];
    expect(faltaCriarNosMinisterios(ministerios, cultos, agora)).toEqual([
      { ministerio: 'Jovens', frase: 'faltam criar 2 encontros (Culto jovem 02/01, Culto jovem 09/01)' },
    ]);
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: 'u', email: 'a@b.c', nome: 'Ana' }, [], agora, 'https://x', 's',
      new Map(), new Map(), 0, [], { faltaCriar: faltaCriarNosMinisterios(ministerios, cultos, agora) });
    expect(m.texto).toContain('Encontros fixos das próximas 2 semanas que ainda não têm escala');
    expect(m.texto).toContain('• Jovens: faltam criar 2 encontros');
  });
  it('conta quem volta e quem entra em pausa nesta semana, sem repetir a pessoa', () => {
    const agora = new Date('2026-12-28T11:00:00Z');
    const p = (membroId: string, nome: string, de: string, ate: string) => ({ membroId, nome, avatar: null, de, ate });
    const ana = p('00000000-0000-4000-8000-000000000001', 'Ana Lima', '2026-12-10T03:00:00Z', '2026-12-31T03:00:00Z');
    const frases = pausasDaSemana([
      { agora: [ana, p('00000000-0000-4000-8000-000000000003', 'Caio', '2026-12-01T03:00:00Z', '2027-02-01T03:00:00Z')],
        vem: [p('00000000-0000-4000-8000-000000000002', 'Bia Rocha', '2026-12-30T03:00:00Z', '2027-01-10T03:00:00Z')] },
      { agora: [ana], vem: [p('00000000-0000-4000-8000-000000000004', 'Davi', '2027-01-20T03:00:00Z', '2027-02-01T03:00:00Z')] },
    ], agora);
    expect(frases).toEqual(['Bia entra em pausa em 30/12 (até 10/01)', 'Ana volta da pausa em 31/12']);
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: 'u', email: 'a@b.c', nome: 'Ana' }, [], agora, 'https://x', 's',
      new Map(), new Map(), 0, [], { pausas: frases });
    expect(m.texto).toContain('Pausas nesta semana:\n• Bia entra em pausa');
  });

  it('lembra os aniversários da semana', () => {
    const frases = aniversariosDaSemana([
      { nome: 'Ana Lima', aniversario: '12-28', emDias: 0 }, { nome: 'Bia', aniversario: '12-29', emDias: 1 },
      { nome: 'Caio Souza', aniversario: '01-02', emDias: 5 }, { nome: 'Davi', aniversario: '01-20', emDias: 23 },
    ]);
    expect(frases).toEqual(['Ana faz aniversário hoje', 'Bia faz aniversário amanhã', 'Caio faz aniversário em 5 dias (2 de janeiro)']);
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: 'u', email: 'a@b.c', nome: 'Ana' }, [], new Date('2026-12-28T11:00:00Z'), 'https://x', 's',
      new Map(), new Map(), 0, [], { aniversarios: frases });
    expect(m.texto).toContain('Aniversários nesta semana:\n• Ana faz aniversário hoje');
  });

  it('lembra o que sai da lixeira de vez nesta semana', () => {
    const agora = new Date('2026-12-28T11:00:00Z');
    const dias = (n: number) => new Date(agora.getTime() - n * 86_400_000).toISOString();
    const frases = lixeiraVencendo(
      [
        { tipo: 'ensaio', titulo: 'Ensaio de Natal', data: '2026-12-20T22:00:00.000Z', apagadoEm: dias(25) },
        { tipo: 'culto', titulo: null, data: '2026-12-21T22:00:00.000Z', apagadoEm: dias(29.5) },
        { tipo: 'culto', titulo: null, data: '2026-12-27T22:00:00.000Z', apagadoEm: dias(3) },
      ],
      [{ nome: 'Coral', apagadoEm: dias(27) }],
      agora,
    );
    expect(frases).toEqual(['Culto de 21/12 some amanhã', 'Ministério Coral some em 3 dias', '“Ensaio de Natal” de 20/12 some em 5 dias']);
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: 'u', email: 'a@b.c', nome: 'Ana' }, [], agora, 'https://x', 's',
      new Map(), new Map(), 0, [], { lixeira: frases });
    expect(m.texto).toContain('Na lixeira, saindo de vez nesta semana');
    expect(m.texto).toContain('• Ministério Coral some em 3 dias');
  });
  it('só a partir das 8h de segunda, no horário de Brasília', () => {
    expect(semanaDoResumo(new Date('2026-12-28T10:59:00Z'))).toBeNull(); // segunda, 07:59
    expect(semanaDoResumo(new Date('2026-12-28T11:00:00Z'))).toBe('2026-12-28');
    expect(semanaDoResumo(new Date('2026-12-29T02:59:00Z'))).toBe('2026-12-28'); // segunda, 23:59
    expect(semanaDoResumo(new Date('2026-12-29T11:00:00Z'))).toBeNull(); // terça
  });
  it('lista o que resolver e cada encontro com quem toca', () => {
    const agora = new Date('2026-12-28T11:00:00Z');
    const cultos: Culto[] = [
      { id: 'c1', data: '2026-12-30T22:00:00Z', local: 'Templo', tipo: 'culto', titulo: null, ministerioId: 'm1', chegadaMin: 60, observacao: null,
        escala: [pessoa('Ana Souza', 'Voz', 'confirmado'), pessoa('Bia', 'Baixo', 'recusado')], repertorio: [] },
      { id: 'c2', data: '2027-01-02T20:00:00Z', local: null, tipo: 'ensaio', titulo: null, ministerioId: null, escala: [], repertorio: [] },
      { id: 'longe', data: '2027-01-20T20:00:00Z', local: null, tipo: 'culto', titulo: null, ministerioId: null, escala: [], repertorio: [] },
    ];
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo Lima' },
      cultos, agora, 'https://app.teste', SEGREDO_TESTE, new Map(), new Map([['m1', 'Louvor']]), 2);
    expect(m.assunto).toBe('Semana na Igreja Cen: 2 encontros, 3 para resolver');
    expect(m.texto).toContain('Oi, Léo!');
    expect(m.texto).toContain('Culto · Louvor: Bia não pode ir (Baixo)');
    expect(m.texto).toContain('Ensaio: ninguém escalado');
    expect(m.texto).toContain('Chegar às 18:00 (1h antes)');
    expect(m.texto).toContain('Voz: Ana ✓');
    expect(m.texto).not.toContain('Baixo: Bia');
    expect(m.texto).toContain('https://app.teste/culto/c1');
    expect(m.texto).not.toContain('/culto/longe');
    expect(m.texto).toContain('/v1/avisos/parar?u=');
    expect(m.texto).toContain('2 músicas pedidas pelas pessoas da igreja esperam resposta');
    expect(m.texto).not.toContain('Como foram os encontros');
  });

  it('conta como foram os encontros da semana passada', () => {
    const agora = new Date('2026-12-28T11:00:00Z');
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], agora, 'https://app.teste', SEGREDO_TESTE, new Map(), new Map([['m1', 'Louvor']]), 0,
      [{ cultoId: 'c0', data: '2026-12-27T22:00:00Z', tipo: 'culto', titulo: null, ministerioId: 'm1', responderam: 3, naEscala: 4, media: 2.7, melhorar: ['Passar o som antes'] }]);
    expect(m.texto).toContain('Como foram os encontros da semana passada');
    expect(m.texto).toContain('Culto · Louvor · 27/12: 🤩 2,7 de 3 (3 de 4 contaram)');
    expect(m.texto).toContain('Melhorar: Passar o som antes');
  });

  it('lembra quem pediu para entrar e quem da equipe precisa de atenção', () => {
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], new Date('2026-12-28T11:00:00Z'), 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [],
      { pedidosEntrar: 2, cuidado: [{ ministerio: 'Louvor', frase: 'Ana não toca há 60 dias e não tem nada marcado.' }] });
    expect(m.texto).toContain('2 pessoas pediram para entrar num ministério');
    expect(m.texto).toContain('Cuidar da equipe:\n• Louvor: Ana não toca há 60 dias e não tem nada marcado.');
  });

  it('na primeira semana do mês, conta o que mudou na escala do mês que fechou', () => {
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], new Date('2027-01-04T11:00:00Z'), 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [],
      { mesPassado: [{ ministerio: 'Louvor', frase: 'A confirmação caiu de 95% para 70% em dezembro.' }] });
    expect(m.texto).toContain('Como a escala andou no mês passado:\n• Louvor: A confirmação caiu de 95% para 70% em dezembro.');
  });

  it('lembra quem completa ano de ministério na semana', () => {
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], new Date('2027-01-11T11:00:00Z'), 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [],
      { celebrar: ['Ana completa 2 anos de Banda da noite amanhã.'] });
    expect(m.texto).toContain('Para celebrar nesta semana:\n• Ana completa 2 anos de Banda da noite amanhã.');
  });

  it('lembra as mensagens denunciadas que esperam decisão', () => {
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], new Date('2027-01-11T11:00:00Z'), 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [], { denuncias: 2 });
    expect(m.texto).toContain('2 mensagens denunciadas na conversa esperam a sua decisão');
  });

  it('lembra os recados do mural que pouca gente abriu', () => {
    const agora = new Date('2027-01-11T11:00:00Z');
    const r = (id: string, dias: number, lidos: number, total: number, texto = `Recado ${id}`) =>
      ({ id, texto, fixado: false, criadoEm: new Date(agora.getTime() - dias * 86_400_000).toISOString(), autor: null, leituras: { lidos, total } });
    const frases = recadosPoucoLidos([
      r('a', 3, 2, 10, 'Ensaio geral sábado às 15h. Tragam as cifras impressas e cheguem cedo, por favor.'),
      r('b', 5, 1, 10),
      r('metade', 3, 5, 10),
      r('cedo', 1, 0, 10),
      r('velho', 20, 0, 10),
      r('pequeno', 3, 0, 2),
    ], agora);
    expect(frases).toEqual(['"Recado b": 1 de 10 abriram.', '"Ensaio geral sábado às 15h. Tragam as cifras impressas e ch…": 2 de 10 abriram.']);
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], agora, 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [], { recados: frases });
    expect(m.texto).toContain('Recados do mural que pouca gente abriu');
    expect(m.texto).toContain('• "Recado b": 1 de 10 abriram.');
  });

  it('lista as enquetes com pouca gente votando', () => {
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], new Date('2027-01-11T11:00:00Z'), 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [], { enquetes: ['"Ensaio sábado?" no Louvor: 1 de 6 votou.'] });
    expect(m.texto).toContain('Enquetes da conversa com pouca gente votando (no app, na enquete, dá para lembrar quem não votou):\n• "Ensaio sábado?" no Louvor: 1 de 6 votou.');
  });

  it('lista os recados agendados para sair na semana', () => {
    const agora = new Date('2027-01-11T11:00:00Z');
    const r = (id: string, quando: string | null) => ({ id, texto: `Recado ${id}`, fixado: false, criadoEm: quando ?? agora.toISOString(), autor: null, ...(quando ? { agendadoPara: quando } : {}) });
    const frases = recadosAgendados([r('longe', '2027-01-25T11:00:00Z'), r('quinta', '2027-01-14T11:00:00Z'), r('ja', null), r('amanha', '2027-01-12T21:30:00Z')], agora);
    expect(frases).toHaveLength(2);
    expect(frases[0]).toMatch(/^"Recado amanha": ter\.?, 12\/01,? 18:30$/);
    expect(frases[1]).toMatch(/^"Recado quinta": qui\.?, 14\/01,? 08:00$/);
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], agora, 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [], { agendados: frases });
    expect(m.texto).toContain('Recados agendados para sair no mural nesta semana:');
  });

  it('uma vez por mês, lista as funções sem reserva', () => {
    const m = mensagemDoResumo({ igreja_id: 'i', igreja: 'Igreja Cen', usuario_id: randomUUID(), email: 'l@x', nome: 'Léo' },
      [], new Date('2027-01-04T11:00:00Z'), 'https://app.teste', SEGREDO_TESTE, new Map(), new Map(), 0, [],
      { semReserva: [{ ministerio: 'Banda', frase: 'Só Ana toca baixo: se faltar, a vaga fica aberta.' }] });
    expect(m.texto).toContain('Funções sem reserva (no app, na página do ministério → Quem cobre cada função):\n• Banda: Só Ana toca baixo: se faltar, a vaga fica aberta.');
  });
});

describe.skipIf(!temBanco)('resumo semanal (envio)', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let banco: Banco;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const emailLider = `resumo-lider-${rodada}@exemplo.com`;
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  // A segunda-feira mais recente às 8h de Brasília (11h UTC) que já passou.
  const agora = (() => {
    const d = new Date(); d.setUTCHours(11, 0, 0, 0);
    while (d.getUTCDay() !== 1 || d.getTime() > Date.now()) d.setUTCDate(d.getUTCDate() - 1);
    return d;
  })();

  beforeAll(async () => {
    await migrar(URL_DONO!);
    const b = criarBanco(URL_APP!);
    banco = b.banco;
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await b.pool.end(); };
    const lider = await logar(app, enviador, emailLider);
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Resumo ${rodada}` })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 10 * 60_000).toISOString() });
    const musica = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo: `Pedida ${rodada}`, origemDeclarada: 'Composição' })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/musicas/${musica}/sugestao`, {})).statusCode).toBe(200);
    // Recado agendado (dentro da semana do resumo): tem de aparecer no e-mail de verdade, não só no texto montado à mão.
    const publicarEm = new Date(Math.max(Date.now() + 5 * 60_000, agora.getTime() + 86_400_000)).toISOString();
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/recados`, { texto: `Ensaio geral ${rodada}`, publicarEm })).statusCode).toBe(201);
    // Sugestão não lida na caixinha de um ministério.
    const banda = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios`, { nome: 'Banda' })).json().id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${banda}/sugestoes`, { texto: 'Ensaiar mais cedo', anonima: true })).statusCode).toBe(201);
    // Meta com prazo em 3 dias (entra), outra com prazo longe (não entra).
    const dia = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(agora.getTime() + n * 86_400_000));
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${banda}/metas`, { titulo: 'Aprender 4 músicas', total: 4, prazo: dia(3) })).statusCode).toBe(201);
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${banda}/metas`, { titulo: 'Gravar um ensaio', prazo: dia(60) })).statusCode).toBe(201);
    // Equipamento com defeito (entra) e um ok (não entra).
    const cabo = (await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${banda}/equipamentos`, { nome: 'Cabo P10' })).json().id;
    await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${banda}/equipamentos`, { nome: 'Pedestal' });
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/ministerios/${banda}/equipamentos/${cabo}/defeito`, { nota: 'Chiando' })).statusCode).toBe(200);
  });
  afterAll(async () => { await fechar?.(); });

  const doLider = () => enviador.mensagens.filter((m) => m.para === emailLider && m.assunto.startsWith('Semana na'));
  const opcoes = { enviador, segredo: SEGREDO_TESTE, urlPublica: 'https://app.teste', limite: 1000 };

  it('manda uma vez por semana para a liderança, com o que falta resolver', async () => {
    await rodarResumoSemanal(banco, opcoes, agora);
    await rodarResumoSemanal(banco, opcoes, agora);
    expect(doLider()).toHaveLength(1);
    expect(doLider()[0]!.assunto).toMatch(/^Semana na Resumo .+: 1 encontro, 1 para resolver$/);
    expect(doLider()[0]!.texto).toContain('ninguém escalado');
    expect(doLider()[0]!.texto).toContain('1 música pedida pelas pessoas da igreja espera resposta (no app, em Músicas → Sugeridas)');
    expect(doLider()[0]!.texto).toContain(`Recados agendados para sair no mural nesta semana:\n• "Ensaio geral ${rodada}": `);
    expect(doLider()[0]!.texto).toContain('Caixinha de sugestões (no app, na página de cada ministério):\n• Banda: 1 sugestão nova na caixinha.');
    const d3 = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' }).format(new Date(agora.getTime() + 3 * 86_400_000));
    expect(doLider()[0]!.texto).toContain(`Metas dos ministérios (no app, na página de cada ministério):\n• Banda: "Aprender 4 músicas" (0 de 4), prazo em ${d3}.`);
    expect(doLider()[0]!.texto).not.toContain('Gravar um ensaio');
    expect(doLider()[0]!.texto).toContain('Equipamentos com problema (no app, na página de cada ministério):\n• Banda: Cabo P10 com defeito (Chiando).');
    expect(doLider()[0]!.texto).not.toContain('Pedestal');
  });

  it('fora de segunda de manhã não faz nada', async () => {
    expect(await rodarResumoSemanal(banco, opcoes, new Date(agora.getTime() + 86_400_000))).toBe(0);
  });

  it('a tabela fica fechada para o usuário da API', async () => {
    await expect(banco.execute('select * from resumos_semanais')).rejects.toThrow();
  });
});
