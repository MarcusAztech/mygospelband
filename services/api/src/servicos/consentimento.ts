import { IDADE_SEM_RESPONSAVEL, idadeEm, type SituacaoProfessor } from '@mgb/contratos';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { diaLocal } from '../conteudo/dia.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { consentimentos, usuarios } from '../db/esquema/index.js';

export interface Acesso { acesso: SituacaoProfessor['acesso']; menor: boolean }

/** Lê sempre na hora: quem faz 16 anos passa a usar sozinho, e a autorização retirada para de valer na pergunta seguinte. */
export async function acessoAoProfessor(banco: Banco, usuarioId: string): Promise<Acesso> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const [pessoa] = await tx.select({ nascimento: usuarios.nascimento }).from(usuarios).where(eq(usuarios.id, usuarioId));
    if (!pessoa?.nascimento) return { acesso: 'falta_idade', menor: false };
    if (idadeEm(pessoa.nascimento, diaLocal(new Date())) >= IDADE_SEM_RESPONSAVEL) return { acesso: 'liberado', menor: false };
    const [vale] = await tx.select({ id: consentimentos.id }).from(consentimentos)
      .where(and(eq(consentimentos.menorId, usuarioId), isNotNull(consentimentos.aceitoEm), isNull(consentimentos.retiradoEm)));
    return { acesso: vale ? 'liberado' : 'falta_responsavel', menor: true };
  });
}

/** Só vale na primeira vez: senão bastaria trocar a data para dispensar o responsável. Falso = já tinha data. */
export async function informarNascimento(banco: Banco, usuarioId: string, nascimento: string): Promise<boolean> {
  const eMenor = idadeEm(nascimento, diaLocal(new Date())) < IDADE_SEM_RESPONSAVEL;
  const mudou = await comContexto(banco, { usuarioId }, (tx) => tx.update(usuarios).set({ nascimento, eMenor })
    .where(and(eq(usuarios.id, usuarioId), isNull(usuarios.nascimento))).returning({ id: usuarios.id }));
  return mudou.length > 0;
}

export const nascimentoPossivel = (nascimento: string) => {
  const idade = idadeEm(nascimento, diaLocal(new Date()));
  return idade >= 0 && idade <= 120;
};

const assinar = (segredo: string, usuarioId: string) =>
  createHmac('sha256', segredo).update(`responsavel:${usuarioId}`).digest('base64url').slice(0, 32);

export const caminhoDoResponsavel = (segredo: string, usuarioId: string) => `/v1/responsavel/${usuarioId}?t=${assinar(segredo, usuarioId)}`;

export function linkValido(segredo: string, usuarioId: string, t: string | undefined): boolean {
  const certo = Buffer.from(assinar(segredo, usuarioId));
  const veio = Buffer.from(t ?? '');
  return certo.length === veio.length && timingSafeEqual(certo, veio);
}

/** O que a página do responsável mostra. A assinatura do link vale como permissão só para esta pessoa. */
export async function verParaResponsavel(banco: Banco, usuarioId: string) {
  const [pessoa] = await comContexto(banco, { usuarioId }, (tx) => tx.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, usuarioId)));
  return pessoa && { nome: pessoa.nome, ...await acessoAoProfessor(banco, usuarioId) };
}

export const autorizar = (banco: Banco, usuarioId: string, nome: string, contato: string) =>
  banco.execute(sql`select mgb_consentimento_autorizar(${usuarioId}, ${nome}, ${contato})`);

export const retirar = (banco: Banco, usuarioId: string) => banco.execute(sql`select mgb_consentimento_retirar(${usuarioId})`);
