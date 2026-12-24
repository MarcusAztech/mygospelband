import { nosTresIdiomas, vocabulario } from '../idioma/email.js';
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
  const quando = dataPorExtenso(o.culto.data);
  return o.pessoas.map((p) => ({
    para: p.email,
    ...nosTresIdiomas(p.usuario_id, (idioma) => {
      const { t, de, encontro, rodape } = vocabulario(idioma);
      const funcao = de(o.funcao);
      const dia = de(quando);
      const chamada = encontro(o.culto);
      const primeiro = p.nome.split(' ')[0];
      const onde = o.culto.local ? ` (${o.culto.local})` : '';
      return {
        assunto: t(`Precisa de ${funcao} ${chamada.no} de ${dia}`, `Se necesita ${funcao} ${chamada.no} del ${dia}`, `${funcao} needed ${chamada.no} on ${dia}`),
        texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`${o.quem} não pode tocar ${funcao} ${chamada.no} de ${dia}${onde} e ofereceu a vaga.`,
          `${o.quem} no puede tocar ${funcao} ${chamada.no} del ${dia}${onde} y ofreció el puesto.`,
          `${o.quem} can't play ${funcao} ${chamada.no} on ${dia}${onde} and offered the spot.`)}`
          + `${o.recado ? `\n\n${t('Recado', 'Mensaje', 'Note')}: “${o.recado}”` : ''}`
          + `\n\n${t('Se você pode, assuma pelo app', 'Si puedes, tómalo en la app', 'If you can, take it in the app')}: ${base}/trocas\n${t('Quem assumir primeiro fica com a vaga.', 'El primero que lo tome se queda con el puesto.', 'First to take it gets the spot.')}`
          + rodape(o.igreja, linkParar(o.urlPublica, o.segredo, p.usuario_id)),
      };
    }),
  }));
}

/** E-mail para quem pediu a troca: alguém assumiu. */
export function mensagemDeTrocaAssumida(o: {
  igreja: string; culto: Culto; funcao: string; quemAssumiu: string; para: Pessoa; urlPublica: string; segredo: string;
}): Mensagem {
  const quando = dataPorExtenso(o.culto.data);
  return {
    para: o.para.email,
    ...nosTresIdiomas(o.para.usuario_id, (idioma) => {
      const { t, de, encontro, rodape } = vocabulario(idioma);
      const funcao = de(o.funcao);
      const dia = de(quando);
      const chamada = encontro(o.culto);
      const primeiro = o.para.nome.split(' ')[0];
      const quem = o.quemAssumiu.split(' ')[0];
      return {
        assunto: t(`${quem} assumiu seu lugar ${chamada.no} de ${dia}`, `${quem} tomó tu puesto ${chamada.no} del ${dia}`, `${quem} took your spot ${chamada.no} on ${dia}`),
        texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`${o.quemAssumiu} assumiu ${funcao} ${chamada.no} de ${dia}. Você está liberado.`,
          `${o.quemAssumiu} tomó ${funcao} ${chamada.no} del ${dia}. Quedas libre.`, `${o.quemAssumiu} took over ${funcao} ${chamada.no} on ${dia}. You're off the hook.`)}`
          + rodape(o.igreja, linkParar(o.urlPublica, o.segredo, o.para.usuario_id)),
      };
    }),
  };
}
