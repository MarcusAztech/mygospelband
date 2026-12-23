import { z } from 'zod';

const Instrumento = z.enum(['teclado', 'voz', 'violao', 'guitarra', 'baixo', 'bateria', 'outro']);

// ---------- Avatar em pixel art ----------

/**
 * Avatar 16x16 gerado no aparelho a partir da foto (a foto não sai do aparelho).
 * Formato: "p1:" + paleta de 1 a 8 cores (hex sem #, separadas por vírgula) + ":" + 256 índices
 * da paleta, linha por linha, de cima para baixo ("." = transparente).
 */
export const AVATAR_LADO = 16;
export const AvatarPixel = z.string().regex(/^p1:[0-9A-F]{6}(,[0-9A-F]{6}){0,7}:[0-7.]{256}$/);
export const DefinirAvatar = z.object({ avatar: AvatarPixel.nullable() });
export type DefinirAvatar = z.infer<typeof DefinirAvatar>;

// ---------- Ministérios ----------

export const NivelMinisterio = z.enum(['iniciante', 'intermediario', 'avancado', 'misto']);
export type NivelMinisterio = z.infer<typeof NivelMinisterio>;

export const Encontro = z.object({
  /** 0 = domingo … 6 = sábado. */
  dia: z.number().int().min(0).max(6),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  nome: z.string().trim().min(2).max(60),
  /** Culto ou ensaio: os encontros criados por "gerar cultos" já saem com esse tipo. Sem ele, culto. */
  tipo: z.enum(['culto', 'ensaio']).optional(),
  /** Quantos minutos antes a equipe chega. Os encontros gerados já saem com essa chegada. */
  chegadaMin: z.number().int().min(5).max(240).nullable().optional(),
});
export type Encontro = z.infer<typeof Encontro>;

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
    const dia = new Date(meiaNoite + d * 86_400_000);
    for (const e of encontros) {
      if (dia.getUTCDay() !== e.dia) continue;
      const [h, m] = e.hora.split(':').map(Number);
      const quando = new Date(dia.getTime() + (h! * 60 + m!) * 60_000 - FUSO_BRASILIA);
      if (quando > de) datas.push(quando);
    }
  }
  return datas.sort((a, b) => a.getTime() - b.getTime());
}

/**
 * Encontros semanais das próximas `semanas` que ainda não têm culto criado (mesmo horário exato, como o "gerar").
 * Para a liderança ver que falta montar a agenda antes de alguém perguntar.
 */
export function encontrosSemCulto<T extends { dia: number; hora: string }>(
  encontros: T[], cultosDoMinisterio: { data: string | Date }[], agora: Date, semanas = 2,
): { data: Date; encontro: T }[] {
  const ocupadas = new Set(cultosDoMinisterio.map((c) => new Date(c.data).getTime()));
  return datasDosEncontros(encontros, agora, semanas)
    .filter((d) => !ocupadas.has(d.getTime()))
    .map((data) => ({ data, encontro: encontroDaData(encontros, data)! }));
}

/** "Ensaio · chegar 15 min antes" para mostrar o horário fixo. */
export function detalheDoEncontro(e: { nome: string; tipo?: 'culto' | 'ensaio'; chegadaMin?: number | null }): string {
  const tipo = e.tipo === 'ensaio' && !/ensaio/i.test(e.nome) ? 'ensaio' : null;
  return [e.nome, tipo, e.chegadaMin ? `chegar ${e.chegadaMin} min antes` : null].filter(Boolean).join(' · ');
}

/** "No ministério há 3 meses", "há 1 ano e 2 meses"; menos de um mês: "chegou neste mês". */
export function tempoNoMinisterio(desde: string | Date, agora = new Date()): string {
  const d = new Date(desde);
  const meses = (agora.getUTCFullYear() - d.getUTCFullYear()) * 12 + agora.getUTCMonth() - d.getUTCMonth() - (agora.getUTCDate() < d.getUTCDate() ? 1 : 0);
  if (meses < 1) return 'chegou neste mês';
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const a = anos ? `${anos} ${anos === 1 ? 'ano' : 'anos'}` : '';
  const m = resto ? `${resto} ${resto === 1 ? 'mês' : 'meses'}` : '';
  return `há ${[a, m].filter(Boolean).join(' e ')}`;
}

/** O encontro semanal que cai nesta data (dia e hora de Brasília), se houver. */
export function encontroDaData<T extends { dia: number; hora: string }>(encontros: T[], data: Date | string): T | undefined {
  const local = new Date(new Date(data).getTime() - 3 * 3600_000); // Brasília lido como UTC
  const hora = `${String(local.getUTCHours()).padStart(2, '0')}:${String(local.getUTCMinutes()).padStart(2, '0')}`;
  return encontros.find((e) => e.dia === local.getUTCDay() && e.hora === hora);
}

export const MembroDoMinisterio = z.object({
  membroId: z.uuid(),
  usuarioId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  instrumentos: z.array(Instrumento),
  /** Desde quando a pessoa está no ministério. */
  desde: z.iso.datetime().optional(),
});
export type MembroDoMinisterio = z.infer<typeof MembroDoMinisterio>;

// ---------- Vagas da escala ----------

const InstrumentoDeVaga = z.enum(['voz', 'teclado', 'violao', 'guitarra', 'baixo', 'bateria']);
/** Quantas pessoas o ministério quer em cada instrumento (ex.: 2 vozes, 1 teclado). */
export const Vaga = z.object({ instrumento: InstrumentoDeVaga, quantidade: z.number().int().min(1).max(8) });
export type Vaga = z.infer<typeof Vaga>;
export const INSTRUMENTOS_DE_VAGA = InstrumentoDeVaga.options;

/** Nome da função na escala para cada instrumento ("violao" → "Violão"). */
export const FUNCAO_DA_VAGA: Record<Vaga['instrumento'], string> = {
  voz: 'Voz', teclado: 'Teclado', violao: 'Violão', guitarra: 'Guitarra', baixo: 'Baixo', bateria: 'Bateria',
};

/**
 * O que falta na escala para fechar as vagas: "2 vozes" − 1 Voz escalada = falta 1 Voz.
 * Quem recusou e quem está como aprendiz não contam. Devolve as funções que faltam, na ordem das vagas, com a quantidade.
 */
export function faltamNasVagas(vagas: Vaga[], escala: { funcao: string; confirmacao: string; aprendiz?: boolean }[]): { funcao: string; faltam: number }[] {
  return vagas.flatMap((v) => {
    const funcao = FUNCAO_DA_VAGA[v.instrumento];
    const tem = escala.filter((e) => e.funcao === funcao && e.confirmacao !== 'recusado' && !e.aprendiz).length;
    return tem < v.quantidade ? [{ funcao, faltam: v.quantidade - tem }] : [];
  });
}

/** "Voz (2), Baixo" — para a escala e o Hoje da liderança. */
export function fraseDasVagas(faltam: { funcao: string; faltam: number }[]): string {
  return faltam.map((f) => (f.faltam > 1 ? `${f.funcao} (${f.faltam})` : f.funcao)).join(', ');
}

/** Link útil do ministério: pasta das cifras, playlist, grupo do WhatsApp. Só https. */
export const LinkMinisterio = z.object({
  titulo: z.string().trim().min(2).max(60),
  url: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).max(500),
});
export type LinkMinisterio = z.infer<typeof LinkMinisterio>;

export const Ministerio = z.object({
  id: z.uuid(),
  nome: z.string(),
  descricao: z.string().nullable(),
  local: z.string().nullable(),
  encontros: z.array(Encontro),
  tipoBanda: z.string().nullable(),
  nivel: NivelMinisterio.nullable(),
  cor: z.string().nullable(),
  liderId: z.uuid().nullable(),
  /** Vagas da escala; nulo = o rodízio usa a formação padrão do tipo de banda. */
  vagas: z.array(Vaga).nullable(),
  /** Tarefas que entram sozinhas em cada encontro novo. */
  tarefas: z.array(z.string()).nullable().optional(),
  /** Recado de boas-vindas da liderança para quem entra no ministério. */
  boasVindas: z.string().nullable().optional(),
  /** Links úteis que a liderança deixa para o ministério. */
  links: z.array(LinkMinisterio).nullable().optional(),
  membros: z.array(MembroDoMinisterio),
  /** Data do próximo culto ou ensaio marcado para este ministério. */
  proximoCulto: z.string().nullable(),
});
export type Ministerio = z.infer<typeof Ministerio>;

export const ListaMinisterios = z.object({ itens: z.array(Ministerio) });
export type ListaMinisterios = z.infer<typeof ListaMinisterios>;

export const SalvarMinisterio = z.object({
  nome: z.string().trim().min(2).max(80),
  descricao: z.string().trim().max(500).nullable().optional(),
  local: z.string().trim().max(120).nullable().optional(),
  encontros: z.array(Encontro).max(14).optional(),
  tipoBanda: z.string().trim().max(60).nullable().optional(),
  nivel: NivelMinisterio.nullable().optional(),
  cor: z.string().regex(/^#[0-9A-F]{6}$/).nullable().optional(),
  liderId: z.uuid().nullable().optional(),
  vagas: z.array(Vaga).max(6).refine((l) => new Set(l.map((v) => v.instrumento)).size === l.length, { message: 'Instrumento repetido nas vagas.' })
    .nullable().optional(),
  tarefas: z.array(z.string().trim().min(2).max(200)).max(15).nullable().optional(),
  boasVindas: z.string().trim().max(500).nullable().optional(),
  links: z.array(LinkMinisterio).max(8).nullable().optional(),
});
export type SalvarMinisterio = z.infer<typeof SalvarMinisterio>;

export const DefinirMembrosMinisterio = z.object({
  membros: z.array(z.object({ membroId: z.uuid(), instrumentos: z.array(Instrumento).max(7) })).max(200),
});
export type DefinirMembrosMinisterio = z.infer<typeof DefinirMembrosMinisterio>;

// ---------- Instrumentos da igreja ----------

export const InstrumentoIgreja = z.object({
  id: z.uuid(),
  instrumento: Instrumento,
  nome: z.string(),
  quantidade: z.number().int(),
});
export type InstrumentoIgreja = z.infer<typeof InstrumentoIgreja>;

export const ListaInstrumentosIgreja = z.object({ itens: z.array(InstrumentoIgreja) });
export type ListaInstrumentosIgreja = z.infer<typeof ListaInstrumentosIgreja>;

export const DefinirInstrumentosIgreja = z.object({
  itens: z.array(z.object({
    instrumento: Instrumento,
    nome: z.string().trim().min(2).max(60),
    quantidade: z.number().int().min(1).max(99).default(1),
  })).max(60),
});
export type DefinirInstrumentosIgreja = z.infer<typeof DefinirInstrumentosIgreja>;

/** O que some e o que fica ao apagar um ministério (para a liderança decidir sabendo). */
export const AoApagarMinisterio = z.object({
  nome: z.string(),
  /** Somem: quem participa (as pessoas continuam na igreja), mensagens da conversa, lugares fixos e pedidos para entrar. */
  pessoas: z.number().int(),
  mensagens: z.number().int(),
  lugaresFixos: z.number().int(),
  pedidos: z.number().int(),
  /** Ficam, só que sem ministério. */
  encontrosFuturos: z.number().int(),
  equipes: z.number().int(),
});
export type AoApagarMinisterio = z.infer<typeof AoApagarMinisterio>;

const conta = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Frases curtas do que some e do que fica. Linhas com zero ficam de fora. */
export function frasesAoApagar(a: AoApagarMinisterio): { somem: string[]; ficam: string[] } {
  const somem: string[] = [];
  if (a.pessoas) somem.push(`${conta(a.pessoas, 'pessoa sai', 'pessoas saem')} do ministério (continuam na igreja)`);
  if (a.mensagens) somem.push(`${conta(a.mensagens, 'mensagem', 'mensagens')} da conversa`);
  if (a.lugaresFixos) somem.push(conta(a.lugaresFixos, 'lugar fixo na escala', 'lugares fixos na escala'));
  if (a.pedidos) somem.push(conta(a.pedidos, 'pedido para entrar', 'pedidos para entrar'));
  const ficam: string[] = [];
  if (a.encontrosFuturos) ficam.push(`${conta(a.encontrosFuturos, 'encontro marcado continua', 'encontros marcados continuam')}, com a escala, sem ministério`);
  if (a.equipes) ficam.push(`${conta(a.equipes, 'equipe fixa continua', 'equipes fixas continuam')}, sem ministério`);
  return { somem, ficam };
}

/** O que acontece se a pessoa sair (ou for tirada) da igreja: as escalas futuras dela somem junto. */
export const AoRemoverMembro = z.object({
  nome: z.string(),
  escalasFuturas: z.array(z.object({
    cultoId: z.uuid(),
    data: z.iso.datetime(),
    tipo: z.enum(['culto', 'ensaio', 'evento']),
    titulo: z.string().nullable(),
    funcao: z.string(),
  })),
  ministerios: z.array(z.string()),
  lugaresFixos: z.number().int(),
  /** Tarefas de encontros futuros em que a pessoa é responsável: ficam sem responsável. */
  tarefas: z.number().int(),
});
export type AoRemoverMembro = z.infer<typeof AoRemoverMembro>;

/** Frases do que some ao tirar alguém da igreja. Linhas com zero ficam de fora. */
export function frasesAoRemover(a: AoRemoverMembro): string[] {
  const f: string[] = [];
  const n = a.escalasFuturas.length;
  if (n) f.push(`Sai de ${conta(n, 'encontro marcado', 'encontros marcados')}: a vaga fica aberta`);
  if (a.ministerios.length) f.push(`Sai ${a.ministerios.length === 1 ? 'do ministério' : 'dos ministérios'} ${a.ministerios.join(', ')}`);
  if (a.lugaresFixos) f.push(`${conta(a.lugaresFixos, 'lugar fixo deixa', 'lugares fixos deixam')} de valer`);
  if (a.tarefas) f.push(`${conta(a.tarefas, 'tarefa fica', 'tarefas ficam')} sem responsável`);
  return f;
}

/** Criar um ministério parecido com outro: copia local, encontros, formação, vagas e tarefas padrão. */
export const DuplicarMinisterio = z.object({
  nome: z.string().trim().min(2).max(80),
  /** Leva também quem participa, com os instrumentos (lugares fixos e conversa não vão). */
  comPessoas: z.boolean().default(false),
});
export type DuplicarMinisterio = z.infer<typeof DuplicarMinisterio>;

/** Corpo da notificação de quem entra: o recado da liderança (curto) ou o texto padrão. */
export function corpoDeBoasVindas(boasVindas: string | null | undefined, padrao: string): string {
  const t = boasVindas?.replace(/\s+/g, ' ').trim();
  if (!t) return padrao;
  return t.length > 140 ? `${t.slice(0, 138).replace(/\s+\S*$/, '')}…` : t;
}

/** Mostrar o cartão de boas-vindas a quem entrou há até 14 dias. */
export function mostrarBoasVindas(desde: string | null | undefined, agora: Date): boolean {
  return !!desde && agora.getTime() - new Date(desde).getTime() <= 14 * 86_400_000;
}

/** Passar alguém de um ministério para outro (os instrumentos vão junto e somam aos que a pessoa já tinha lá). */
export const MoverDeMinisterio = z.object({ para: z.uuid() });
export type MoverDeMinisterio = z.infer<typeof MoverDeMinisterio>;
/** `escalasNaOrigem`: encontros futuros do ministério antigo em que a pessoa continua escalada (a liderança decide se tira). */
export const MovidoDeMinisterio = z.object({ ministerio: Ministerio, escalasNaOrigem: z.number().int() });
export type MovidoDeMinisterio = z.infer<typeof MovidoDeMinisterio>;
