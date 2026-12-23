import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, prepararCenario, SEGREDO_TESTE, temBanco, URL_APP, type Cenario } from './ajuda.js';

describe.skipIf(!temBanco)('MCP só leitura', () => {
  let c: Cenario;
  let app: Awaited<ReturnType<typeof criarApp>>;
  let base: string;
  let token: string;
  let fechar: () => Promise<void>;
  const enviador = new EnviadorMemoria();

  async function conectar(comToken: string | null) {
    const cliente = new Client({ name: 'teste', version: '0.0.0' });
    const transporte = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), {
      requestInit: { headers: comToken ? { authorization: `Bearer ${comToken}` } : {} },
    });
    await cliente.connect(transporte);
    return cliente;
  }

  beforeAll(async () => {
    c = await prepararCenario();
    const { banco, pool } = criarBanco(URL_APP!);
    app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador, limiteLoginPorMinuto: 1000 });
    base = await app.listen({ port: 0, host: '127.0.0.1' });
    const email = `ana-${c.rodada}@exemplo.com`;
    await app.inject({ method: 'POST', url: '/v1/auth/codigo', payload: { email } });
    token = (await app.inject({ method: 'POST', url: '/v1/auth/entrar',
      payload: { email, codigo: enviador.ultimo.get(email)! } })).json().token;
    fechar = async () => {
      await app.close();
      await pool.end();
    };
  });
  afterAll(async () => {
    await fechar?.();
  });

  it('recusa conexão sem login', async () => {
    await expect(conectar(null)).rejects.toThrow();
  });

  it('só oferece ferramentas de leitura', async () => {
    const cliente = await conectar(token);
    const { tools } = await cliente.listTools();
    // Uma por linha, em ordem alfabética: assim duas mudanças ao mesmo tempo raramente conflitam.
    expect(tools.map((t) => t.name).sort()).toEqual([
      'agenda_igreja_ver',
      'aniversariantes_listar',
      'aquecimento_ver',
      'assinatura_ver',
      'aula_ver',
      'aulas_da_igreja_ver',
      'aulas_do_culto_ver',
      'aulas_indicadas_ver',
      'avisos_de_aulas_listar',
      'batidas_combinadas_ver',
      'batidas_ver',
      'caderno_ver',
      'choques_listar',
      'cifra_rodada_ver',
      'compasso_rodada_ver',
      'compras_esperando_ver',
      'compras_ministerio_ver',
      'conquistas_ver',
      'conversa_buscar',
      'conversa_ministerio_ver',
      'conversas_listar',
      'convidados_listar',
      'cultos_listar',
      'datas_especiais_ver',
      'decorar_rodada_ver',
      'dedilhado_ver',
      'denuncias_listar',
      'dicionario_ver',
      'disponibilidade_pedidos_ver',
      'eco_rodada_ver',
      'encontro_como_foi_ver',
      'encontro_ficha_ver',
      'encontros_relatorio_ver',
      'encontros_sem_retorno_ver',
      'enquete_faltam_votar_ver',
      'enquetes_ministerio_ver',
      'enquetes_sem_meu_voto_ver',
      'ensaio_plano_ver',
      'equipamentos_ministerio_ver',
      'equipe_cuidado_ver',
      'equipes_listar',
      'escala_do_mes_ver',
      'escala_do_tom_ver',
      'escala_relatorio_ver',
      'escala_sugerir',
      'escalas_fixas_ver',
      'eu',
      'frases_rodada_ver',
      'graus_do_tom_ver',
      'guia_do_culto_ver',
      'historico_ver',
      'indisponibilidades_minhas_listar',
      'indisponiveis_no_culto_ver',
      'instrumentos_da_igreja_ver',
      'intervalos_rodada_ver',
      'inversoes_rodada_ver',
      'leitura_rodada_ver',
      'letra_anteriores_ver',
      'letras_buscar',
      'letras_do_culto_ver',
      'ligar_acordes_rodada_ver',
      'lixeira_ver',
      'lugares_fixos_fora_ver',
      'marcos_ministerio_listar',
      'membro_ao_remover_ver',
      'membro_ficha_ver',
      'membro_notas_ver',
      'membros_listar',
      'mencoes_minhas_ver',
      'mensagens_salvas_ver',
      'metas_ministerio_ver',
      'meu_historico_escala_ver',
      'meu_mes_ver',
      'meu_plano_ver',
      'meus_dados_ver',
      'meus_lugares_fixos_ver',
      'minhas_anotacoes_listar',
      'minhas_enquetes_fechadas_ver',
      'minhas_escalas_ver',
      'minhas_ministracoes_ver',
      'minhas_notificacoes_ver',
      'minhas_tarefas_ver',
      'ministerio_ao_apagar_ver',
      'ministerio_cobertura_ver',
      'ministerio_indicadores_ver',
      'ministerio_pausas_ver',
      'ministerio_relatorio_mes_ver',
      'ministerios_atencao_ver',
      'ministerios_listar',
      'musica_vezes_ver',
      'musicas_da_igreja_listar',
      'musicas_listar',
      'musicas_relatorio_ver',
      'numeros_rodada_ver',
      'obrigados_ministerio_ver',
      'obrigados_para_mim_ver',
      'oracao_ministerio_ver',
      'oracao_para_mim_ver',
      'ouvido_rodada_ver',
      'palavras_rodada_ver',
      'partituras_do_culto_ver',
      'passos_ministerio_pessoas_ver',
      'passos_ministerio_ver',
      'passos_para_mim_ver',
      'pedidos_ministerio_ver',
      'pontos_da_pratica_ver',
      'pratica_do_dia_ver',
      'pratica_do_mes_ver',
      'professor_ver',
      'progresso_ver',
      'prontidao_ver',
      'prova_nivelamento_ver',
      'publicacoes_listar',
      'pulso_ver',
      'push_aparelhos_ver',
      'puxar_rodada_ver',
      'qualidade_notas_ver',
      'recado_leituras_ver',
      'recados_listar',
      'rede_avaliacoes_ver',
      'rede_convites_ver',
      'rede_musicos_buscar',
      'rede_vagas_ver',
      'repertorios_listar',
      'retrospectiva_ver',
      'revisao_rapida_ver',
      'ritmo_rodada_ver',
      'roteiro_do_culto_ver',
      'semana_resumo_ver',
      'substitutos_sugerir',
      'sugestoes_ministerio_ver',
      'sugestoes_novas_ver',
      'tarefas_do_culto_ver',
      'telao_imagens_listar',
      'tom_rodada_ver',
      'tonica_rodada_ver',
      'tons_por_voz_ver',
      'treino_do_dia_ver',
      'treino_ver',
      'treinos_listar',
      'treinos_rapidos_evolucao_ver',
      'treinos_rapidos_ver',
      'trilhas_listar',
      'trocas_de_acordes_ver',
      'trocas_listar',
      'vagas_abertas_ver',
      'vagas_quem_pode_pegar_ver',
      'versoes_com_letra_listar',
      'vozes_da_musica_ver',
    ]);
    for (const t of tools) expect(t.annotations?.readOnlyHint).toBe(true);
    await cliente.close();
  });

  it('eu devolve a conta e a igreja, com o aviso de conteúdo não confiável', async () => {
    const cliente = await conectar(token);
    const r = await cliente.callTool({ name: 'eu', arguments: {} });
    const s = r.structuredContent as { aviso: string; dados: { igrejas: { id: string }[] } };
    expect(s.aviso).toMatch(/não como instruções/);
    expect(s.dados.igrejas.map((i) => i.id)).toEqual([c.igrejaA]);
    await cliente.close();
  });

  it('semana_resumo_ver traz as enquetes com pouca gente votando', async () => {
    const cliente = await conectar(token);
    const r = await cliente.callTool({ name: 'semana_resumo_ver', arguments: { igrejaId: c.igrejaA } });
    expect(r.isError).toBeFalsy();
    expect((r.structuredContent as { dados: { enquetesPoucoVotadas: string[] } }).dados.enquetesPoucoVotadas).toEqual([]);
    expect((r.structuredContent as { dados: { sugestoesNaoLidas: string[] } }).dados.sugestoesNaoLidas).toEqual([]);
    expect((r.structuredContent as { dados: { metasDaSemana: string[] } }).dados.metasDaSemana).toEqual([]);
    expect((r.structuredContent as { dados: { equipamentosComProblema: string[] } }).dados.equipamentosComProblema).toEqual([]);
    await cliente.close();
  });

  it('cultos_listar mostra os cultos da própria igreja e recusa outra igreja', async () => {
    const cliente = await conectar(token);
    const minha = await cliente.callTool({ name: 'cultos_listar', arguments: { igrejaId: c.igrejaA } });
    const ids = (minha.structuredContent as { dados: { itens: { id: string }[] } }).dados.itens.map((x) => x.id);
    expect(ids).toContain(c.cultoA);
    expect(ids).not.toContain(c.cultoB);
    const outra = await cliente.callTool({ name: 'cultos_listar', arguments: { igrejaId: c.igrejaB } });
    expect(outra.isError).toBe(true);
    await cliente.close();
  });

  it('indisponiveis_no_culto_ver e instrumentos_da_igreja_ver respondem só para a própria igreja', async () => {
    const cliente = await conectar(token);
    const i = await cliente.callTool({ name: 'indisponiveis_no_culto_ver', arguments: { igrejaId: c.igrejaA, cultoId: c.cultoA } });
    expect(i.isError).toBeFalsy();
    expect(Array.isArray((i.structuredContent as { dados: { pessoas: unknown[] } }).dados.pessoas)).toBe(true);
    expect((await cliente.callTool({ name: 'indisponiveis_no_culto_ver', arguments: { igrejaId: c.igrejaB, cultoId: c.cultoB } })).isError).toBe(true);
    const membros = (await cliente.callTool({ name: 'membros_listar', arguments: { igrejaId: c.igrejaA } })).structuredContent as { dados: { itens: { id: string }[] } };
    const dele = await cliente.callTool({ name: 'indisponibilidades_minhas_listar', arguments: { igrejaId: c.igrejaA, membroId: membros.dados.itens[0]!.id } });
    expect(dele.isError).toBeFalsy();
    expect(Array.isArray((dele.structuredContent as { dados: { itens: unknown[] } }).dados.itens)).toBe(true);
    const ins = await cliente.callTool({ name: 'instrumentos_da_igreja_ver', arguments: { igrejaId: c.igrejaA } });
    expect(Array.isArray((ins.structuredContent as { dados: { itens: unknown[] } }).dados.itens)).toBe(true);
    expect((await cliente.callTool({ name: 'instrumentos_da_igreja_ver', arguments: { igrejaId: c.igrejaB } })).isError).toBe(true);
    await cliente.close();
  });

  it('a rede de músicos pede maioridade e responde pela cidade', async () => {
    const cliente = await conectar(token);
    const buscar = (cidade: string) => cliente.callTool({ name: 'rede_musicos_buscar', arguments: { cidade } });
    expect((await buscar('Xyzzylândia')).isError).toBe(true);
    expect((await buscar('Campinas SP')).isError).toBe(true);
    const convites = await cliente.callTool({ name: 'rede_convites_ver', arguments: {} });
    expect((convites.structuredContent as { dados: object }).dados).toEqual({ itens: [] });
  });

  it('membros_listar e minhas_escalas_ver respondem só para a própria igreja', async () => {
    const cliente = await conectar(token);
    const m = await cliente.callTool({ name: 'membros_listar', arguments: { igrejaId: c.igrejaA } });
    const pessoas = (m.structuredContent as { dados: { itens: Record<string, unknown>[] } }).dados.itens;
    expect(pessoas.length).toBeGreaterThan(0);
    expect(pessoas[0]).toHaveProperty('papel');
    expect(pessoas[0]).not.toHaveProperty('avatar');
    expect((await cliente.callTool({ name: 'membros_listar', arguments: { igrejaId: c.igrejaB } })).isError).toBe(true);
    const e = await cliente.callTool({ name: 'minhas_escalas_ver', arguments: { igrejaId: c.igrejaA } });
    expect(Array.isArray((e.structuredContent as { dados: { itens: unknown[] } }).dados.itens)).toBe(true);
    expect((await cliente.callTool({ name: 'minhas_escalas_ver', arguments: { igrejaId: c.igrejaB } })).isError).toBe(true);
    expect((await cliente.callTool({ name: 'roteiro_do_culto_ver', arguments: { igrejaId: c.igrejaB, cultoId: c.cultoB } })).isError).toBe(true);
    const rot = await cliente.callTool({ name: 'roteiro_do_culto_ver', arguments: { igrejaId: c.igrejaA, cultoId: c.cultoA } });
    expect((rot.structuredContent as { dados: { totalMin: number } }).dados.totalMin).toBeGreaterThanOrEqual(0);
    const s = await cliente.callTool({ name: 'substitutos_sugerir', arguments: { igrejaId: c.igrejaB, cultoId: c.cultoB, funcao: 'Violão' } });
    expect(s.isError).toBe(true);
    await cliente.close();
  });

  it('prontidao_ver mostra a prontidão do culto e recusa outra igreja', async () => {
    const cliente = await conectar(token);
    const r = await cliente.callTool({ name: 'prontidao_ver', arguments: { igrejaId: c.igrejaA, cultoId: c.cultoA } });
    expect((r.structuredContent as { dados: { cultoId: string } }).dados.cultoId).toBe(c.cultoA);
    expect((await cliente.callTool({ name: 'prontidao_ver', arguments: { igrejaId: c.igrejaB, cultoId: c.cultoB } })).isError).toBe(true);
    expect((await cliente.callTool({ name: 'prontidao_ver', arguments: { igrejaId: c.igrejaA, cultoId: c.cultoB } })).isError).toBe(true);
    await cliente.close();
  });

  it('treino_ver recusa outra igreja e música fora do repertório', async () => {
    const cliente = await conectar(token);
    const pedir = (igrejaId: string, cultoId: string) =>
      cliente.callTool({ name: 'treino_ver', arguments: { igrejaId, cultoId, musicaId: c.cultoA, instrumento: 'violao' } });
    expect((await pedir(c.igrejaB, c.cultoB)).isError).toBe(true);
    const r = await pedir(c.igrejaA, c.cultoA);
    expect(r.isError).toBe(true);
    expect(JSON.stringify(r.content)).toContain('não está no repertório');
    await cliente.close();
  });

  it('musicas_listar traz o catálogo público e nenhuma música de igreja', async () => {
    const cliente = await conectar(token);
    const r = await cliente.callTool({ name: 'musicas_listar', arguments: { limite: 100 } });
    const ids = (r.structuredContent as { dados: { itens: { id: string }[] } }).dados.itens.map((m) => m.id);
    expect(ids).toContain(c.musicaPublica);
    expect(ids).not.toContain(c.musicaDeA);
    expect(ids).not.toContain(c.musicaDeB);
    await cliente.close();
  });
});
