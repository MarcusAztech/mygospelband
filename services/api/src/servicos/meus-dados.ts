import { sql } from 'drizzle-orm';
import type { MeusDados } from '@mgb/contratos';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { avaliacoesDaPessoa } from './rede.js';

/**
 * "Baixar todos os meus dados" (LGPD, art. 18): o que a pessoa cadastrou ou fez no app, em JSON.
 * Lista fechada de propósito: só linhas da própria pessoa (autora, dona ou membro dela mesma),
 * nunca anotações da liderança sobre ela, dados de outras pessoas, sessões, chaves de notificação ou tokens.
 * Tabela nova com dado da pessoa entra aqui e na página de privacidade.
 */

/** Tabelas sem igreja: a política de cada uma já filtra pela pessoa logada. */
const DA_PESSOA: [nome: string, tabela: string, coluna: string][] = [
  ['perfisMusicais', 'perfis_musicais', 'usuario_id'],
  ['nivelamentos', 'nivelamentos', 'usuario_id'],
  ['progressoAulas', 'progresso_aulas', 'usuario_id'],
  ['praticas', 'praticas', 'usuario_id'],
  ['trocasDeAcordes', 'trocas_acordes', 'usuario_id'],
  ['metasDePratica', 'metas_pratica', 'usuario_id'],
  ['anotacoesDeAula', 'anotacoes_aula', 'usuario_id'],
  ['lembretesDeAula', 'avisos_aula', 'usuario_id'],
  ['perguntasAoProfessor', 'professor_usos', 'usuario_id'],
  ['planoIndividual', 'assinaturas_pessoais', 'usuario_id'],
  ['autorizacaoDoResponsavel', 'consentimentos', 'menor_id'],
  ['redePerfil', 'rede_perfis', 'usuario_id'],
  ['redeConvitesFeitos', 'rede_convites', 'de_id'],
  ['redeConvitesRecebidos', 'rede_convites', 'para_id'],
  ['redeMensagens', 'rede_mensagens', 'autor_id'],
  ['redeVagas', 'rede_vagas', 'autor_id'],
  ['redeBloqueios', 'rede_bloqueios', 'usuario_id'],
];

/** Tabelas da igreja: rodam no contexto de cada igreja da pessoa. `membro` = as linhas de membros dela. */
const DA_IGREJA: [nome: string, tabela: string, coluna: string, por: 'usuario' | 'membro'][] = [
  ['participacao', 'membros', 'usuario_id', 'usuario'],
  ['ministerios', 'ministerio_membros', 'membro_id', 'membro'],
  ['escalas', 'escalas', 'membro_id', 'membro'],
  ['equipesFixas', 'escalas_fixas', 'membro_id', 'membro'],
  ['diasQueNaoPosso', 'indisponibilidades', 'membro_id', 'membro'],
  ['respostasDeDisponibilidade', 'respostas_disponibilidade', 'membro_id', 'membro'],
  ['preparoNasMusicas', 'preparos', 'membro_id', 'membro'],
  ['musicasSugeridas', 'sugestoes_musica', 'membro_id', 'membro'],
  ['aulasIndicadasParaMim', 'aulas_indicadas', 'membro_id', 'membro'],
  ['pedidosAoMinisterio', 'pedidos_ministerio', 'membro_id', 'membro'],
  ['sessoesDePratica', 'sessoes_pratica', 'usuario_id', 'usuario'],
  ['tentativas', 'tentativas', 'usuario_id', 'usuario'],
  ['treinosDeMusica', 'treinos_musica', 'usuario_id', 'usuario'],
  ['anotacoesDeMusica', 'anotacoes_musica', 'usuario_id', 'usuario'],
  ['comoFoiOEncontro', 'culto_retornos', 'usuario_id', 'usuario'],
  ['mensagensNaConversa', 'conversa_mensagens', 'autor_id', 'usuario'],
  ['reacoesNaConversa', 'conversa_reacoes', 'usuario_id', 'usuario'],
  ['votosEmEnquetes', 'conversa_votos', 'usuario_id', 'usuario'],
  ['mensagensSalvas', 'conversa_salvas', 'usuario_id', 'usuario'],
  ['denunciasQueFiz', 'conversa_denuncias', 'denunciante_id', 'usuario'],
  ['recadosQueEscrevi', 'recados', 'autor_id', 'usuario'],
  ['reacoesEmRecados', 'recados_reacoes', 'usuario_id', 'usuario'],
  ['recadosLidos', 'recados_lidos', 'usuario_id', 'usuario'],
  ['pedidosDeOracao', 'pedidos_oracao', 'autor_id', 'usuario'],
  ['oreiPor', 'oracoes_feitas', 'usuario_id', 'usuario'],
  ['obrigadosQueDei', 'ministerio_obrigados', 'de_id', 'usuario'],
  ['obrigadosQueRecebi', 'ministerio_obrigados', 'para_id', 'usuario'],
  ['comprasQuePedi', 'ministerio_compras', 'pedido_por', 'usuario'],
  ['sugestoesAoMinisterio', 'ministerio_sugestoes', 'autor_id', 'usuario'],
  ['passosFeitos', 'ministerio_passos_feitos', 'usuario_id', 'usuario'],
  ['tarefasComigo', 'tarefas_culto', 'responsavel_id', 'usuario'],
  ['pedidosDeDisponibilidade', 'pedidos_disponibilidade', 'autor_id', 'usuario'],
  ['musicasPublicadasNaComunidade', 'publicacoes', 'usuario_id', 'usuario'],
];

async function linhas(tx: Transacao, tabela: string, coluna: string, ids: string[]): Promise<unknown[]> {
  if (ids.length === 0) return [];
  const lista = sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `);
  const { rows } = await tx.execute<{ l: unknown }>(
    sql`select to_jsonb(t) as l from ${sql.identifier(tabela)} t where t.${sql.identifier(coluna)} in (${lista}) order by 1`);
  return rows.map((r) => r.l);
}


export async function meusDados(banco: Banco, usuarioId: string): Promise<MeusDados> {
  const { conta, pessoal, avaliacoes, igrejas } = await comContexto(banco, { usuarioId }, async (tx) => {
    const { rows: [u] } = await tx.execute<{ u: Record<string, unknown> }>(
      sql`select to_jsonb(u) - 'agenda_versao' as u from usuarios u where u.id = ${usuarioId}`);
    const pessoal: Record<string, unknown[]> = {};
    for (const [nome, tabela, coluna] of DA_PESSOA) pessoal[nome] = await linhas(tx, tabela, coluna, [usuarioId]);
    const { rows: igrejas } = await tx.execute<{ id: string; nome: string }>(
      sql`select i.id, i.nome from membros m join igrejas i on i.id = m.igreja_id where m.usuario_id = ${usuarioId} order by i.nome`);
    return { conta: u!.u, pessoal, avaliacoes: await avaliacoesDaPessoa(tx, usuarioId), igrejas };
  });

  const porIgreja = [];
  for (const igreja of igrejas) {
    const dados = await comContexto(banco, { usuarioId, igrejaId: igreja.id }, async (tx) => {
      const { rows } = await tx.execute<{ id: string }>(
        sql`select id from membros where usuario_id = ${usuarioId} and igreja_id = ${igreja.id}`);
      const membro = rows.map((r) => r.id);
      const d: Record<string, unknown[]> = {};
      for (const [nome, tabela, coluna, por] of DA_IGREJA) d[nome] = await linhas(tx, tabela, coluna, por === 'membro' ? membro : [usuarioId]);
      return d;
    });
    porIgreja.push({ ...igreja, dados });
  }

  return {
    geradoEm: new Date().toISOString(),
    explicacao: 'Tudo o que você cadastrou ou fez no MyGospelBand, separado entre o que é só seu e o que fica em cada igreja. Datas em UTC.',
    conta, pessoal, avaliacoesSobreMim: avaliacoes, igrejas: porIgreja,
  };
}
