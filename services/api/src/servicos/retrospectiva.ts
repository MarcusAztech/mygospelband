import { montarRetrospectiva, soPublicado, type Retrospectiva } from '@mgb/contratos';
import type { Transacao } from '../db/cliente.js';
import { listarCultos } from './ministerio.js';
import { listarMinisterios } from './ministerios.js';

/** Começo do ano em Brasília (UTC−3). */
const inicioDoAno = (ano: number) => new Date(Date.UTC(ano, 0, 1, 3));

/** Retrospectiva do ano: só encontros que já aconteceram e o que foi publicado. Roda dentro de comContexto. */
export async function retrospectivaDoAno(tx: Transacao, ano: number, usuarioId: string, lideranca: boolean, agora = new Date()): Promise<Retrospectiva> {
  const fim = new Date(Math.min(inicioDoAno(ano + 1).getTime() - 1, agora.getTime()));
  const encontros = fim < inicioDoAno(ano) ? [] : (await listarCultos(tx, inicioDoAno(ano), fim)).map(soPublicado);
  const nomes = new Map((await listarMinisterios(tx)).map((m) => [m.id, m.nome]));
  return montarRetrospectiva(ano, encontros, usuarioId, nomes, lideranca);
}
