import { createHmac, timingSafeEqual } from 'node:crypto';
import { fraseDaChegada, linhasDoRepertorio, type ItemRepertorio } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import type { EnviadorEmail, Mensagem } from '../auth/email.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { cultos, membros } from '../db/esquema/index.js';
import type { CargaPush, Push } from './push.js';
import { substitutosDoCulto } from './sugestao.js';
import { itensPorCulto } from './repertorios.js';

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

/** Monta o e-mail em texto simples. */
export function mensagemDoAviso(a: AvisoReservado, urlPublica: string, segredo: string): Mensagem {
  const l = linksDoAviso(urlPublica, segredo, a);
  const quando = dataPorExtenso(a.data);
  const onde = a.local ? `\nOnde: ${a.local}` : '';
  const chegada = fraseDaChegada(a.data, a.chegada_min);
  const paraQuemVai = `${chegada ? `\n${chegada}` : ''}${a.observacao ? `\nRecado da liderança: ${a.observacao}` : ''}`;
  const grupo = a.ministerio ? ` (${a.ministerio})` : '';
  const primeiro = a.nome.split(' ')[0];
  const chamar = comoChamar(a);
  const rodape = `\n\n—\nMyGospelBand · ${a.igreja}\nNão quer mais receber estes avisos por e-mail? ${l.parar}`;
  if (a.tipo === 'recusou') {
    return {
      para: a.email,
      assunto: `${a.quem} não pode tocar ${quando}`,
      texto: `Oi, ${primeiro}!\n\n${a.quem} avisou que não pode ir ${chamar.ao} da ${a.igreja}${grupo}.\n\nQuando: ${quando}${onde}\nFunção: ${a.funcao}\n\n`
        + (a.substitutos?.length ? `Quem está livre e toca ${a.funcao}, pelo rodízio: ${a.substitutos.join(', ')}.\n\n` : '')
        + `No app, abra ${chamar.curto.startsWith('“') ? chamar.curto : `o ${chamar.curto}`} e toque em "Achar substituto": ele mostra quem está livre e toca ${a.funcao}, pelo rodízio.\n${l.culto}${rodape}`,
    };
  }
  if (a.tipo === 'sem_resposta') {
    return {
      para: a.email,
      assunto: `Falta sua resposta: ${a.funcao}, ${quando}`,
      texto: `Oi, ${primeiro}!\n\nVocê está na escala ${chamar.do} da ${a.igreja}${grupo} e ainda não respondeu. A liderança precisa saber para se organizar.\n\n`
        + `Quando: ${quando}${onde}\nFunção: ${a.funcao}${paraQuemVai}\n\nConfirma ou avisa que não pode por este link (não precisa entrar no app):\n${l.responder}\n\n`
        + `Repertório e escala completa no app: ${l.culto}${rodape}`,
    };
  }
  if (a.tipo === 'escalado') {
    return {
      para: a.email,
      assunto: `Você está na escala: ${a.funcao}, ${quando}`,
      texto: `Oi, ${primeiro}!\n\nVocê foi escalado(a) para tocar ${chamar.no} da ${a.igreja}${grupo}.\n\nQuando: ${quando}${onde}\nFunção: ${a.funcao}${paraQuemVai}\n\n`
        + `Confirma ou avisa que não pode por este link (não precisa entrar no app):\n${l.responder}\n\n`
        + `Repertório e escala completa no app: ${l.culto}${rodape}`,
    };
  }
  return {
    para: a.email,
    assunto: `Amanhã tem ${chamar.curto}: ${a.funcao}, ${quando}`,
    texto: `Oi, ${primeiro}!\n\nLembrete: você está na escala da ${a.igreja}${grupo}.\n\nQuando: ${quando}${onde}\nFunção: ${a.funcao}${paraQuemVai}\n\n`
      + (a.repertorio?.length ? `Repertório:\n${linhasDoRepertorio(a.repertorio).join('\n')}\n\n` : '')
      + `${a.repertorio?.length ? 'Letra, cifra e escala completa' : 'Repertório e escala completa'}: ${l.culto}\n\nSe não puder mais ir, avise por aqui para a liderança se organizar:\n${l.responder}${rodape}`,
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
      if (a.tipo === 'lembrete') a.repertorio = await repertorioDoAviso(banco, a).catch(() => []);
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

/** Repertório do encontro do aviso, lido no contexto de quem recebe (achando a igreja do encontro entre as igrejas dessa pessoa). */
async function repertorioDoAviso(banco: Banco, a: AvisoReservado): Promise<ItemRepertorio[]> {
  const minhas = await comContexto(banco, { usuarioId: a.usuario_id }, (tx) =>
    tx.select({ igrejaId: membros.igrejaId }).from(membros).where(eq(membros.usuarioId, a.usuario_id)));
  for (const { igrejaId } of minhas) {
    const itens = await comContexto(banco, { usuarioId: a.usuario_id, igrejaId }, async (tx) => {
      const [c] = await tx.select({ id: cultos.id }).from(cultos).where(eq(cultos.id, a.culto_id));
      return c ? (await itensPorCulto(tx, [a.culto_id])).get(a.culto_id) ?? [] : null;
    });
    if (itens) return itens;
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
  tipo: 'mudou' | 'cancelado';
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
    const rodape = `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${l.parar}`;
    if (o.tipo === 'cancelado') {
      return {
        para: p.email,
        assunto: `Cancelado: ${chamar.curto} de ${quandoAntes}`,
        texto: `Oi, ${primeiro}!\n\nA liderança da ${o.igreja} cancelou ${chamar.no.replace(/^no /, 'o ')} de ${quandoAntes}`
          + `${o.antes.local ? ` (${o.antes.local})` : ''}, em que você ia tocar ${funcoes}.\n\nVocê não precisa ir.${rodape}`,
      };
    }
    const depois = o.depois!;
    const mudouData = new Date(depois.data).getTime() !== new Date(o.antes.data).getTime();
    const quandoDepois = dataPorExtenso(depois.data);
    const linhas = mudouData ? `Antes: ${quandoAntes}\nAgora: ${quandoDepois}` : `Quando: ${quandoDepois}`;
    const onde = depois.local !== o.antes.local
      ? `\nOnde: ${depois.local ?? 'a confirmar'}${o.antes.local ? ` (antes: ${o.antes.local})` : ''}`
      : depois.local ? `\nOnde: ${depois.local}` : '';
    return {
      para: p.email,
      assunto: mudouData ? `Mudou o horário: ${chamar.curto} agora é ${quandoDepois}` : `Mudou o local: ${chamar.curto} de ${quandoDepois}`,
      texto: `Oi, ${primeiro}!\n\nA liderança da ${o.igreja} mudou ${chamar.no.replace(/^no /, 'o ')} em que você está na escala (${funcoes}).\n\n`
        + `${linhas}${onde}\n\nSe não puder mais, avise por aqui para a liderança se organizar:\n${l.responder}\n\n`
        + `Repertório e escala completa: ${l.culto}${rodape}`,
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
  const assunto = `Recado da liderança: ${corte}${corte === resumo ? '' : '…'}`;
  return o.pessoas.map((p) => ({
    para: p.email,
    assunto,
    texto: `Oi, ${p.nome.split(' ')[0]}!\n\n${o.autor} deixou um recado no mural da ${o.igreja}:\n\n${o.texto}\n\n`
      + `Veja o mural: ${base}/recados`
      + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${linkParar(o.urlPublica, o.segredo, p.usuario_id)}`,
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
  const chamar = comoChamar(o.culto);
  const quando = dataPorExtenso(o.culto.data);
  const porPessoa = new Map<string, EscaladoAvisavel & { funcoes: string[] }>();
  for (const p of o.pessoas) {
    const atual = porPessoa.get(p.usuario_id) ?? { ...p, funcoes: [] };
    atual.funcoes.push(p.funcao);
    porPessoa.set(p.usuario_id, atual);
  }
  return [...porPessoa.values()].map((p) => {
    const l = linksDoAviso(o.urlPublica, o.segredo, { escala_id: p.escala_id, usuario_id: p.usuario_id, culto_id: o.culto.id });
    const funcoes = p.funcoes.join(' e ');
    return {
      para: p.email,
      assunto: `Falta você responder: ${funcoes}, ${quando}`,
      texto: `Oi, ${p.nome.split(' ')[0]}!\n\n${o.quemCobra} está fechando a escala ${chamar.no.replace(/^no /, 'do ')} da ${o.igreja} e ainda falta a sua resposta.\n\n`
        + `Quando: ${quando}${o.culto.local ? `\nOnde: ${o.culto.local}` : ''}\nFunção: ${funcoes}\n\n`
        + `Confirma ou avisa que não pode por este link (não precisa entrar no app):\n${l.responder}\n\n`
        + `Repertório e escala completa: ${l.culto}`
        + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${l.parar}`,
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
  const chamar = comoChamar(o.culto);
  const quando = dataPorExtenso(o.culto.data);
  const base = o.urlPublica.replace(/\/$/, '');
  const porPessoa = new Map(o.pessoas.map((p) => [p.usuario_id, p]));
  return [...porPessoa.values()].map((p) => ({
    para: p.email,
    assunto: `Repertório ${chamar.no.replace(/^no /, 'do ')}: ${quando}`,
    texto: `Oi, ${p.nome.split(' ')[0]}!\n\nO repertório ${chamar.no.replace(/^no /, 'do ')} da ${o.igreja} está pronto para ensaiar.\n\n`
      + `Quando: ${quando}${o.culto.local ? `\nOnde: ${o.culto.local}` : ''}\n\n${linhasDoRepertorio(o.repertorio).join('\n')}\n\n`
      + `Letra, cifra e treino de cada música no app: ${base}/culto/${o.culto.id}`
      + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${linkParar(o.urlPublica, o.segredo, p.usuario_id)}`,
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
  const chamar = comoChamar(o.culto);
  const quando = dataPorExtenso(o.culto.data);
  return o.pessoas.map((p) => {
    const funcoes = p.funcoes.join(' ou ');
    return {
      para: p.email,
      assunto: `Falta ${funcoes} ${chamar.no}, ${quando}. Você pode?`,
      texto: `Oi, ${p.nome.split(' ')[0]}!\n\n${o.quemChama} está fechando a escala ${chamar.no.replace(/^no /, 'do ')} da ${o.igreja} e ainda falta ${funcoes}.\n\n`
        + `Quando: ${quando}${o.culto.local ? `\nOnde: ${o.culto.local}` : ''}\n\n`
        + `Se puder, abra o app e toque em "Eu toco" no cartão "Quer tocar?": você já entra confirmado.\n${base}/?igrejaId=${o.igrejaId}`
        + `\n\n—\nMyGospelBand · ${o.igreja}\nNão quer mais receber estes avisos por e-mail? ${linkParar(o.urlPublica, o.segredo, p.usuario_id)}`,
    };
  });
}
