import type { Instrumento, ListaTrocas } from '@mgb/contratos';
import { and, asc, eq, gt, isNotNull } from 'drizzle-orm';
import type { Mensagem } from '../auth/email.js';
import type { Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, usuarios } from '../db/esquema/index.js';
import { comoChamar, dataPorExtenso, linkParar } from './avisos.js';
import { instrumentoDaFuncao } from './sugestao.js';

/** Vagas oferecidas em cultos futuros da igreja. Roda dentro de comContexto. */
export async function listarTrocas(tx: Transacao, usuarioId: string, agora = new Date()): Promise<ListaTrocas['itens']> {
  const [eu] = await tx.select({ instrumentos: membros.instrumentos }).from(membros).where(eq(membros.usuarioId, usuarioId));
  const meus = new Set<Instrumento>((eu?.instrumentos ?? []) as Instrumento[]);
  const linhas = await tx.select({
    escalaId: escalas.id, cultoId: cultos.id, data: cultos.data, tipo: cultos.tipo, titulo: cultos.titulo, local: cultos.local,
    funcao: escalas.funcao, tom: escalas.tom, nome: usuarios.nome, avatar: usuarios.avatar, usuarioId: usuarios.id,
    recado: escalas.trocaRecado, pedidaEm: escalas.trocaPedidaEm,
  }).from(escalas)
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(and(isNotNull(escalas.trocaPedidaEm), gt(cultos.data, agora)))
    .orderBy(asc(cultos.data));
  return linhas.map((l) => {
    const instrumento = instrumentoDaFuncao(l.funcao);
    return {
      escalaId: l.escalaId, cultoId: l.cultoId, data: l.data.toISOString(), tipo: l.tipo, titulo: l.titulo, local: l.local,
      funcao: l.funcao, tom: l.tom, quem: { nome: l.nome, avatar: l.avatar }, recado: l.recado, pedidaEm: l.pedidaEm!.toISOString(),
      minha: l.usuarioId === usuarioId,
      possoAssumir: l.usuarioId !== usuarioId && (!instrumento || meus.has(instrumento)),
    };
  });
}

type Culto = { id: string; data: Date; local: string | null; tipo_evento: 'culto' | 'ensaio' | 'evento'; titulo: string | null };
type Pessoa = { usuario_id: string; email: string; nome: string };

/** E-mail para quem pode assumir a vaga oferecida. */
export function mensagensDePedidoDeTroca(o: {
  igreja: string; culto: Culto; funcao: string; quem: string; recado: string | null; pessoas: Pessoa[]; urlPublica: string; segredo: string;
}): Mensagem[] {
  const base = o.urlPublica.replace(/\/$/, '');
  const chamar = comoChamar(o.culto);
  const quando = dataPorExtenso(o.culto.data);
  return o.pessoas.map((p) => ({
    para: p.email,
    assunto: `Precisa de ${o.funcao} ${chamar.no} de ${quando}`,
    texto: `Oi, ${p.nome.split(' ')[0]}!\n\n${o.quem} não pode tocar ${o.funcao} ${chamar.no} de ${quando}`
      + `${o.culto.local ? ` (${o.culto.local})` : ''} e ofereceu a vaga.`
      + `${o.recado ? `\n\nRecado: “${o.recado}”` : ''}`
      + `\n\nSe você pode, assuma pelo app: ${base}/trocas\nQuem assumir primeiro fica com a vaga.`
      + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${linkParar(o.urlPublica, o.segredo, p.usuario_id)}`,
  }));
}

/** E-mail para quem pediu a troca: alguém assumiu. */
export function mensagemDeTrocaAssumida(o: {
  igreja: string; culto: Culto; funcao: string; quemAssumiu: string; para: Pessoa; urlPublica: string; segredo: string;
}): Mensagem {
  const chamar = comoChamar(o.culto);
  const quando = dataPorExtenso(o.culto.data);
  return {
    para: o.para.email,
    assunto: `${o.quemAssumiu.split(' ')[0]} assumiu seu lugar ${chamar.no} de ${quando}`,
    texto: `Oi, ${o.para.nome.split(' ')[0]}!\n\n${o.quemAssumiu} assumiu ${o.funcao} ${chamar.no} de ${quando}. Você está liberado.`
      + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${linkParar(o.urlPublica, o.segredo, o.para.usuario_id)}`,
  };
}
