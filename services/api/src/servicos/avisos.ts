import { nosTresIdiomas, vocabulario } from '../idioma/email.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { fraseDaChegada, linhasDoRepertorio, type ItemRepertorio } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { EnviadorEmail, Mensagem } from '../auth/email.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { cultos, membros } from '../db/esquema/index.js';
import type { CargaPush, Push } from './push.js';
import { substitutosDoCulto } from './sugestao.js';
import { repertoriosParaUsuario } from './repertorios.js';

/** Fuso usado nos e-mails. As igrejas do piloto estão no horário de Brasília. */
export const FUSO_AVISOS = 'America/Sao_Paulo';

export interface AvisoReservado {
  aviso_id: string;
  tipo: 'escalado' | 'lembrete' | 'recusou' | 'sem_resposta';
  escala_id: string;
  usuario_id: string;
  email: string;
  nome: string;
  igreja: string;
  ministerio: string | null;
  culto_id: string;
  data: Date | string;
  local: string | null;
  funcao: string;
  /** Quem está na escala (no aviso "recusou", quem recusou; o e-mail vai para a liderança). */
  quem: string;
  /** Culto, ensaio ou outro evento, e o nome dado pela liderança. */
  tipo_evento?: 'culto' | 'ensaio' | 'evento';
  titulo?: string | null;
  /** Minutos antes em que a equipe chega e recado da liderança. */
  chegada_min?: number | null;
  observacao?: string | null;
  /** No aviso "recusou": quem está livre e toca a função, pelo rodízio (até 3 nomes). */
  substitutos?: string[];
  /** No lembrete da véspera: o repertório do encontro, para a pessoa chegar sabendo o que vai tocar. */
  repertorio?: ItemRepertorio[];
}

/** Como o e-mail chama o encontro: "culto", "ensaio", "evento" ou o nome entre aspas. */
export function comoChamar(a: Pick<AvisoReservado, 'tipo_evento' | 'titulo'>) {
  const tipo = a.tipo_evento ?? 'culto';
  const titulo = a.titulo?.trim();
  const palavra = tipo === 'ensaio' ? 'ensaio' : tipo === 'evento' ? 'evento' : 'culto';
  return {
    /** "ao culto", "ao ensaio “Ensaio de Natal”" */
    ao: `ao ${palavra}${titulo ? ` “${titulo}”` : ''}`,
    /** "no culto", "no ensaio “Ensaio de Natal”" */
    no: `no ${palavra}${titulo ? ` “${titulo}”` : ''}`,
    /** "do culto", "do ensaio “Ensaio de Natal”" */
    do: `do ${palavra}${titulo ? ` “${titulo}”` : ''}`,
    /** "culto", "ensaio", "“Ensaio de Natal”" */
    curto: titulo ? `“${titulo}”` : palavra,
  };
}

/** Assinatura curta dos links do e-mail (quem tem o link responde sem entrar no app). */
export function assinar(segredo: string, tipo: 'escala' | 'parar' | 'retorno', id: string): string {
  return createHmac('sha256', segredo).update(`aviso:${tipo}:${id}`).digest('base64url').slice(0, 32);
}

export function conferir(segredo: string, tipo: 'escala' | 'parar' | 'retorno', id: string, t: string | undefined): boolean {
  if (!t) return false;
  const certo = Buffer.from(assinar(segredo, tipo, id));
  const veio = Buffer.from(t);
  return certo.length === veio.length && timingSafeEqual(certo, veio);
}

export function dataPorExtenso(data: Date | string): string {
  const d = new Date(data);
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_AVISOS, weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO_AVISOS, hour: '2-digit', minute: '2-digit' }).format(d);
  return `${dia}, às ${hora}`;
}

export function linksDoAviso(urlPublica: string, segredo: string, a: Pick<AvisoReservado, 'escala_id' | 'usuario_id' | 'culto_id'>) {
  const base = urlPublica.replace(/\/$/, '');
  return {
    responder: `${base}/v1/avisos/escala/${a.escala_id}?t=${assinar(segredo, 'escala', a.escala_id)}`,
    culto: `${base}/culto/${a.culto_id}`,
    parar: `${base}/v1/avisos/parar?u=${a.usuario_id}&t=${assinar(segredo, 'parar', a.usuario_id)}`,
  };
}

/** Monta o e-mail em texto simples, nos três idiomas. */
export function mensagemDoAviso(a: AvisoReservado, urlPublica: string, segredo: string): Mensagem {
  const l = linksDoAviso(urlPublica, segredo, a);
  const grupo = a.ministerio ? ` (${a.ministerio})` : '';
  const primeiro = a.nome.split(' ')[0];
  return {
    para: a.email,
    ...nosTresIdiomas(a.usuario_id, (idioma) => {
      const { t, de, encontro, rodape } = vocabulario(idioma);
      const quando = de(dataPorExtenso(a.data));
      const chamar = encontro(a);
      const funcao = de(a.funcao);
      const oi = t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`);
      const onde = a.local ? `\n${t('Onde', 'Dónde', 'Where')}: ${a.local}` : '';
      const chegada = fraseDaChegada(a.data, a.chegada_min);
      const paraQuemVai = `${chegada ? `\n${de(`${chegada}.`).replace(/\.$/, '')}` : ''}${a.observacao ? `\n${t('Recado da liderança', 'Mensaje del liderazgo', 'Note from the leaders')}: ${a.observacao}` : ''}`;
      const ficha = `${t('Quando', 'Cuándo', 'When')}: ${quando}${onde}\n${t('Função', 'Función', 'Role')}: ${funcao}`;
      const responder = t('Confirma ou avisa que não pode por este link (não precisa entrar no app):',
        'Confirma o avisa que no puedes en este enlace (no necesitas entrar en la app):', 'Confirm or say you can\'t using this link (no need to open the app):');
      const completo = t('Repertório e escala completa no app', 'Repertorio y programación completa en la app', 'Setlist and full schedule in the app');
      const fim = rodape(a.igreja, l.parar);
      if (a.tipo === 'recusou') {
        const livres = a.substitutos?.length ? `${t(`Quem está livre e toca ${funcao}, pelo rodízio`, `Quién está libre y toca ${funcao}, por rotación`, `Free and able to play ${funcao}, by rotation`)}: ${a.substitutos.join(', ')}.\n\n` : '';
        const abra = chamar.curto.startsWith('“') ? chamar.curto : t(`o ${chamar.curto}`, `el ${chamar.curto}`, `the ${chamar.curto}`);
        return {
          assunto: t(`${a.quem} não pode tocar ${quando}`, `${a.quem} no puede tocar ${quando}`, `${a.quem} can't play ${quando}`),
          texto: `${oi}\n\n${t(`${a.quem} avisou que não pode ir ${chamar.ao} da ${a.igreja}${grupo}.`, `${a.quem} avisó que no puede ir ${chamar.ao} de ${a.igreja}${grupo}.`, `${a.quem} said they can't make it ${chamar.ao} at ${a.igreja}${grupo}.`)}\n\n${ficha}\n\n${livres}${t(
            `No app, abra ${abra} e toque em "Achar substituto": ele mostra quem está livre e toca ${funcao}, pelo rodízio.`,
            `En la app, abre ${abra} y toca "Buscar reemplazo": muestra quién está libre y toca ${funcao}, por rotación.`,
            `In the app, open ${abra} and tap "Find a substitute": it shows who is free and plays ${funcao}, by rotation.`)}\n${l.culto}${fim}`,
        };
      }
      if (a.tipo === 'sem_resposta') {
        return {
          assunto: `${t('Falta sua resposta', 'Falta tu respuesta', 'Your reply is missing')}: ${funcao}, ${quando}`,
          texto: `${oi}\n\n${t(`Você está na escala ${chamar.do} da ${a.igreja}${grupo} e ainda não respondeu. A liderança precisa saber para se organizar.`,
            `Estás en la programación ${chamar.do} de ${a.igreja}${grupo} y aún no respondiste. El liderazgo necesita saberlo para organizarse.`,
            `You're on the schedule ${chamar.do} at ${a.igreja}${grupo} and haven't replied yet. The leaders need to know so they can plan.`)}\n\n${ficha}${paraQuemVai}\n\n${responder}\n${l.responder}\n\n${completo}: ${l.culto}${fim}`,
        };
      }
      if (a.tipo === 'escalado') {
        return {
          assunto: `${t('Você está na escala', 'Estás en la programación', 'You\'re on the schedule')}: ${funcao}, ${quando}`,
          texto: `${oi}\n\n${t(`Você foi escalado(a) para tocar ${chamar.no} da ${a.igreja}${grupo}.`, `Te programaron para tocar ${chamar.no} de ${a.igreja}${grupo}.`, `You've been scheduled to play ${chamar.no} at ${a.igreja}${grupo}.`)}\n\n${ficha}${paraQuemVai}\n\n${responder}\n${l.responder}\n\n${completo}: ${l.culto}${fim}`,
        };
      }
      const musicas = a.repertorio?.length ? `${t('Repertório', 'Repertorio', 'Setlist')}:\n${linhasDoRepertorio(a.repertorio).join('\n')}\n\n` : '';
      const link = a.repertorio?.length ? t('Letra, cifra e escala completa', 'Letra, acordes y programación completa', 'Lyrics, chords and full schedule')
        : t('Repertório e escala completa', 'Repertorio y programación completa', 'Setlist and full schedule');
      return {
        assunto: `${t(`Amanhã tem ${chamar.curto}`, `Mañana: ${chamar.curto}`, `Tomorrow: ${chamar.curto}`)}: ${funcao}, ${quando}`,
        texto: `${oi}\n\n${t(`Lembrete: você está na escala da ${a.igreja}${grupo}.`, `Recordatorio: estás en la programación de ${a.igreja}${grupo}.`, `Reminder: you're on the schedule at ${a.igreja}${grupo}.`)}\n\n${ficha}${paraQuemVai}\n\n${musicas}${link}: ${l.culto}\n\n${t(
          'Se não puder mais ir, avise por aqui para a liderança se organizar:', 'Si ya no puedes ir, avisa aquí para que el liderazgo se organice:', 'If you can no longer make it, say so here so the leaders can plan:')}\n${l.responder}${fim}`,
      };
    }),
  };
}

/** Notificação curta no aparelho, com o mesmo aviso do e-mail. */
export function cargaDoAviso(a: AvisoReservado, segredo?: string): CargaPush {
  const quando = dataPorExtenso(a.data);
  const chamar = comoChamar(a);
  const etiqueta = `escala-${a.escala_id}`;
  if (a.tipo === 'recusou') {
    const quemPode = a.substitutos?.length ? ` Quem pode: ${a.substitutos.map((n) => n.split(' ')[0]).join(', ')}.` : ' Toque para achar substituto.';
    return { titulo: `${a.quem} não pode tocar`, corpo: `${a.funcao} ${chamar.no}, ${quando}.${quemPode}`, url: `/culto/${a.culto_id}`, etiqueta: `recusou-${a.escala_id}` };
  }
  // Responder sem abrir o app: os botões fazem POST no mesmo link assinado do e-mail.
  const acoes = segredo ? (['confirmado', 'recusado'] as const).map((r) => ({
    acao: r, titulo: r === 'confirmado' ? 'Vou estar lá' : 'Não posso',
    url: `/v1/avisos/escala/${a.escala_id}?t=${encodeURIComponent(assinar(segredo, 'escala', a.escala_id))}&r=${r}`,
  })) : undefined;
  if (a.tipo === 'sem_resposta') return { titulo: 'Falta sua resposta na escala', corpo: `${a.funcao} ${chamar.no}, ${quando}.`, url: '/', etiqueta, ...(acoes ? { acoes } : {}) };
  if (a.tipo === 'escalado') return { titulo: 'Você está na escala', corpo: `${a.funcao} ${chamar.no}, ${quando}. Toque para confirmar.`, url: '/', etiqueta, ...(acoes ? { acoes } : {}) };
  const chegada = fraseDaChegada(a.data, a.chegada_min);
  const musicas = a.repertorio?.length ? ` ${a.repertorio.length === 1 ? '1 música' : `${a.repertorio.length} músicas`} no repertório.` : '';
  return { titulo: `Amanhã tem ${chamar.curto}`, corpo: `${a.funcao}, ${quando}.${chegada ? ` ${chegada}.` : ''}${musicas}`, url: `/culto/${a.culto_id}`, etiqueta };
}

export interface OpcoesAvisos {
  enviador: EnviadorEmail;
  segredo: string;
  urlPublica: string;
  limite?: number;
  log?: (msg: string, erro?: unknown) => void;
  /** Também avisa no aparelho de quem ligou as notificações. */
  push?: Push;
}

/** Reserva os avisos devidos, manda um por um e anota o resultado. Devolve quantos saíram. */
export async function rodarAvisos(banco: Banco, o: OpcoesAvisos): Promise<number> {
  const r = await banco.execute<AvisoReservado & Record<string, unknown>>(
    sql`select * from mgb_avisos_reservar(${o.limite ?? 50})`);
  let enviados = 0;
  for (const a of r.rows) {
    let erro: string | null = null;
    try {
      if (a.tipo === 'recusou') a.substitutos = await substitutosParaRecusa(banco, a).catch(() => []);
      if (a.tipo === 'lembrete') a.repertorio = await repertoriosParaUsuario(banco, a.usuario_id, [a.culto_id]).then((m) => m.get(a.culto_id) ?? []).catch(() => []);
      await o.enviador.enviar(mensagemDoAviso(a, o.urlPublica, o.segredo));
      enviados++;
      // Push é extra: se falhar, o e-mail já saiu.
      if (o.push) await o.push.avisar([a.usuario_id], cargaDoAviso(a, o.segredo)).catch((e: unknown) => o.log?.(`push do aviso ${a.aviso_id} falhou`, e));
    } catch (e) {
      erro = e instanceof Error ? e.message : String(e);
      o.log?.(`aviso ${a.aviso_id} falhou`, e);
    }
    await banco.execute(sql`select mgb_avisos_resultado(${a.aviso_id}, ${erro})`);
  }
  return enviados;
}

/**
 * Para o aviso "recusou": até 3 pessoas livres que tocam a função, no contexto de quem recebe (a liderança),
 * achando a igreja do encontro entre as igrejas dessa pessoa.
 */
async function substitutosParaRecusa(banco: Banco, a: AvisoReservado): Promise<string[]> {
  const minhas = await comContexto(banco, { usuarioId: a.usuario_id }, (tx) =>
    tx.select({ igrejaId: membros.igrejaId }).from(membros).where(eq(membros.usuarioId, a.usuario_id)));
  for (const { igrejaId } of minhas) {
    const nomes = await comContexto(banco, { usuarioId: a.usuario_id, igrejaId }, async (tx) => {
      const [c] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, a.culto_id));
      if (!c) return null;
      return ((await substitutosDoCulto(tx, a.culto_id, a.funcao)) ?? []).slice(0, 3).map((x) => x.nome);
    });
    if (nomes) return nomes;
  }
  return [];
}

/** Roda os avisos a cada minuto, sem sobrepor uma rodada na outra. Devolve a função que para. */
export function iniciarAvisos(
  banco: Banco, o: OpcoesAvisos, intervaloMs = 60_000,
  outras: ((banco: Banco, o: OpcoesAvisos) => Promise<unknown>)[] = [],
): () => void {
  let rodando = false;
  const passo = async () => {
    if (rodando) return;
    rodando = true;
    try {
      await rodarAvisos(banco, o);
      for (const rodar of outras) await rodar(banco, o);
    } catch (e) { o.log?.('rodada de avisos falhou', e); } finally { rodando = false; }
  };
  const t = setInterval(() => void passo(), intervaloMs);
  t.unref?.();
  return () => clearInterval(t);
}

/** Quem está na escala de um culto que mudou ou foi cancelado (e quer receber e-mail). */
export interface EscaladoAvisavel {
  escala_id: string;
  usuario_id: string;
  email: string;
  nome: string;
  funcao: string;
}

/**
 * E-mail na hora em que a liderança muda a data/local ou cancela. Uma mensagem por pessoa,
 * juntando as funções dela no mesmo culto.
 */
export function mensagensDeMudanca(o: {
  tipo: 'mudou' | 'cancelado' | 'voltou';
  igreja: string;
  culto: { id: string; tipo_evento: 'culto' | 'ensaio' | 'evento'; titulo: string | null };
  antes: { data: Date | string; local: string | null };
  depois?: { data: Date | string; local: string | null };
  pessoas: EscaladoAvisavel[];
  urlPublica: string;
  segredo: string;
}): Mensagem[] {
  const chamar = comoChamar(o.culto);
  const porPessoa = new Map<string, EscaladoAvisavel & { funcoes: string[] }>();
  for (const p of o.pessoas) {
    const atual = porPessoa.get(p.usuario_id) ?? { ...p, funcoes: [] };
    atual.funcoes.push(p.funcao);
    porPessoa.set(p.usuario_id, atual);
  }
  const quandoAntes = dataPorExtenso(o.antes.data);
  return [...porPessoa.values()].map((p) => {
    const l = linksDoAviso(o.urlPublica, o.segredo, { escala_id: p.escala_id, usuario_id: p.usuario_id, culto_id: o.culto.id });
    const primeiro = p.nome.split(' ')[0];
    const funcoes = p.funcoes.join(' e ');
    return {
      para: p.email,
      ...nosTresIdiomas(p.usuario_id, (idioma) => {
        const { t, de, encontro, rodape } = vocabulario(idioma);
        const chamada = encontro(o.culto);
        const funcoesDe = p.funcoes.map(de).join(t(' e ', ' y ', ' and '));
        const antes = de(quandoAntes);
        const oi = t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`);
        const fim = rodape(o.igreja, l.parar);
        const avise = t('Se não puder mais, avise por aqui para a liderança se organizar:', 'Si ya no puedes, avisa aquí para que el liderazgo se organice:', 'If you can no longer make it, say so here so the leaders can plan:');
        const completo = t('Repertório e escala completa', 'Repertorio y programación completa', 'Setlist and full schedule');
        if (o.tipo === 'cancelado') {
          const onde = o.antes.local ? ` (${o.antes.local})` : '';
          return {
            assunto: `${t('Cancelado', 'Cancelado', 'Canceled')}: ${chamada.curto} ${t('de', 'del', 'on')} ${antes}`,
            texto: `${oi}\n\n${t(`A liderança da ${o.igreja} cancelou ${chamada.o} de ${antes}${onde}, em que você ia tocar ${funcoesDe}.\n\nVocê não precisa ir.`,
              `El liderazgo de ${o.igreja} canceló ${chamada.o} del ${antes}${onde}, en el que ibas a tocar ${funcoesDe}.\n\nNo necesitas ir.`,
              `The leaders of ${o.igreja} canceled ${chamada.o} on ${antes}${onde}, where you were going to play ${funcoesDe}.\n\nYou don't need to go.`)}${fim}`,
          };
        }
        if (o.tipo === 'voltou') {
          const onde = o.antes.local ? ` (${o.antes.local})` : '';
          return {
            assunto: t(`Voltou: ${chamada.curto} de ${antes} não foi cancelado`, `Se mantiene: ${chamada.curto} del ${antes} no se canceló`, `Back on: ${chamada.curto} on ${antes} is not canceled`),
            texto: `${oi}\n\n${t(`A liderança da ${o.igreja} desfez o cancelamento ${chamada.do} de ${antes}${onde}. Você continua na escala (${funcoesDe}).`,
              `El liderazgo de ${o.igreja} deshizo la cancelación ${chamada.do} del ${antes}${onde}. Sigues en la programación (${funcoesDe}).`,
              `The leaders of ${o.igreja} undid the cancellation ${chamada.do} on ${antes}${onde}. You're still on the schedule (${funcoesDe}).`)}\n\n${avise}\n${l.responder}\n\n${completo}: ${l.culto}${fim}`,
          };
        }
        const depois = o.depois!;
        const mudouData = new Date(depois.data).getTime() !== new Date(o.antes.data).getTime();
        const agora = de(dataPorExtenso(depois.data));
        const linhas = mudouData ? `${t('Antes', 'Antes', 'Before')}: ${antes}\n${t('Agora', 'Ahora', 'Now')}: ${agora}` : `${t('Quando', 'Cuándo', 'When')}: ${agora}`;
        const rotulo = t('Onde', 'Dónde', 'Where');
        const onde = depois.local !== o.antes.local
          ? `\n${rotulo}: ${depois.local ?? t('a confirmar', 'por confirmar', 'to be confirmed')}${o.antes.local ? ` (${t('antes', 'antes', 'before')}: ${o.antes.local})` : ''}`
          : depois.local ? `\n${rotulo}: ${depois.local}` : '';
        return {
          assunto: mudouData ? t(`Mudou o horário: ${chamada.curto} agora é ${agora}`, `Cambió el horario: ${chamada.curto} ahora es ${agora}`, `New time: ${chamada.curto} is now ${agora}`)
            : t(`Mudou o local: ${chamada.curto} de ${agora}`, `Cambió el lugar: ${chamada.curto} del ${agora}`, `New place: ${chamada.curto} on ${agora}`),
          texto: `${oi}\n\n${t(`A liderança da ${o.igreja} mudou ${chamada.o} em que você está na escala (${funcoesDe}).`,
            `El liderazgo de ${o.igreja} cambió ${chamada.o} en el que estás programado (${funcoesDe}).`,
            `The leaders of ${o.igreja} changed ${chamada.o} you're scheduled for (${funcoesDe}).`)}\n\n${linhas}${onde}\n\n${avise}\n${l.responder}\n\n${completo}: ${l.culto}${fim}`,
        };
      }),
    };
  });
}

/** Link para parar os avisos por e-mail, assinado, sem login. */
export function linkParar(urlPublica: string, segredo: string, usuarioId: string): string {
  return `${urlPublica.replace(/\/$/, '')}/v1/avisos/parar?u=${usuarioId}&t=${assinar(segredo, 'parar', usuarioId)}`;
}

/** Um e-mail por pessoa com o recado da liderança. */
export function mensagensDoRecado(o: {
  igreja: string;
  autor: string;
  texto: string;
  pessoas: { usuario_id: string; email: string; nome: string }[];
  urlPublica: string;
  segredo: string;
}): Mensagem[] {
  const base = o.urlPublica.replace(/\/$/, '');
  const resumo = o.texto.replace(/\s+/g, ' ').trim();
  const corte = resumo.length > 60 ? resumo.slice(0, 58).replace(/\s+\S*$/, '').replace(/[,.;:]$/, '') : resumo;
  const trecho = `${corte}${corte === resumo ? '' : '…'}`;
  return o.pessoas.map((p) => ({
    para: p.email,
    ...nosTresIdiomas(p.usuario_id, (idioma) => {
      const { t, rodape } = vocabulario(idioma);
      const primeiro = p.nome.split(' ')[0];
      return {
        assunto: `${t('Recado da liderança', 'Aviso del liderazgo', 'Notice from the leaders')}: ${trecho}`,
        texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`${o.autor} deixou um recado no mural da ${o.igreja}:`, `${o.autor} dejó un aviso en el tablón de ${o.igreja}:`, `${o.autor} posted a notice on the ${o.igreja} board:`)}\n\n${o.texto}\n\n`
          + `${t('Veja o mural', 'Ver el tablón', 'See the board')}: ${base}/recados`
          + rodape(o.igreja, linkParar(o.urlPublica, o.segredo, p.usuario_id)),
      };
    }),
  }));
}

/**
 * A liderança cobra quem ainda não respondeu a escala. Um e-mail por pessoa, juntando as funções,
 * com o link de responder sem entrar no app.
 */
export function mensagensDeCobranca(o: {
  igreja: string;
  quemCobra: string;
  culto: { id: string; data: Date | string; local: string | null; tipo_evento: 'culto' | 'ensaio' | 'evento'; titulo: string | null };
  pessoas: EscaladoAvisavel[];
  urlPublica: string;
  segredo: string;
}): Mensagem[] {
  const quando = dataPorExtenso(o.culto.data);
  const porPessoa = new Map<string, EscaladoAvisavel & { funcoes: string[] }>();
  for (const p of o.pessoas) {
    const atual = porPessoa.get(p.usuario_id) ?? { ...p, funcoes: [] };
    atual.funcoes.push(p.funcao);
    porPessoa.set(p.usuario_id, atual);
  }
  return [...porPessoa.values()].map((p) => {
    const l = linksDoAviso(o.urlPublica, o.segredo, { escala_id: p.escala_id, usuario_id: p.usuario_id, culto_id: o.culto.id });
    return {
      para: p.email,
      ...nosTresIdiomas(p.usuario_id, (idioma) => {
        const { t, de, encontro, rodape } = vocabulario(idioma);
        const funcoes = p.funcoes.map(de).join(t(' e ', ' y ', ' and '));
        const dia = de(quando);
        const primeiro = p.nome.split(' ')[0];
        return {
          assunto: `${t('Falta você responder', 'Falta tu respuesta', 'Your reply is missing')}: ${funcoes}, ${dia}`,
          texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`${o.quemCobra} está fechando a escala ${encontro(o.culto).do} da ${o.igreja} e ainda falta a sua resposta.`,
            `${o.quemCobra} está cerrando la programación ${encontro(o.culto).do} de ${o.igreja} y aún falta tu respuesta.`,
            `${o.quemCobra} is closing the schedule ${encontro(o.culto).do} at ${o.igreja} and your reply is still missing.`)}\n\n`
            + `${t('Quando', 'Cuándo', 'When')}: ${dia}${o.culto.local ? `\n${t('Onde', 'Dónde', 'Where')}: ${o.culto.local}` : ''}\n${t('Função', 'Función', 'Role')}: ${funcoes}\n\n`
            + `${t('Confirma ou avisa que não pode por este link (não precisa entrar no app):', 'Confirma o avisa que no puedes en este enlace (no necesitas entrar en la app):', 'Confirm or say you can\'t using this link (no need to open the app):')}\n${l.responder}\n\n`
            + `${t('Repertório e escala completa', 'Repertorio y programación completa', 'Setlist and full schedule')}: ${l.culto}`
            + rodape(o.igreja, l.parar),
        };
      }),
    };
  });
}

/** A liderança avisa a escala de que o repertório está pronto (ou mudou). Um e-mail por pessoa. */
export function mensagensDoRepertorio(o: {
  igreja: string;
  culto: { id: string; data: Date | string; local: string | null; tipo_evento: 'culto' | 'ensaio' | 'evento'; titulo: string | null };
  repertorio: ItemRepertorio[];
  pessoas: { usuario_id: string; email: string; nome: string }[];
  urlPublica: string;
  segredo: string;
}): Mensagem[] {
  const quando = dataPorExtenso(o.culto.data);
  const base = o.urlPublica.replace(/\/$/, '');
  const porPessoa = new Map(o.pessoas.map((p) => [p.usuario_id, p]));
  return [...porPessoa.values()].map((p) => ({
    para: p.email,
    ...nosTresIdiomas(p.usuario_id, (idioma) => {
      const { t, de, encontro, rodape } = vocabulario(idioma);
      const dia = de(quando);
      const chamada = encontro(o.culto);
      const primeiro = p.nome.split(' ')[0];
      return {
        assunto: `${t('Repertório', 'Repertorio', 'Setlist')} ${chamada.do}: ${dia}`,
        texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`O repertório ${chamada.do} da ${o.igreja} está pronto para ensaiar.`, `El repertorio ${chamada.do} de ${o.igreja} está listo para ensayar.`, `The setlist ${chamada.do} at ${o.igreja} is ready to rehearse.`)}\n\n`
          + `${t('Quando', 'Cuándo', 'When')}: ${dia}${o.culto.local ? `\n${t('Onde', 'Dónde', 'Where')}: ${o.culto.local}` : ''}\n\n${linhasDoRepertorio(o.repertorio).join('\n')}\n\n`
          + `${t('Letra, cifra e treino de cada música no app', 'Letra, acordes y práctica de cada canción en la app', 'Lyrics, chords and practice for each song in the app')}: ${base}/culto/${o.culto.id}`
          + rodape(o.igreja, linkParar(o.urlPublica, o.segredo, p.usuario_id)),
      };
    }),
  }));
}

/** A liderança chama quem pode pegar uma vaga que falta. Um e-mail por pessoa, com as funções que ela toca. */
export function mensagensDeVagaAberta(o: {
  igreja: string;
  quemChama: string;
  culto: { id: string; data: Date | string; local: string | null; tipo_evento: 'culto' | 'ensaio' | 'evento'; titulo: string | null };
  igrejaId: string;
  pessoas: { usuario_id: string; email: string; nome: string; funcoes: string[] }[];
  urlPublica: string;
  segredo: string;
}): Mensagem[] {
  const base = o.urlPublica.replace(/\/$/, '');
  const quando = dataPorExtenso(o.culto.data);
  return o.pessoas.map((p) => ({
    para: p.email,
    ...nosTresIdiomas(p.usuario_id, (idioma) => {
      const { t, de, encontro, rodape } = vocabulario(idioma);
      const funcoes = p.funcoes.map(de).join(t(' ou ', ' o ', ' or '));
      const dia = de(quando);
      const chamada = encontro(o.culto);
      const primeiro = p.nome.split(' ')[0];
      return {
        assunto: t(`Falta ${funcoes} ${chamada.no}, ${dia}. Você pode?`, `Falta ${funcoes} ${chamada.no}, ${dia}. ¿Puedes?`, `${funcoes} needed ${chamada.no}, ${dia}. Can you?`),
        texto: `${t(`Oi, ${primeiro}!`, `¡Hola, ${primeiro}!`, `Hi, ${primeiro}!`)}\n\n${t(`${o.quemChama} está fechando a escala ${chamada.do} da ${o.igreja} e ainda falta ${funcoes}.`,
          `${o.quemChama} está cerrando la programación ${chamada.do} de ${o.igreja} y aún falta ${funcoes}.`,
          `${o.quemChama} is closing the schedule ${chamada.do} at ${o.igreja} and still needs ${funcoes}.`)}\n\n`
          + `${t('Quando', 'Cuándo', 'When')}: ${dia}${o.culto.local ? `\n${t('Onde', 'Dónde', 'Where')}: ${o.culto.local}` : ''}\n\n`
          + `${t('Se puder, abra o app e toque em "Eu toco" no cartão "Quer tocar?": você já entra confirmado.', 'Si puedes, abre la app y toca "Yo toco" en la tarjeta "¿Quieres tocar?": entras ya confirmado.', 'If you can, open the app and tap "I\'ll play" on the "Want to play?" card: you\'re confirmed right away.')}\n${base}/?igrejaId=${o.igrejaId}`
          + rodape(o.igreja, linkParar(o.urlPublica, o.segredo, p.usuario_id)),
      };
    }),
  }));
}
