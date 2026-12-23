import { randomUUID } from 'node:crypto';
import { ListaConquistas, TreinoDoDia } from '@mgb/contratos';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { diaLocal, somarDias } from '../src/conteudo/dia.js';
import { EnviadorMemoria, logar, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, URL_DONO } from './ajuda.js';

describe.skipIf(!temBanco)('treino do dia', () => {
  let app: Awaited<ReturnType<typeof criarApp>>;
  let fechar: () => Promise<void>;
  let dono: pg.Client;
  const enviador = new EnviadorMemoria();
  const rodada = randomUUID().slice(0, 8);
  const hoje = diaLocal(new Date());
  const email = (quem: string) => `${quem}-dia-${rodada}@exemplo.com`;
  const entrar = (quem: string) => logar(app, enviador, email(quem));
  const pedir = (token: string, method: 'GET' | 'POST' | 'PUT', url: string, payload?: object) =>
    app.inject({ method, url: `/v1${url}`, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
  const doDia = async (token: string) => TreinoDoDia.parse((await pedir(token, 'GET', '/treino-do-dia')).json());
  const nivelar = (token: string, instrumento = 'baixo') => pedir(token, 'POST', '/nivelamentos', { instrumento, experiencia: 'nunca', leCifra: false, tocaNoCulto: false });
  const resultado = (token: string, aulaId: string, nota: number) => pedir(token, 'POST', `/aulas/${aulaId}/resultado`, { nota });
  const revisarEm = async (quem: string, aulaId: string) => (await dono.query(
    `select p.revisar_em::text as dia, p.intervalo_dias from progresso_aulas p join usuarios u on u.id = p.usuario_id where u.email = $1 and p.aula_id = $2`, [email(quem), aulaId])).rows[0];

  beforeAll(async () => {
    await prepararCenario();
    dono = new pg.Client({ connectionString: URL_DONO });
    await dono.connect();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    fechar = async () => { await app.close(); await pool.end(); await dono.end(); };
  });
  afterAll(async () => { await fechar?.(); });

  it('pede login e manda nivelar quem não tem instrumento', async () => {
    expect((await app.inject({ url: '/v1/treino-do-dia' })).statusCode).toBe(401);
    const d = await doDia(await entrar('novo'));
    expect(d).toMatchObject({ dia: hoje, metaMinutos: 10, minutosFeitos: 0, precisaNivelar: true, itens: [], sequencia: { atual: 0, melhor: 0 } });
    expect(d.semana).toHaveLength(7);
    expect(d.semana.at(-1)).toEqual({ dia: hoje, minutos: 0 });
  });

  it('diz há quantos dias a pessoa parou só no dia em que ela volta', async () => {
    const volta = await entrar('volta');
    await nivelar(volta);
    expect((await doDia(volta)).paradoHa).toBeNull();
    await resultado(volta, 'baixo-1-1', 85);
    expect((await doDia(volta)).paradoHa).toBeNull();
    const recuar = (n: number) => dono.query('update praticas set dia = $2 where usuario_id = (select id from usuarios where email = $1)', [email('volta'), somarDias(hoje, -n)]);
    await recuar(13);
    expect((await doDia(volta)).paradoHa).toBeNull();
    await recuar(20);
    expect((await doDia(volta)).paradoHa).toBe(20);
    await resultado(volta, 'baixo-1-1', 90);
    expect((await doDia(volta)).paradoHa).toBe(20);
  });

  it('depois de fazer a aula, ela aparece feita, soma minutos e conta o dia', async () => {
    const ana = await entrar('ana');
    await nivelar(ana);
    const antes = await doDia(ana);
    expect(antes.precisaNivelar).toBe(false);
    const primeira = antes.itens[0]!;
    if (primeira.tipo !== 'aula') throw new Error(primeira.tipo);
    expect(primeira.aulaId).toBe('baixo-1-1');
    await resultado(ana, 'baixo-1-1', 85);
    const depois = await doDia(ana);
    expect(depois.itens[0]).toMatchObject({ tipo: 'aula', aulaId: 'baixo-1-1', feito: true, nota: 85 });
    expect(depois.minutosFeitos).toBe(primeira.minutos);
    expect(depois.semana.at(-1)!.minutos).toBe(primeira.minutos);
    expect(depois.sequencia).toEqual({ atual: 1, melhor: 1 });
    expect(await revisarEm('ana', 'baixo-1-1')).toEqual({ dia: somarDias(hoje, 1), intervalo_dias: 1 });
  });

  it('a aula vencida volta como revisão, e a nota boa afasta a próxima', async () => {
    const bia = await entrar('bia');
    await nivelar(bia);
    await resultado(bia, 'baixo-1-1', 80);
    const idBia = (await dono.query('select id from usuarios where email = $1', [email('bia')])).rows[0].id;
    await dono.query('update progresso_aulas set revisar_em = $2 where usuario_id = $1', [idBia, hoje]);
    await dono.query('update praticas set dia = $2 where usuario_id = $1', [idBia, somarDias(hoje, -1)]);
    const d = await doDia(bia);
    expect(d.itens[0]).toMatchObject({ tipo: 'revisao', aulaId: 'baixo-1-1', feito: false });
    expect(d.sequencia).toEqual({ atual: 1, melhor: 1 });
    await resultado(bia, 'baixo-1-1', 90);
    expect((await doDia(bia)).itens[0]).toMatchObject({ tipo: 'revisao', aulaId: 'baixo-1-1', feito: true, nota: 90 });
    expect(await revisarEm('bia', 'baixo-1-1')).toEqual({ dia: somarDias(hoje, 3), intervalo_dias: 3 });
    const { itens } = ListaConquistas.parse((await pedir(bia, 'GET', '/conquistas')).json());
    expect(itens.filter((c) => c.ganha).map((c) => c.id)).toEqual(['primeira-aula', 'primeira-revisao']);
  });

  it('a meta muda entre 10 e 30 minutos e enche o plano', async () => {
    const caio = await entrar('caio');
    await nivelar(caio);
    const curto = await doDia(caio);
    expect((await pedir(caio, 'PUT', '/meta-pratica', { minutos: 5 })).statusCode).toBe(400);
    expect((await pedir(caio, 'PUT', '/meta-pratica', { minutos: 20 })).json()).toEqual({ minutos: 20 });
    expect((await pedir(caio, 'PUT', '/meta-pratica', { minutos: 30 })).json()).toEqual({ minutos: 30 });
    const longo = await doDia(caio);
    expect(longo.metaMinutos).toBe(30);
    expect(longo.itens.length).toBeGreaterThan(curto.itens.length);
    expect(longo.itens.reduce((s, i) => s + i.minutos, 0)).toBeGreaterThanOrEqual(30);
  });

  it('a música do próximo culto entra para quem está na escala, e o treino dela conta', async () => {
    const lider = await entrar('lider');
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Dia ${rodada}` })).json().id;
    const { codigo } = (await pedir(lider, 'POST', `/igrejas/${igreja}/convites`, {})).json();
    const davi = await entrar('davi');
    await pedir(davi, 'POST', '/convites/aceitar', { codigo });
    const criar = async (titulo: string, versao?: object) => {
      const id = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json().id;
      const v = versao && (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${id}/versoes`, { nome: 'Do culto', ...versao })).json().versoes[0].id;
      return { musicaId: id as string, ...(v ? { versaoId: v as string } : {}) };
    };
    const semDados = await criar('Sem dados');
    const boa = await criar('Com dados', { tom: 'G', bpm: 80, compasso: '4/4' });
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 2 * 86_400_000).toISOString() })).json().id;
    expect((await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [semDados, boa] })).statusCode).toBe(200);
    expect((await doDia(davi)).itens).toEqual([]);

    const membro = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens.find((m: { nome: string; papel: string }) => m.papel === 'musico').id;
    expect((await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: membro, funcao: 'Baixo' })).statusCode).toBe(201);
    const d = await doDia(davi);
    // Nunca se nivelou, mas a escala já diz o instrumento.
    expect(d.precisaNivelar).toBe(false);
    expect(d.itens[0]).toMatchObject({ tipo: 'musica', musicaId: boa.musicaId, igrejaId: igreja, cultoId: culto, instrumento: 'baixo', feito: false });
    expect(d.itens.some((i) => i.tipo === 'musica' && i.musicaId === semDados.musicaId)).toBe(false);

    await pedir(davi, 'POST', `/igrejas/${igreja}/musicas/${boa.musicaId}/treinos`, { instrumento: 'baixo', inteira: true, nota: 75, bpm: 80 });
    const depois = await doDia(davi);
    expect(depois.itens[0]).toMatchObject({ tipo: 'musica', musicaId: boa.musicaId, feito: true, nota: 75 });
    expect(depois.minutosFeitos).toBe(5);
    expect(depois.sequencia.atual).toBe(1);
    const ganhas = (await pedir(davi, 'GET', '/conquistas')).json().itens.filter((c: { ganha: boolean }) => c.ganha).map((c: { id: string }) => c.id);
    expect(ganhas).toEqual(['musica-inteira']);

    // Uma música em 6/8 no culto puxa a aula de 6/8 para quem já está no módulo anterior.
    await pedir(davi, 'POST', '/nivelamentos', { instrumento: 'baixo', experiencia: '1_a_3_anos', leCifra: true, tocaNoCulto: false });
    const nivel = (await pedir(davi, 'GET', '/progresso')).json().niveis[0].nivel;
    expect(nivel).toBe(2);
    const seis = await criar('Em seis', { tom: 'G', bpm: 60, compasso: '6/8' });
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [boa, seis] });
    await pedir(davi, 'PUT', '/meta-pratica', { minutos: 30 });
    expect((await doDia(davi)).itens.find((i) => i.tipo === 'aula')).toMatchObject({ aulaId: 'baixo-3-4', motivo: 'Para "Em seis", no culto em 2 dias. Esta música é em 6/8.' });

    // A liderança não ganha nada com a prática do outro.
    expect((await doDia(lider)).minutosFeitos).toBe(0);
  });

  it('refazer só parte da aula conta só os minutos daquela parte', async () => {
    const eva = await entrar('eva-parte');
    await nivelar(eva);
    const total = (await app.inject({ url: '/v1/aulas/baixo-1-2' })).json() as { minutos: number; exercicios: unknown[] };
    expect(total.exercicios.length).toBeGreaterThan(1);
    const antes = (await doDia(eva)).minutosFeitos;
    await resultado(eva, 'baixo-1-2', 60);
    const inteira = (await doDia(eva)).minutosFeitos;
    expect(inteira - antes).toBe(total.minutos);
    expect((await pedir(eva, 'POST', '/aulas/baixo-1-2/resultado', { nota: 90, refeitos: 1 })).json()).toMatchObject({ melhorNota: 90, concluida: true, tentativas: 2 });
    expect((await doDia(eva)).minutosFeitos - inteira).toBe(Math.ceil(total.minutos / total.exercicios.length));
    expect((await pedir(eva, 'POST', '/aulas/baixo-1-2/resultado', { nota: 90, refeitos: 0 })).statusCode).toBe(400);
  });

  it('a música que ainda escapa passa na frente da firme', async () => {
    const lider = await entrar('lider-ordem');
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Ordem ${rodada}` })).json().id;
    const eu = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens[0].id;
    const criar = async (titulo: string) => {
      const { id } = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json();
      const v = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${id}/versoes`, { nome: 'Do culto', tom: 'G', bpm: 80, compasso: '4/4' })).json().versoes[0].id;
      return { musicaId: id as string, versaoId: v as string };
    };
    const [firme, fraca] = [await criar('Firme'), await criar('Fraca')];
    const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + 5 * 86_400_000).toISOString() })).json().id;
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens: [firme, fraca] });
    await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: eu, funcao: 'Baixo' });
    await pedir(lider, 'PUT', '/meta-pratica', { minutos: 30 });
    const treinar = async ({ musicaId }: { musicaId: string }, nota: number, dias: number) => {
      await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musicaId}/treinos`, { instrumento: 'baixo', inteira: true, nota, bpm: 80 });
      await dono.query(`update treinos_musica set criado_em = now() - make_interval(days => $2) where musica_id = $1 and criado_em > now() - interval '1 hour'`, [musicaId, dias]);
    };
    // A nota que vale é a última, não a melhor nem a primeira.
    await treinar(firme, 40, 9);
    await treinar(firme, 95, 6);
    await treinar(fraca, 100, 8);
    await treinar(fraca, 60, 1);
    // Aqueles minutos também são de outro dia: os de hoje encheriam a meta.
    await dono.query('update praticas set dia = $2 where usuario_id = (select id from usuarios where email = $1)', [email('lider-ordem'), somarDias(hoje, -1)]);
    const musicas = (await doDia(lider)).itens.filter((i) => i.tipo === 'musica' && !i.feito).map((i) => [i.titulo, i.motivo]);
    expect(musicas).toEqual([['Fraca', 'Você está na escala em 5 dias. Da última vez, nota 60.'], ['Firme', 'Você está na escala em 5 dias. Esta já está firme: é só manter.']]);
  });

  it('na véspera, convida quem está na escala a passar o repertório inteiro', async () => {
    const lider = await entrar('lider-vespera');
    const igreja = (await pedir(lider, 'POST', '/igrejas', { nome: `Véspera ${rodada}` })).json().id;
    const eu = (await pedir(lider, 'GET', `/igrejas/${igreja}/membros`)).json().itens[0].id;
    const musica = async (titulo: string, versao: object = {}) => {
      const { id } = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas`, { titulo, origemDeclarada: 'teste' })).json();
      const v = (await pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${id}/versoes`, { nome: 'Do culto', tom: 'G', bpm: 80, compasso: '4/4', ...versao })).json().versoes[0].id;
      return { musicaId: id as string, versaoId: v as string };
    };
    const mapa = [{ parte: 'Verso', vezes: 1, compassos: 4 }];
    const [uma, outra, semMapa] = [await musica('Uma', { mapa }), await musica('Outra', { mapa }), await musica('Sem mapa')];
    const marcar = async (dias: number, itens: object[]) => {
      const culto = (await pedir(lider, 'POST', `/igrejas/${igreja}/cultos`, { data: new Date(Date.now() + dias * 86_400_000).toISOString() })).json().id;
      await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${culto}/repertorio`, { itens });
      await pedir(lider, 'POST', `/igrejas/${igreja}/cultos/${culto}/escala`, { membroId: eu, funcao: 'Baixo' });
      return culto as string;
    };
    await marcar(2, [uma, outra]);
    expect((await doDia(lider)).passar).toBeNull();

    const amanha = await marcar(1, [uma, semMapa]);
    // Uma música só não é repertório: ela já está no plano.
    expect((await doDia(lider)).passar).toBeNull();
    await pedir(lider, 'PUT', `/igrejas/${igreja}/cultos/${amanha}/repertorio`, { itens: [uma, semMapa, outra] });
    expect((await doDia(lider)).passar).toEqual({ igrejaId: igreja, cultoId: amanha, instrumento: 'baixo', dias: 1, musicas: 2, passadasHoje: 0 });

    const treinar = (musicaId: string, inteira: boolean) => pedir(lider, 'POST', `/igrejas/${igreja}/musicas/${musicaId}/treinos`, { instrumento: 'baixo', inteira, nota: 75, bpm: 80 });
    await treinar(uma.musicaId, true);
    await treinar(uma.musicaId, true);
    // Os exercícios da música não são a música inteira.
    await treinar(outra.musicaId, false);
    expect((await doDia(lider)).passar).toMatchObject({ musicas: 2, passadasHoje: 1 });
  });
});
