import type { Instrumento, SugestaoEscala } from '@mgb/contratos';
import { and, eq, gte, inArray, lt, lte, ne, notInArray, sql } from 'drizzle-orm';
import { fixosQueCaem } from './escala-fixa.js';
import type { Transacao } from '../db/cliente.js';
import { indisponiveisEm } from './indisponivel.js';
import { mesDe } from '@mgb/contratos';
import { encontrosPorMes, noLimite } from './limite.js';
import { cultos, escalas, membros, ministerioMembros, ministerios, usuarios } from '../db/esquema/index.js';

const FUNCAO: Record<Instrumento, string> = {
  teclado: 'Teclado', voz: 'Voz', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria', outro: 'Outro',
};

/** Vagas por formação. Sem formação conhecida: uma por instrumento que alguém toca, e duas vozes. */
const FORMACOES: Record<string, Instrumento[]> = {
  'banda completa': ['voz', 'voz', 'teclado', 'violao', 'guitarra', 'baixo', 'bateria'],
  'acústico': ['voz', 'voz', 'violao', 'teclado'],
  'voz e violão': ['voz', 'violao'],
  'coral': ['voz', 'voz', 'voz', 'voz', 'teclado'],
  'jovens': ['voz', 'voz', 'teclado', 'violao', 'guitarra', 'baixo', 'bateria'],
  'louvor infantil': ['voz', 'voz', 'violao'],
};

export interface Candidato {
  membroId: string;
  nome: string;
  avatar: string | null;
  instrumentos: Instrumento[];
  /** Escalas nos últimos 60 dias. */
  vezes: number;
  /** Data do último culto em que tocou (antes deste), ou null. */
  ultima: Date | null;
  /** "Vamos juntos" nos dois sentidos: ids de membro de quem a pessoa quer ir junto ou quem quer ir junto com ela. */
  junto?: string[];
  /** Pediu "pelo menos N vezes por mês" e ainda não chegou no mês do encontro: quantas quer e quantas tem. */
  querMais?: { min: number; tem: number };
}

/** Instrumento da função da escala ("Violão" → violao); null se a função não é de instrumento (Som, Ministro…). */
export const instrumentoDaFuncao = (funcao: string): Instrumento | null =>
  (Object.keys(FUNCAO) as Instrumento[]).find((i) => i !== 'outro' && FUNCAO[i] === funcao) ?? null;

const DIA = 86_400_000;
const dataCurta = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });

function motivo(c: Candidato): string {
  if (c.querMais) return `quer tocar pelo menos ${c.querMais.min} ${c.querMais.min === 1 ? 'vez' : 'vezes'} por mês e ${c.querMais.tem === 0 ? 'ainda não tocou' : c.querMais.tem === 1 ? 'tem 1' : `tem ${c.querMais.tem}`} neste mês`;
  if (c.vezes === 0) return c.ultima ? `não toca desde ${dataCurta(c.ultima)}` : 'ainda não tocou';
  return `${c.vezes === 1 ? 'tocou 1 vez' : `tocou ${c.vezes} vezes`} nos últimos 60 dias`;
}

/** Quem pediu mais vezes e ainda não chegou no mínimo do mês vem antes; depois quem tocou menos; empate: há mais tempo sem tocar; depois o nome. */
const ordemRodizio = (a: Candidato, b: Candidato) => Number(!!b.querMais) - Number(!!a.querMais)
  || a.vezes - b.vezes
  || (a.ultima?.getTime() ?? 0) - (b.ultima?.getTime() ?? 0)
  || a.nome.localeCompare(b.nome, 'pt-BR');

/** Vagas que faltam: as da formação menos as funções já preenchidas na escala. */
export function vagasQueFaltam(
  tipoBanda: string | null, tocados: Instrumento[], preenchidas: string[], vagas?: { instrumento: string; quantidade: number }[] | null,
): Instrumento[] {
  const base = (vagas?.length ? vagas.flatMap((v) => Array<Instrumento>(v.quantidade).fill(v.instrumento as Instrumento)) : null)
    ?? FORMACOES[(tipoBanda ?? '').trim().toLowerCase()]
    ?? [...new Set(tocados.filter((i) => i !== 'outro'))].flatMap((i) => (i === 'voz' ? ['voz', 'voz'] as Instrumento[] : [i]));
  const restantes = [...preenchidas];
  return base.filter((i) => {
    const k = restantes.indexOf(FUNCAO[i]);
    if (k >= 0) { restantes.splice(k, 1); return false; }
    return true;
  });
}

/**
 * Rodízio: para cada vaga, quem toca aquele instrumento e tocou menos nos últimos 60 dias
 * (empate: quem está há mais tempo sem tocar; depois o nome). Cada pessoa entra uma vez.
 * As vagas mais difíceis (menos gente que toca) são preenchidas primeiro.
 * "Vamos juntos": se alguém da vaga vai junto com quem já está no encontro (escalado antes ou escolhido agora)
 * e tocou no máximo 1 vez a mais que o primeiro da fila, entra no lugar.
 * jaEscalados: membroId → nome de quem já está na escala deste encontro.
 */
export function sugerir(vagas: Instrumento[], candidatos: Candidato[], jaEscalados: Map<string, string> = new Map()): SugestaoEscala {
  const ordem = ordemRodizio;
  const quantos = (i: Instrumento) => candidatos.filter((c) => c.instrumentos.includes(i)).length;
  const indices = vagas.map((v, k) => ({ v, k })).sort((a, b) => quantos(a.v) - quantos(b.v) || a.k - b.k);
  const usados = new Set<string>();
  const escolhas = new Map<number, Candidato>();
  const comQuem = new Map<string, string>();
  const noEncontro = new Map(jaEscalados);
  const semGente: number[] = [];
  for (const { v, k } of indices) {
    const fila = candidatos.filter((x) => x.instrumentos.includes(v) && !usados.has(x.membroId)).sort(ordem);
    const primeiro = fila[0];
    if (!primeiro) { semGente.push(k); continue; }
    const par = fila.find((x) => x.vezes <= primeiro.vezes + 1 && x.junto?.some((j) => noEncontro.has(j)));
    const c = par ?? primeiro;
    if (par) comQuem.set(par.membroId, noEncontro.get(par.junto!.find((j) => noEncontro.has(j))!)!);
    usados.add(c.membroId);
    noEncontro.set(c.membroId, c.nome);
    escolhas.set(k, c);
  }
  const sugestoes = [...escolhas.entries()].sort(([a], [b]) => a - b).map(([k, c]) => ({
    funcao: FUNCAO[vagas[k]!], membroId: c.membroId, nome: c.nome, avatar: c.avatar,
    motivo: comQuem.has(c.membroId) ? `vai junto com ${comQuem.get(c.membroId)!.split(' ')[0]}; ${motivo(c)}` : motivo(c),
  }));
  return { sugestoes, semGente: semGente.sort((a, b) => a - b).map((k) => FUNCAO[vagas[k]!]) };
}

/** Quem está livre para o culto, com o histórico de cada um. Roda dentro de comContexto (liderança). */
async function candidatosDoCulto(tx: Transacao, cultoId: string, deFora = false) {
  const [culto] = await tx.select().from(cultos).where(eq(cultos.id, cultoId));
  if (!culto) return null;
  const [ministerio] = culto.ministerioId
    ? await tx.select().from(ministerios).where(eq(ministerios.id, culto.ministerioId)) : [];

  // Quem pode: do ministério (com os instrumentos de lá) ou, sem ministério, a igreja toda.
  // deFora: quem da igreja NÃO está no ministério, com os instrumentos do cadastro da pessoa.
  const doMinisterio = ministerio && deFora
    ? (await tx.select({ membroId: ministerioMembros.membroId }).from(ministerioMembros).where(eq(ministerioMembros.ministerioId, ministerio.id))).map((x) => x.membroId)
    : [];
  const pessoas = deFora && !ministerio ? [] : ministerio && !deFora
    ? await tx.select({ membroId: membros.id, nome: usuarios.nome, avatar: usuarios.avatar, instrumentos: ministerioMembros.instrumentos, maxPorMes: membros.maxPorMes, minPorMes: membros.minPorMes })
      .from(ministerioMembros).innerJoin(membros, eq(membros.id, ministerioMembros.membroId))
      .innerJoin(usuarios, eq(usuarios.id, membros.usuarioId)).where(eq(ministerioMembros.ministerioId, ministerio.id))
    : await tx.select({ membroId: membros.id, nome: usuarios.nome, avatar: usuarios.avatar, instrumentos: membros.instrumentos, maxPorMes: membros.maxPorMes, minPorMes: membros.minPorMes })
      .from(membros).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
      .where(doMinisterio.length ? notInArray(membros.id, doMinisterio) : undefined);

  const naEscala = await tx.select({ membroId: escalas.membroId, funcao: escalas.funcao, aprendiz: escalas.aprendiz, nome: usuarios.nome, confirmacao: escalas.confirmacao }).from(escalas)
    .leftJoin(membros, eq(membros.id, escalas.membroId)).leftJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    .where(eq(escalas.cultoId, culto.id));
  const inicioDia = new Date(culto.data.getTime() - DIA / 2);
  const fimDia = new Date(culto.data.getTime() + DIA / 2);
  const ocupados = await tx.select({ membroId: escalas.membroId }).from(escalas)
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(ne(cultos.id, culto.id), gte(cultos.data, inicioDia), lte(cultos.data, fimDia)));
  const indisp = [...await indisponiveisEm(tx, culto.data)].map((membroId) => ({ membroId }));
  const fora = new Set([...naEscala, ...ocupados, ...indisp].flatMap((x) => (x.membroId ? [x.membroId] : [])));

  // Quem marcou "até N vezes por mês" e já tem N encontros no mês fica de fora.
  const comLimite = pessoas.filter((p) => (p.maxPorMes || p.minPorMes) && !fora.has(p.membroId));
  const noMes = await encontrosPorMes(tx, comLimite.map((p) => p.membroId), [mesDe(culto.data)]);
  const noMesSemEste = (membroId: string) => (noMes.get(membroId)?.get(mesDe(culto.data)) ?? []).filter((h) => h !== culto.data.getTime()).length;
  for (const p of comLimite) {
    if (p.maxPorMes && noLimite(p.maxPorMes, noMes.get(p.membroId)?.get(mesDe(culto.data)), culto.data)) fora.add(p.membroId);
  }
  const livres = pessoas.filter((p) => !fora.has(p.membroId));
  const historico = livres.length === 0 ? [] : await tx.select({ membroId: escalas.membroId, data: cultos.data })
    .from(escalas).innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(inArray(escalas.membroId, livres.map((p) => p.membroId)), lt(cultos.data, culto.data), ne(escalas.confirmacao, 'recusado'), eq(escalas.aprendiz, false)));
  // Vez como aprendiz não conta no rodízio: a pessoa ainda não ocupou a vaga.
  const desde = culto.data.getTime() - 60 * DIA;
  // "Vamos juntos" nos dois sentidos: quem marcou alguém e quem foi marcado.
  const pares = await tx.select({ membroId: membros.id, juntoCom: membros.juntoCom }).from(membros)
    .where(and(eq(membros.igrejaId, culto.igrejaId), sql`cardinality(${membros.juntoCom}) > 0`));
  const junto = new Map<string, Set<string>>();
  const ligar = (a: string, b: string) => { if (!junto.has(a)) junto.set(a, new Set()); junto.get(a)!.add(b); };
  for (const p of pares) for (const o of p.juntoCom) { ligar(p.membroId, o); ligar(o, p.membroId); }

  const candidatos: Candidato[] = livres.map((p) => {
    const meus = historico.filter((h) => h.membroId === p.membroId);
    // Duas funções no mesmo culto contam uma vez.
    const dias = new Set(meus.filter((h) => h.data.getTime() >= desde).map((h) => h.data.getTime()));
    const ultima = meus.reduce<Date | null>((m, h) => (!m || h.data > m ? h.data : m), null);
    return { membroId: p.membroId, nome: p.nome, avatar: p.avatar, instrumentos: p.instrumentos as Instrumento[], vezes: dias.size, ultima,
      junto: [...(junto.get(p.membroId) ?? [])],
      ...(p.minPorMes && noMesSemEste(p.membroId) < p.minPorMes && { querMais: { min: p.minPorMes, tem: noMesSemEste(p.membroId) } }) };
  });
  return { culto, ministerio, pessoas, naEscala, candidatos };
}

/**
 * Monta a sugestão do culto com os dados do banco. Roda dentro de comContexto (liderança).
 * comDeFora: para as funções sem gente no ministério, até 3 pessoas livres da igreja que tocam o instrumento e não estão no ministério.
 */
export async function sugestaoDoCulto(tx: Transacao, cultoId: string, comDeFora = false): Promise<SugestaoEscala | null> {
  const dados = await candidatosDoCulto(tx, cultoId);
  if (!dados) return null;
  const { culto, ministerio, pessoas, naEscala, candidatos } = dados;
  const vagas = vagasQueFaltam(ministerio?.tipoBanda ?? null, pessoas.flatMap((p) => p.instrumentos as Instrumento[]),
    naEscala.filter((e) => !e.aprendiz).map((e) => e.funcao), ministerio?.vagas);
  const fixos = ministerio ? await fixosQueCaem(tx, ministerio.id, culto.data) : [];
  const s = comFixos(vagas, candidatos, fixos, quemVai(naEscala));
  if (!comDeFora || !ministerio || s.semGente.length === 0) return s;
  const fora = (await candidatosDoCulto(tx, cultoId, true))?.candidatos ?? [];
  return { ...s, deFora: deOutrosMinisterios(s.semGente, fora) };
}

/** Gente da igreja, fora do ministério do encontro, livre e que toca as funções pedidas (até 3 por função). Sem ministério: nada. */
export async function deForaDoCulto(tx: Transacao, cultoId: string, funcoes: string[]): Promise<NonNullable<SugestaoEscala['deFora']>> {
  const dados = await candidatosDoCulto(tx, cultoId, true);
  if (!dados?.ministerio) return [];
  return deOutrosMinisterios(funcoes, dados.candidatos);
}

/** Para cada função sem gente (uma vez cada), até 3 pessoas de fora do ministério que tocam o instrumento, em ordem de rodízio. */
export function deOutrosMinisterios(semGente: string[], fora: Candidato[]): NonNullable<SugestaoEscala['deFora']> {
  return [...new Set(semGente)].flatMap((funcao) => {
    const i = instrumentoDaFuncao(funcao);
    if (!i) return [];
    return fora.filter((c) => c.instrumentos.includes(i)).sort(ordemRodizio).slice(0, 3)
      .map((c) => ({ funcao, membroId: c.membroId, nome: c.nome, avatar: c.avatar, motivo: motivo(c) }));
  });
}

/** Quem pode substituir numa função (ex.: alguém recusou), em ordem de rodízio. Até 5 nomes. Sem ninguém no ministério, procura na igreja. */
export async function substitutosDoCulto(tx: Transacao, cultoId: string, funcao: string) {
  const dados = await candidatosDoCulto(tx, cultoId);
  if (!dados) return null;
  const instrumento = (Object.keys(FUNCAO) as Instrumento[]).find((i) => FUNCAO[i] === funcao);
  const lista = dados.candidatos.filter((c) => !instrumento || c.instrumentos.includes(instrumento));
  const doMinisterio = substitutosEmOrdem(lista, quemVai(dados.naEscala));
  // Ninguém livre no ministério: gente da igreja que toca o instrumento (pelo cadastro) e está livre no dia.
  if (doMinisterio.length || !dados.ministerio || !instrumento) return doMinisterio;
  const fora = (await candidatosDoCulto(tx, cultoId, true))?.candidatos ?? [];
  return fora.filter((c) => c.instrumentos.includes(instrumento)).sort(ordemRodizio).slice(0, 5)
    .map((c) => ({ membroId: c.membroId, nome: c.nome, avatar: c.avatar, motivo: `de outro ministério, ${motivo(c)}` }));
}

/**
 * Escala fixa primeiro: quem tem lugar fixo neste encontro e está livre entra na vaga do instrumento
 * (se ela ainda falta), com o motivo "escala fixa: todo 1º domingo do mês". O resto vai pelo rodízio.
 */
export function comFixos(
  vagas: Instrumento[], candidatos: Candidato[], fixos: { membroId: string; instrumento: Instrumento; descricao: string }[],
  jaEscalados: Map<string, string> = new Map(),
): SugestaoEscala {
  const restantes = [...vagas];
  const presos: SugestaoEscala['sugestoes'] = [];
  const noEncontro = new Map(jaEscalados);
  for (const f of fixos) {
    const c = candidatos.find((x) => x.membroId === f.membroId);
    const k = restantes.indexOf(f.instrumento);
    if (!c || k < 0 || presos.some((p) => p.membroId === c.membroId)) continue;
    restantes.splice(k, 1);
    noEncontro.set(c.membroId, c.nome);
    presos.push({ funcao: FUNCAO[f.instrumento], membroId: c.membroId, nome: c.nome, avatar: c.avatar,
      motivo: `escala fixa: ${f.descricao.charAt(0).toLowerCase()}${f.descricao.slice(1)}` });
  }
  const s = sugerir(restantes, candidatos.filter((c) => !presos.some((p) => p.membroId === c.membroId)), noEncontro);
  return { ...s, sugestoes: [...presos, ...s.sugestoes] };
}

/** membroId → nome de quem está na escala do encontro e não recusou. */
function quemVai(naEscala: { membroId: string | null; nome: string | null; confirmacao: string }[]): Map<string, string> {
  return new Map(naEscala.flatMap((e) => (e.membroId && e.nome && e.confirmacao !== 'recusado' ? [[e.membroId, e.nome] as const] : [])));
}

/**
 * Até 5 substitutos em ordem de rodízio. "Vamos juntos": quem vai junto com alguém que já está no encontro
 * e tocou no máximo 1 vez a mais que o primeiro da fila sobe para a frente, com o motivo "vai junto com Ana".
 */
export function substitutosEmOrdem(candidatos: Candidato[], noEncontro: Map<string, string>) {
  const fila = [...candidatos].sort(ordemRodizio);
  const primeiro = fila[0];
  const parDe = (c: Candidato) => c.junto?.find((j) => noEncontro.has(j));
  const sobem = primeiro ? fila.filter((c) => c.vezes <= primeiro.vezes + 1 && parDe(c)) : [];
  return [...sobem, ...fila.filter((c) => !sobem.includes(c))].slice(0, 5).map((c) => {
    const par = sobem.includes(c) ? parDe(c) : undefined;
    return { membroId: c.membroId, nome: c.nome, avatar: c.avatar,
      motivo: par ? `vai junto com ${noEncontro.get(par)!.split(' ')[0]}; ${motivo(c)}` : motivo(c) };
  });
}

/** Brasília não tem horário de verão desde 2019: os encontros são em -03:00. */
const FUSO_BRASILIA = -3 * 60 * 60_000;

/**
 * Datas dos encontros semanais (dia da semana + hora em Brasília) a partir de `de`, por `semanas` semanas.
 * Só datas futuras em relação a `de`, em ordem.
 */
export function datasDosEncontros(encontros: { dia: number; hora: string }[], de: Date, semanas: number): Date[] {
  const local = new Date(de.getTime() + FUSO_BRASILIA); // relógio de Brasília lido como UTC
  const meiaNoite = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const datas: Date[] = [];
  for (let d = 0; d < semanas * 7; d++) {
    const dia = new Date(meiaNoite + d * DIA);
    for (const e of encontros) {
      if (dia.getUTCDay() !== e.dia) continue;
      const [h, m] = e.hora.split(':').map(Number);
      const quando = new Date(dia.getTime() + (h! * 60 + m!) * 60_000 - FUSO_BRASILIA);
      if (quando > de) datas.push(quando);
    }
  }
  return datas.sort((a, b) => a.getTime() - b.getTime());
}
