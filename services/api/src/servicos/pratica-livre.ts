import { type EvolucaoDosTreinos, InstrumentoEnsino, type NivelOuvido, type OuvidoFeito, type PraticaLivre, type RegistrarPraticaLivre, type TreinosRapidos } from '@mgb/contratos';
import { and, desc, eq, inArray, lte, sql } from 'drizzle-orm';
import { diaLocal } from '../conteudo/dia.js';
import { nivelDoOuvido } from '../conteudo/ouvido.js';
import { sugerirRapido } from '../conteudo/sugestao-de-rapido.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { nivelamentos, praticas } from '../db/esquema/index.js';
import { buscarEu } from './consultas.js';
import { praticaDoEnvio, quandoFoi } from './envio.js';
import { pontosDaPratica } from './pontos-da-pratica.js';

/** Quanto dura uma vez de cada uma, arredondado para o minuto. */
const MINUTOS: Record<PraticaLivre, number> = { ouvido: 5, intervalos: 3, tonica: 3, cifra: 4, frases: 3, graus: 1, vozes: 1, ritmo: 4, eco: 2, pulso: 1, puxar: 2, compasso: 2, leitura: 3, tom: 2, escalas: 2, batidas: 1, trocas: 1, dedilhado: 2, inversoes: 2, ligar: 2, decorar: 3, numeros: 2, aquecer: 2, palavras: 2 };

/** Como cada nível aparece em praticas.aula_id. No ouvido, o normal é o nome que já existia antes dos níveis. */
const COM_NIVEL = {
  ouvido: { 1: 'ouvido-1', 2: 'ouvido', 3: 'ouvido-3' },
  intervalos: { 1: 'intervalos-1', 2: 'intervalos-2', 3: 'intervalos-3' },
  tonica: { 1: 'tonica-1', 2: 'tonica-2', 3: 'tonica-3' },
  cifra: { 1: 'cifra-1', 2: 'cifra-2', 3: 'cifra-3' },
  frases: { 1: 'frases-1', 2: 'frases-2', 3: 'frases-3' },
  ritmo: { 1: 'ritmo-1', 2: 'ritmo-2', 3: 'ritmo-3' },
  eco: { 1: 'eco-1', 2: 'eco-2', 3: 'eco-3' },
  pulso: { 1: 'pulso-1', 2: 'pulso-2', 3: 'pulso-3' },
  puxar: { 1: 'puxar-1', 2: 'puxar-2', 3: 'puxar-3' },
  compasso: { 1: 'compasso-1', 2: 'compasso-2', 3: 'compasso-3' },
  leitura: { 1: 'leitura-1', 2: 'leitura-2', 3: 'leitura-3' },
  tom: { 1: 'tom-1', 2: 'tom-2', 3: 'tom-3' },
  decorar: { 1: 'decorar-1', 2: 'decorar-2', 3: 'decorar-3' },
  numeros: { 1: 'numeros-1', 2: 'numeros-2', 3: 'numeros-3' },
  palavras: { 1: 'palavras-1', 2: 'palavras-2', 3: 'palavras-3' },
} satisfies Partial<Record<PraticaLivre, Record<NivelOuvido, string>>>;
const temNivel = (t: PraticaLivre): t is keyof typeof COM_NIVEL => t in COM_NIVEL;
/** Tudo que está em praticas.aula_id sem ser aula. */
export const PRATICAS_LIVRES = [...Object.values(COM_NIVEL).flatMap((n) => Object.values(n)), 'graus', 'vozes', 'escalas', 'batidas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'aquecer'];

/**
 * O tipo vai em praticas.aula_id: conta minutos e dias sem ser aula de nenhuma trilha.
 * O instrumento fica "outro", porque estas práticas são de todos e não podem mudar o instrumento do treino de hoje.
 */
export async function registrarPraticaLivre(banco: Banco, usuarioId: string, { tipo, nota, nivel = 2, envioId, feitoEm }: RegistrarPraticaLivre): Promise<OuvidoFeito> {
  const minutos = MINUTOS[tipo];
  const quando = quandoFoi(feitoEm);
  await comContexto(banco, { usuarioId }, async (tx) => {
    if (await praticaDoEnvio(tx, usuarioId, envioId)) return;
    await tx.insert(praticas).values({
      usuarioId, envioId, criadoEm: quando, dia: diaLocal(quando), instrumento: 'outro', aulaId: temNivel(tipo) ? COM_NIVEL[tipo][nivel] : tipo, nota, minutos,
    });
  });
  return { nota, minutos };
}

const nivelDoNome = (nomes: Record<NivelOuvido, string>, aulaId: string | null): NivelOuvido => (aulaId === nomes[1] ? 1 : aulaId === nomes[3] ? 3 : 2);

/** O treino e o nível que um praticas.aula_id quer dizer; nulo quando é aula. */
export function treinoDoNome(aulaId: string): { treino: PraticaLivre; nivel: NivelOuvido | null } | null {
  const treino = ORDEM.find((t) => (temNivel(t) ? Object.values(COM_NIVEL[t]).includes(aulaId) : t === aulaId));
  return treino ? { treino, nivel: temNivel(treino) ? nivelDoNome(COM_NIVEL[treino], aulaId) : null } : null;
}

/** As duas últimas rodadas da prática, a mais nova primeiro. */
export async function ultimasDaPratica(banco: Banco, usuarioId: string, tipo: keyof typeof COM_NIVEL): Promise<{ nivel: NivelOuvido; nota: number }[]> {
  const nomes = COM_NIVEL[tipo];
  const feitas = await comContexto(banco, { usuarioId }, (tx) => tx.select({ aulaId: praticas.aulaId, nota: praticas.nota }).from(praticas)
    .where(and(eq(praticas.usuarioId, usuarioId), inArray(praticas.aulaId, Object.values(nomes)))).orderBy(desc(praticas.criadoEm)).limit(2));
  return feitas.map(({ aulaId, nota }) => ({ nivel: nivelDoNome(nomes, aulaId), nota }));
}

/** Os treinos fora das aulas na ordem da Escola, e qual vale fazer agora. */
const ORDEM: PraticaLivre[] = ['ouvido', 'intervalos', 'tonica', 'cifra', 'frases', 'ritmo', 'eco', 'pulso', 'puxar', 'compasso', 'leitura', 'tom', 'escalas', 'batidas', 'trocas', 'dedilhado', 'inversoes', 'ligar', 'decorar', 'graus', 'vozes', 'numeros', 'aquecer', 'palavras'];

const COM_HARMONIA: InstrumentoEnsino[] = ['teclado', 'voz', 'violao', 'guitarra', 'baixo'];
/** Para quem serve cada uma. Sem linha aqui, serve para todos. */
const SERVE_PARA: Partial<Record<PraticaLivre, InstrumentoEnsino[]>> = {
  intervalos: COM_HARMONIA, tonica: COM_HARMONIA, cifra: COM_HARMONIA, frases: COM_HARMONIA, leitura: COM_HARMONIA, tom: COM_HARMONIA, graus: COM_HARMONIA,
  escalas: ['teclado', 'violao', 'guitarra', 'baixo'],
  decorar: ['teclado', 'violao', 'guitarra', 'baixo'],
  batidas: ['bateria', 'violao', 'guitarra', 'baixo'],
  trocas: ['violao', 'guitarra'], dedilhado: ['violao', 'guitarra'], inversoes: ['teclado'], ligar: ['baixo'], vozes: ['voz'], numeros: ['voz'], aquecer: ['voz'],
};
export const serveParaInstrumento = (tipo: PraticaLivre, i: InstrumentoEnsino) => SERVE_PARA[tipo]?.includes(i) ?? true;

/** O que a pessoa disse tocar nas igrejas ou escolheu no nivelamento. */
export async function instrumentosDaPessoa(banco: Banco, usuarioId: string): Promise<InstrumentoEnsino[]> {
  const [{ igrejas }, nivelados] = await Promise.all([
    buscarEu(banco, usuarioId),
    comContexto(banco, { usuarioId }, (tx) => tx.selectDistinct({ instrumento: nivelamentos.instrumento }).from(nivelamentos).where(eq(nivelamentos.usuarioId, usuarioId))),
  ]);
  return [...igrejas.flatMap((i) => i.instrumentos), ...nivelados.map((n) => n.instrumento)].flatMap((i) => InstrumentoEnsino.safeParse(i).data ?? []);
}

/** As últimas `quantas` de cada prática, a mais nova primeiro. */
function ultimasDeCada(banco: Banco, usuarioId: string, quantas: number) {
  // Todo nome é o tipo, com ou sem "-nível" no fim.
  const tipo = sql<string>`split_part(${praticas.aulaId}, '-', 1)`;
  return comContexto(banco, { usuarioId }, (tx) => {
    const todas = tx.select({
      tipo: tipo.as('tipo'), aulaId: praticas.aulaId, nota: praticas.nota, dia: praticas.dia,
      ordem: sql<number>`row_number() over (partition by ${tipo} order by ${praticas.criadoEm} desc)::int`.as('ordem'),
      vezes: sql<number>`count(*) over (partition by ${tipo})::int`.as('vezes'),
    }).from(praticas).where(and(eq(praticas.usuarioId, usuarioId), inArray(praticas.aulaId, PRATICAS_LIVRES))).as('todas');
    return tx.select().from(todas).where(lte(todas.ordem, quantas)).orderBy(todas.ordem);
  });
}

/** Quantas notas a tela de evolução mostra. */
const NA_EVOLUCAO = 10;

export async function evolucaoDosTreinos(banco: Banco, usuarioId: string): Promise<EvolucaoDosTreinos> {
  const todas = await ultimasDeCada(banco, usuarioId, NA_EVOLUCAO);
  return {
    itens: ORDEM.flatMap((tipo) => {
      const feitas = todas.filter((f) => f.tipo === tipo).reverse()
        .map(({ nota, dia, aulaId }) => ({ nota, dia, nivel: temNivel(tipo) ? nivelDoNome(COM_NIVEL[tipo], aulaId) : null }));
      return feitas.length ? [{ tipo, feitas }] : [];
    }),
  };
}

export async function treinosRapidos(banco: Banco, usuarioId: string): Promise<TreinosRapidos> {
  const hoje = diaLocal(new Date());
  const [meus, feitas, pontos] = await Promise.all([instrumentosDaPessoa(banco, usuarioId), ultimasDeCada(banco, usuarioId, 2), pontosDaPratica(banco, usuarioId, hoje)]);
  const itens = ORDEM.map((t): TreinosRapidos['itens'][number] => {
    const dele = feitas.filter((f) => f.tipo === t);
    const nomes = temNivel(t) ? COM_NIVEL[t] : null;
    return {
      tipo: t, minutos: MINUTOS[t], paraMim: !meus.length || meus.some((i) => serveParaInstrumento(t, i)), vezes: dele[0]?.vezes ?? 0,
      nivel: nomes && nivelDoOuvido(dele.map((f) => ({ nivel: nivelDoNome(nomes, f.aulaId), nota: f.nota }))),
      ultima: dele[0] ? { nota: dele[0].nota, dia: dele[0].dia } : null,
    };
  });
  const agora = sugerirRapido(itens, hoje, pontos.itens);
  return { hoje, itens, sugestao: agora?.tipo ?? null, motivoDaSugestao: agora?.motivo ?? null };
}
