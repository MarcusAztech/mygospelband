import { NOTA_FIRME, NOTA_PARA_CONCLUIR, type Conquista, type InstrumentoEnsino, type ItemDoDia } from '@mgb/contratos';

/** Regras do treino do dia, sem banco: sequência, revisão espaçada, plano e conquistas. Dias são "AAAA-MM-DD". */

/** As igrejas ainda não têm fuso próprio; vale o mesmo dos avisos. */
const FUSO = 'America/Sao_Paulo';
const formato = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' });

export const diaLocal = (quando: Date): string => formato.format(quando);

export function somarDias(dia: string, n: number): string {
  const d = new Date(`${dia}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Dias seguidos com prática. Hoje sem praticar ainda não quebra: a pessoa tem até o fim do dia. */
export function sequencia(dias: string[], hoje: string): { atual: number; melhor: number } {
  const praticou = new Set(dias);
  let melhor = 0;
  let corrida = 0;
  let anterior: string | null = null;
  for (const dia of [...praticou].sort()) {
    corrida = anterior && somarDias(anterior, 1) === dia ? corrida + 1 : 1;
    melhor = Math.max(melhor, corrida);
    anterior = dia;
  }
  const viva = anterior === hoje || anterior === somarDias(hoje, -1);
  return { atual: viva ? corrida : 0, melhor };
}

/** Quantos dias esperar até rever, a cada revisão boa. */
const INTERVALOS = [1, 3, 7, 16, 35, 90];

export type Revisao = { intervaloDias: number | null; revisarEm: string | null };

/** Quando a aula volta, depois de uma nota. Nota baixa traz de volta amanhã; repetir antes da hora não muda nada. */
export function proximaRevisao(atual: Revisao, { nota, hoje }: { nota: number; hoje: string }): Revisao {
  const passou = nota >= NOTA_PARA_CONCLUIR;
  const emDias = (n: number) => ({ intervaloDias: n, revisarEm: somarDias(hoje, n) });
  if (atual.intervaloDias === null || atual.revisarEm === null) return passou ? emDias(INTERVALOS[0]!) : atual;
  if (!passou) return emDias(INTERVALOS[0]!);
  if (atual.revisarEm > hoje) return atual;
  return emDias(INTERVALOS.find((n) => n > atual.intervaloDias!) ?? INTERVALOS.at(-1)!);
}

type ResumoTrilha = {
  instrumento: InstrumentoEnsino;
  modulos: { id: string; aulas: { id: string; titulo: string; minutos: number }[] }[];
};
type ProgressoDia = { aulaId: string; concluida: boolean; tentativas: number; melhorNota: number; revisarEm: string | null };
type UltimoTreino = { nota: number; dias: number };
export type MusicaDoDia = {
  igrejaId: string; cultoId: string; musicaId: string; titulo: string; instrumento: InstrumentoEnsino;
  diasAteOCulto: number; treinadaHoje: boolean; nota?: number | null;
  /** O último treino dela antes de hoje, ou nulo se nunca treinou. */
  ultima?: UltimoTreino | null;
  /** Aulas do que esta música pede e a pessoa ainda não concluiu. */
  aulas?: { aulaId: string; motivo: string }[];
};

/** Um treino de música dura mais ou menos isto; o app não cronometra. */
export const MINUTOS_MUSICA = 5;
/** Com o culto tão perto, a música passa na frente da aula. */
const DIAS_CULTO_PERTO = 3;
/** Depois de tantas tentativas sem passar, a aula anterior volta como reforço. */
const TENTATIVAS_PARA_REFORCO = 2;

export interface DadosDoDia {
  hoje: string;
  meta: number;
  /** Tudo o que foi praticado hoje, inclusive música que não está no próximo culto. */
  minutosFeitos: number;
  trilhas: ResumoTrilha[];
  /** Instrumento de hoje; nulo para quem ainda não escolheu nenhum. */
  foco: InstrumentoEnsino | null;
  /** Instrumentos praticados há pouco: só deles a revisão é cobrada. */
  recentes: InstrumentoEnsino[];
  niveis: Partial<Record<InstrumentoEnsino, number>>;
  progresso: ProgressoDia[];
  praticasHoje: { aulaId: string; nota: number; revisao: boolean }[];
  musicas: MusicaDoDia[];
  /** Aulas que a liderança indicou e a pessoa ainda não passou desde o pedido, a mais antiga primeiro. */
  indicadas?: { aulaId: string; motivo: string }[];
  /** Dias entre a última prática e hoje, sem contar a de hoje; nulo para quem nunca praticou antes. */
  parado?: number | null;
}

/** Depois de tanto tempo parado, o primeiro dia é para relembrar. */
const PAUSA_LONGA = 14;
export const voltouDePausa = (parado: number | null | undefined): parado is number => (parado ?? 0) >= PAUSA_LONGA;

/** Música firme não precisa de treino todo dia; na véspera, sim. */
const DESCANSO_DA_FIRME = 3;
const VESPERA = 1;

/** Nunca treinada, depois a que ainda escapa, depois a firme; em cada grupo, a mais esquecida primeiro. Firme treinada há pouco fica de fora. */
export function ordemDasMusicas<T extends { ultima: UltimoTreino | null }>(musicas: T[], diasAteOCulto: number): T[] {
  const grupo = ({ ultima }: T) => (!ultima ? 0 : ultima.nota < NOTA_FIRME ? 1 : 2);
  return musicas.filter((m) => grupo(m) < 2 || diasAteOCulto <= VESPERA || m.ultima!.dias === 0 || m.ultima!.dias >= DESCANSO_DA_FIRME)
    .sort((a, b) => grupo(a) - grupo(b) || (b.ultima?.dias ?? 0) - (a.ultima?.dias ?? 0) || (a.ultima?.nota ?? 0) - (b.ultima?.nota ?? 0));
}

const comoEsta = (ultima: UltimoTreino | null | undefined) => (ultima === undefined ? '.' : ultima === null ? ' e ainda não treinou esta.'
  : ultima.nota < NOTA_FIRME ? `. Da última vez, nota ${ultima.nota}.` : '. Esta já está firme: é só manter.');

const quandoEOCulto = (dias: number) => (dias <= 0 ? 'hoje' : dias === 1 ? 'amanhã' : `em ${dias} dias`);

/**
 * Uma aula de cada vez pode furar a fila: a que ensina o que uma música do próximo culto pede.
 * Só no instrumento de hoje e até o módulo seguinte ao da pessoa; mais longe que isso, a base vem antes.
 */
function aulaPedida(d: DadosDoDia, modulos: ResumoTrilha['modulos'], primeira: string, serve: (aulaId: string) => boolean) {
  const moduloDe = (id: string) => modulos.findIndex((m) => m.aulas.some((a) => a.id === id));
  const pedidos = [...d.musicas].sort((a, b) => a.diasAteOCulto - b.diasAteOCulto).filter((m) => m.instrumento === d.foco)
    .flatMap((m) => (m.aulas ?? []).map((a) => ({ aulaId: a.aulaId, motivo: `Para "${m.titulo}", no culto ${m.diasAteOCulto <= 1 ? 'de ' : ''}${quandoEOCulto(m.diasAteOCulto)}. ${a.motivo}` })));
  // Tentou hoje e não passou: amanhã ela volta.
  if (pedidos.some((p) => d.praticasHoje.some((f) => f.aulaId === p.aulaId))) return null;
  return pedidos.find(({ aulaId: id }) => serve(id) && moduloDe(id) >= 0 && moduloDe(id) <= moduloDe(primeira) + 1) ?? null;
}

/** O que já foi feito hoje e, depois, o que falta até encher a meta. */
export function montarDia(d: DadosDoDia): ItemDoDia[] {
  const aulas = new Map(d.trilhas.flatMap((t) => t.modulos.flatMap((m) => m.aulas.map((a) => [a.id, { ...a, instrumento: t.instrumento }] as const))));
  const progresso = new Map(d.progresso.map((p) => [p.aulaId, p]));
  const feitasHoje = new Set(d.praticasHoje.map((p) => p.aulaId));

  const itemAula = (tipo: 'aula' | 'revisao' | 'reforco', aulaId: string, motivo: string, nota: number | null = null): ItemDoDia => {
    const { titulo, instrumento, minutos } = aulas.get(aulaId)!;
    return { tipo, aulaId, titulo, instrumento, minutos, motivo, feito: nota !== null, nota };
  };
  const itemMusica = (m: MusicaDoDia): ItemDoDia => ({
    tipo: 'musica', igrejaId: m.igrejaId, cultoId: m.cultoId, musicaId: m.musicaId, titulo: m.titulo, instrumento: m.instrumento,
    minutos: MINUTOS_MUSICA, motivo: `Você está na escala ${quandoEOCulto(m.diasAteOCulto)}${m.treinadaHoje ? '.' : comoEsta(m.ultima)}`, feito: m.treinadaHoje, nota: m.nota ?? null,
  });

  // Aula que saiu do conteúdo não aparece mais.
  const feitos = [
    ...[...feitasHoje].filter((id) => aulas.has(id)).map((id) => {
      const dela = d.praticasHoje.filter((p) => p.aulaId === id);
      return itemAula(dela[0]!.revisao ? 'revisao' : 'aula', id, 'Feita hoje.', Math.max(...dela.map((p) => p.nota)));
    }),
    ...d.musicas.filter((m) => m.treinadaHoje).map(itemMusica),
  ];

  const pendente = (id: string) => !progresso.get(id)?.concluida;
  const indicadas = (d.indicadas ?? []).filter((i, n, todas) => aulas.has(i.aulaId) && !feitasHoje.has(i.aulaId) && todas.findIndex((x) => x.aulaId === i.aulaId) === n);
  /** Já está no dia, feita ou por indicação. */
  const noDia = new Set([...feitasHoje, ...indicadas.map((i) => i.aulaId)]);

  const cobrados = new Set([...d.recentes, ...(d.foco ? [d.foco] : [])]);
  const volta = voltouDePausa(d.parado);
  const paraRever = d.progresso
    .filter((p) => p.concluida && p.revisarEm && !noDia.has(p.aulaId) && cobrados.has(aulas.get(p.aulaId)?.instrumento as InstrumentoEnsino))
    .sort((a, b) => a.revisarEm!.localeCompare(b.revisarEm!));
  const vencidas = paraRever.filter((p) => p.revisarEm! <= d.hoje)
    .map((p) => itemAula('revisao', p.aulaId, volta ? `Para voltar ao ritmo. Você passou com ${p.melhorNota}.` : `Você passou com ${p.melhorNota}. Rever agora fixa.`));

  const modulos = d.trilhas.find((t) => t.instrumento === d.foco)?.modulos ?? [];
  const emOrdem = modulos.flatMap((m) => m.aulas.map((a) => a.id));
  const doNivel = modulos.slice(((d.foco && d.niveis[d.foco]) ?? 1) - 1).flatMap((m) => m.aulas.map((a) => a.id));
  // Terminou do nível para cima: faltam as aulas que ele pulou.
  const faltam = doNivel.some(pendente) ? doNivel.filter(pendente) : emOrdem.filter(pendente);
  const novas: ItemDoDia[] = [];
  const primeira = faltam[0];
  if (primeira && !feitasHoje.has(primeira)) {
    const anterior = emOrdem[emOrdem.indexOf(primeira) - 1];
    const emperrou = (progresso.get(primeira)?.tentativas ?? 0) >= TENTATIVAS_PARA_REFORCO;
    if (emperrou && anterior && !noDia.has(anterior) && !vencidas.some((v) => 'aulaId' in v && v.aulaId === anterior)) {
      novas.push(itemAula('reforco', anterior, `Para destravar "${aulas.get(primeira)!.titulo}".`));
    }
    const pedida = aulaPedida(d, modulos, primeira, (id) => pendente(id) && !noDia.has(id));
    if (pedida) {
      faltam.splice(0, faltam.length, ...faltam.filter((id) => id !== pedida.aulaId));
      novas.unshift(itemAula('aula', pedida.aulaId, pedida.motivo));
    }
    faltam.forEach((id, i) => noDia.has(id) || novas.push(itemAula('aula', id, id !== primeira ? 'A seguinte da trilha.' : progresso.has(id) ? 'Falta passar nesta para seguir.' : 'A próxima da trilha.')));
  }

  const musicas = d.musicas.filter((m) => !m.treinadaHoje).sort((a, b) => a.diasAteOCulto - b.diasAteOCulto);
  const urgentes = musicas.filter((m) => m.diasAteOCulto <= DIAS_CULTO_PERTO).map(itemMusica);
  const outras = musicas.filter((m) => m.diasAteOCulto > DIAS_CULTO_PERTO).map(itemMusica);

  // Reveza as filas para nenhuma tomar o dia inteiro. O reforço anda junto com a aula que ele destrava.
  const filas: ItemDoDia[][] = [indicadas.map((i) => itemAula(pendente(i.aulaId) ? 'aula' : 'revisao', i.aulaId, i.motivo)), urgentes, vencidas, ...(volta ? [] : [novas]), outras];
  const candidatos: ItemDoDia[] = [];
  while (filas.some((f) => f.length)) {
    for (const fila of filas) {
      const item = fila.shift();
      if (item) candidatos.push(item);
      if (item?.tipo === 'reforco' && fila.length) candidatos.push(fila.shift()!);
    }
  }
  // Na volta de uma pausa, matéria nova só para completar a meta.
  if (volta) candidatos.push(...novas);
  if (!candidatos.length && !faltam.length && paraRever[0]) {
    candidatos.push(itemAula('revisao', paraRever[0].aulaId, 'Trilha completa. Agora é manter em dia.'));
  }

  const pendentes: ItemDoDia[] = [];
  let falta = d.meta - d.minutosFeitos;
  for (const item of candidatos) {
    if (falta <= 0) break;
    pendentes.push(item);
    falta -= item.minutos;
  }
  return [...feitos, ...pendentes];
}

export interface DadosConquistas {
  progresso: { aulaId: string; concluida: boolean }[];
  trilhas: ResumoTrilha[];
  melhorSequencia: number;
  notasCem: number;
  musicasInteiras: number;
  revisoes: number;
}

const MODULOS_DA_BASE = 3;
const MODULOS_DA_TRILHA = 7;

/** Tudo calculado do que a pessoa já fez: nada para guardar e nada que se perca. */
export function conquistas(d: DadosConquistas): Conquista[] {
  const feitas = new Set(d.progresso.filter((p) => p.concluida).map((p) => p.aulaId));
  const completo = (m: { aulas: { id: string }[] }) => m.aulas.every((a) => feitas.has(a.id));
  const modulos = d.trilhas.flatMap((t) => t.modulos).filter(completo).length;
  // A base são os três primeiros módulos: aula nova no fim da trilha não tira a conquista de ninguém.
  const bases = d.trilhas.filter((t) => t.modulos.slice(0, MODULOS_DA_BASE).every(completo)).length;
  const ateOCulto = d.trilhas.filter((t) => t.modulos.length > MODULOS_DA_BASE);
  const noCulto = ateOCulto.filter((t) => t.modulos.slice(0, MODULOS_DA_BASE + 1).every(completo)).length;
  const comABanda = ateOCulto.filter((t) => t.modulos.length > MODULOS_DA_BASE + 1 && t.modulos.slice(0, MODULOS_DA_BASE + 2).every(completo)).length;
  const inteiras = d.trilhas.filter((t) => t.modulos.length >= MODULOS_DA_TRILHA && t.modulos.slice(0, MODULOS_DA_TRILHA).every(completo)).length;
  const c = (id: string, titulo: string, descricao: string, valor: number, alvo: number): Conquista =>
    ({ id, titulo, descricao, atual: Math.min(valor, alvo), alvo, ganha: valor >= alvo });
  return [
    c('primeira-aula', 'Primeiro passo', 'Conclua uma aula.', feitas.size, 1),
    c('sequencia-3', 'Três dias seguidos', 'Pratique três dias seguidos.', d.melhorSequencia, 3),
    c('primeira-revisao', 'Não esqueci', 'Reveja uma aula no prazo e passe de novo.', d.revisoes, 1),
    c('nota-100', 'Sem errar', 'Tire 100 em uma aula ou música.', d.notasCem, 1),
    c('musica-inteira', 'Do começo ao fim', `Passe uma música inteira com ${NOTA_PARA_CONCLUIR} ou mais.`, d.musicasInteiras, 1),
    c('modulo-1', 'Módulo completo', 'Conclua todas as aulas de um módulo.', modulos, 1),
    c('sequencia-7', 'Uma semana inteira', 'Pratique sete dias seguidos.', d.melhorSequencia, 7),
    c('aulas-10', 'Dez aulas', 'Conclua dez aulas.', feitas.size, 10),
    c('musicas-10', 'Repertório na mão', `Passe dez vezes uma música inteira com ${NOTA_PARA_CONCLUIR} ou mais.`, d.musicasInteiras, 10),
    c('revisoes-20', 'Memória firme', 'Faça vinte revisões no prazo.', d.revisoes, 20),
    c('sequencia-30', 'Um mês sem falhar', 'Pratique trinta dias seguidos.', d.melhorSequencia, 30),
    c('trilha-1', 'Base completa', 'Conclua os três primeiros módulos de um instrumento.', bases, 1),
    c('no-culto', 'Pronto para o culto', 'Conclua também o módulo "No culto" de um instrumento.', noCulto, 1),
    c('com-a-banda', 'Banda junta', 'Conclua os cinco primeiros módulos de um instrumento.', comABanda, 1),
    c('trilha-inteira', 'Trilha inteira', 'Conclua os sete primeiros módulos de um instrumento.', inteiras, 1),
  ];
}
