import { z } from 'zod';
import { CenaLuz } from './luz.js';

/**
 * Músicas, versões e repertórios.
 * Regra de direitos: guardamos dados da música e links; nunca letra, cifra ou áudio copiado de outros sites.
 */

/** As três camadas do catálogo: "Nosso" (oficial), "Da comunidade" e "Da igreja". */
export const CamadaMusica = z.enum(['nosso', 'comunidade', 'igreja']);
export type CamadaMusica = z.infer<typeof CamadaMusica>;

/** Tom em texto curto: "G", "F#m", "Bb". */
export const Tom = z.string().trim().regex(/^[A-G](#|b)?m?$/, 'Tom inválido (exemplos: G, F#m, Bb)');

export const COMPASSOS = ['4/4', '3/4', '2/4', '6/8', '12/8', '5/4', '7/8'] as const;
export const Compasso = z.enum(COMPASSOS);

/** Momento do culto ou assunto da música, para achar rápido na hora de montar o repertório. */
export const TEMAS = ['adoracao', 'celebracao', 'ceia', 'oferta', 'oracao', 'cruz', 'espirito_santo', 'missoes', 'natal', 'pascoa', 'infantil', 'hino'] as const;
export const Tema = z.enum(TEMAS);
export type Tema = z.infer<typeof Tema>;

export const ServicoMusica = z.enum(['cifraclub', 'spotify', 'youtube', 'youtube_music', 'outro']);
export type ServicoMusica = z.infer<typeof ServicoMusica>;

/** Endereço https de verdade (javascript: e afins não passam). */
export const Link = z.url({ protocol: /^https$/, hostname: z.regexes.domain, error: 'Link inválido: use um endereço que comece com https://' }).max(500);
export const LinkMusica = z.object({ servico: ServicoMusica, url: Link });
export type LinkMusica = z.infer<typeof LinkMusica>;

/** Descobre o serviço pelo endereço do link. Nulo se não for um link https válido. */
export function servicoDoLink(url: string): ServicoMusica | null {
  if (!Link.safeParse(url).success) return null;
  const casa = new URL(url).hostname.toLowerCase();
  const de = (dominio: string) => casa === dominio || casa.endsWith(`.${dominio}`);
  if (casa === 'music.youtube.com') return 'youtube_music';
  if (de('youtube.com') || casa === 'youtu.be') return 'youtube';
  if (casa === 'open.spotify.com') return 'spotify';
  if (de('cifraclub.com.br') || de('cifraclub.com')) return 'cifraclub';
  return 'outro';
}

export const QUEM_TOCA = ['voz', 'violao', 'guitarra', 'teclado', 'baixo', 'bateria'] as const;
export type QuemToca = (typeof QUEM_TOCA)[number];

/** Um pedaço do mapa da canção: "Refrão, 2 vezes, só voz e bateria". Sem letra. */
export const ParteMapa = z.object({
  parte: z.string().trim().min(1).max(30),
  vezes: z.number().int().min(1).max(16).default(1),
  observacao: z.string().trim().max(120).optional(),
  /** Quantos compassos dura uma passada desta parte (sem contar as repetições). */
  compassos: z.number().int().min(1).max(64).optional(),
  /** Luz desta parte. Sem ela, o app sugere uma pela parte e pelo andamento. */
  cena: CenaLuz.optional(),
  /** Quem toca nesta parte. Sem isto, tocam todos. */
  tocam: z.array(z.enum(QUEM_TOCA)).min(1).max(QUEM_TOCA.length).optional(),
  /** Segundo em que a parte começa no primeiro vídeo do YouTube da versão. */
  noVideo: z.number().int().min(0).max(7200).optional(),
  /** Só no arranjo de um encontro: quantos semitons o tom sobe (ou desce) no começo desta parte, e dali em diante. */
  mudaTom: z.number().int().min(-6).max(6).optional(),
});
export type ParteMapa = z.infer<typeof ParteMapa>;

/** "sobe meio tom", "desce 1 tom e meio". Vazio quando o tom não muda. */
export function textoMudaTom(semitons: number | undefined): string {
  if (!semitons) return '';
  const n = Math.abs(semitons);
  const inteiros = Math.floor(n / 2);
  const quanto = n === 1 ? 'meio tom' : `${inteiros} ${inteiros === 1 ? 'tom' : 'tons'}${n % 2 ? ' e meio' : ''}`;
  return `${semitons > 0 ? 'sobe' : 'desce'} ${quanto}`;
}

/** "Verso · Refrão 3x (sobe 1 tom) · Ponte". */
export const mapaEscrito = (mapa: Pick<ParteMapa, 'parte' | 'vezes' | 'mudaTom'>[]) =>
  mapa.map((p) => `${p.parte}${p.vezes > 1 ? ` ${p.vezes}x` : ''}${p.mudaTom ? ` (${textoMudaTom(p.mudaTom)})` : ''}`).join(' · ');

/**
 * A versão com o arranjo de um encontro no lugar do mapa dela. A duração cadastrada é a da gravação:
 * se der para contar pelos compassos do arranjo, ela sai; se não, continua como aproximação.
 */
export function comArranjo<V extends { mapa: ParteMapa[]; bpm: number | null; duracaoSegundos: number | null }>(versao: V, arranjo: ParteMapa[] | null | undefined): V {
  if (!arranjo?.length) return versao;
  const daParaContar = !!versao.bpm && arranjo.every((p) => p.compassos);
  return { ...versao, mapa: arranjo, duracaoSegundos: daParaContar ? null : versao.duracaoSegundos };
}

const NOME_QUEM: Record<QuemToca, string> = { voz: 'voz', violao: 'violão', guitarra: 'guitarra', teclado: 'teclado', baixo: 'baixo', bateria: 'bateria' };
const juntar = (lista: readonly QuemToca[]) => lista.map((q) => NOME_QUEM[q]).join(', ').replace(/, ([^,]*)$/, ' e $1');

/** "Só voz e violão", ou "Sem bateria" quando falta pouca gente. Nulo quando tocam todos. */
export function quemToca(tocam: readonly QuemToca[] | undefined): string | null {
  const fora = QUEM_TOCA.filter((q) => !tocam?.includes(q));
  if (!tocam?.length || fora.length === 0) return null;
  return fora.length <= 2 ? `Sem ${juntar(fora)}` : `Só ${juntar(QUEM_TOCA.filter((q) => tocam.includes(q)))}`;
}

/** Tudo o que a banda precisa saber da parte numa linha: quem toca e a dinâmica. */
export const notaDaParte = (p: Pick<ParteMapa, 'tocam' | 'observacao' | 'mudaTom'>): string => [textoMudaTom(p.mudaTom), quemToca(p.tocam), p.observacao].filter(Boolean).join(' · ');

/** Pulsos de cada compasso no metrônomo. Nos compostos (6/8, 12/8) o BPM conta a semínima pontuada. */
export function pulsosDoCompasso(compasso: string | null): number {
  const [cima, baixo] = (compasso ?? '4/4').split('/').map(Number);
  return baixo === 8 && cima! % 3 === 0 ? cima! / 3 : cima!;
}

/** Quanto dura uma parte, em ms, com as repetições. Nulo se falta o BPM ou os compassos. */
export function msDaParte(p: Pick<ParteMapa, 'vezes' | 'compassos'>, bpm: number | null, compasso: string | null): number | null {
  return bpm && p.compassos ? (p.vezes * p.compassos * pulsosDoCompasso(compasso) * 60_000) / bpm : null;
}

const camposVersao = {
  /** Como a igreja chama a versão: "Ao vivo", "Acústica", "Do nosso jeito". */
  nome: z.string().trim().min(1).max(80),
  /** Quem gravou a versão de referência. */
  interprete: z.string().trim().max(120).nullable().default(null),
  tom: Tom.nullable().default(null),
  bpm: z.number().int().min(30).max(300).nullable().default(null),
  compasso: Compasso.nullable().default(null),
  duracaoSegundos: z.number().int().min(10).max(3600).nullable().default(null),
  /** Só o endereço: a API descobre o serviço. */
  links: z.array(Link).max(8).default([]),
  mapa: z.array(ParteMapa).max(40).default([]),
  observacoes: z.string().trim().max(1000).nullable().default(null),
};

export const SalvarVersao = z.object({
  ...camposVersao,
  /** A versão principal é a que entra no repertório quando ninguém escolhe outra. */
  principal: z.boolean().default(false),
});
export type SalvarVersao = z.input<typeof SalvarVersao>;

export const VersaoMusica = z.object({
  id: z.uuid(),
  nome: z.string(),
  interprete: z.string().nullable(),
  tom: z.string().nullable(),
  bpm: z.number().int().nullable(),
  compasso: z.string().nullable(),
  duracaoSegundos: z.number().int().nullable(),
  links: z.array(LinkMusica),
  mapa: z.array(ParteMapa),
  observacoes: z.string().nullable(),
  principal: z.boolean(),
  /** Falso = versão de referência que veio com a música da comunidade; a igreja não altera. */
  daIgreja: z.boolean(),
});
export type VersaoMusica = z.infer<typeof VersaoMusica>;

/** Quando a igreja tocou a música, pelos repertórios dos cultos e eventos (ensaio não conta). */
export const UsoMusica = z.object({
  ultimaVez: z.string().nullable(),
  /** Tom marcado no repertório da última vez. */
  ultimoTom: z.string().nullable(),
  /** Próximo culto ou evento em que ela já está no repertório. */
  proximaVez: z.string().nullable(),
  /** Em quantos cultos e eventos entrou nos últimos 180 dias. */
  vezesRecentes: z.number().int(),
});
export type UsoMusica = z.infer<typeof UsoMusica>;

/** Músicas que a igreja tocou no período (culto e evento; ensaio não conta), da mais tocada para a menos. */
export const RelatorioMusicas = z.object({
  de: z.string(), ate: z.string(),
  /** Quantos cultos e eventos do período tinham repertório. */
  cultos: z.number().int(),
  musicas: z.array(z.object({
    musicaId: z.uuid(), titulo: z.string(), autores: z.array(z.string()), origemDeclarada: z.string(),
    /** Em quantos cultos e eventos entrou. */
    vezes: z.number().int(), ultimaVez: z.string(), ultimoTom: z.string().nullable(),
  })),
});
export type RelatorioMusicas = z.infer<typeof RelatorioMusicas>;

/** Os cultos e eventos em que a música entrou, do mais novo ao mais antigo; os marcados vêm antes. Ensaio não conta. */
export const VezesDaMusica = z.object({
  itens: z.array(z.object({
    cultoId: z.uuid(), data: z.string(), titulo: z.string().nullable(), tom: z.string().nullable(),
    /** Nome da versão e primeiro nome de quem cantou. */
    versao: z.string().nullable(), canta: z.string().nullable(),
  })),
});
export type VezesDaMusica = z.infer<typeof VezesDaMusica>;

/** Quem da igreja pediu para tocar a música. Some quando ela entra num culto depois do pedido. */
export const SugestaoMusica = z.object({
  por: z.array(z.object({ nome: z.string(), recado: z.string().nullable() })),
  /** Quem fez o pedido à API também sugeriu. */
  minha: z.boolean(),
});
export type SugestaoMusica = z.infer<typeof SugestaoMusica>;
export const SugerirMusica = z.object({ recado: z.string().trim().max(200).transform((t) => t || null).nullable().default(null) });
export type SugerirMusica = z.input<typeof SugerirMusica>;

/** O que a pessoa escreveu para si sobre a música. Ninguém mais vê, nem a liderança. */
export const AnotacaoMusica = z.object({ musicaId: z.uuid(), texto: z.string() });
export type AnotacaoMusica = z.infer<typeof AnotacaoMusica>;
export const ListaAnotacoes = z.object({ itens: z.array(AnotacaoMusica) });
export type ListaAnotacoes = z.infer<typeof ListaAnotacoes>;
/** Texto vazio apaga a anotação. */
export const SalvarAnotacao = z.object({ texto: z.string().trim().max(2000) });
export type SalvarAnotacao = z.input<typeof SalvarAnotacao>;

/**
 * Onde a música está na igreja. "aprendendo": a banda ainda ensaia; "guardada": a igreja não toca mais, mas o
 * histórico fica. Sem situação = no repertório da igreja.
 */
export const SituacaoMusica = z.enum(['aprendendo', 'guardada']);
export type SituacaoMusica = z.infer<typeof SituacaoMusica>;
export const DefinirSituacao = z.object({ situacao: SituacaoMusica.nullable() });

export const Musica = z.object({
  id: z.uuid(),
  titulo: z.string(),
  autores: z.array(z.string()),
  camada: CamadaMusica,
  tomOriginal: z.string().nullable(),
  bpm: z.number().int().nullable(),
  temas: z.array(z.string()),
  origemDeclarada: z.string(),
  /** Versões da igreja do pedido (a principal primeiro) e, depois, a de referência da música pública. */
  versoes: z.array(VersaoMusica),
  /** Só vem nos pedidos feitos dentro de uma igreja. */
  uso: UsoMusica.optional(),
  sugestao: SugestaoMusica.nullable().optional(),
  situacao: SituacaoMusica.nullable().optional(),
  /** O tom em que cada pessoa cantou a música da última vez, pelos repertórios dos cultos. */
  tons: z.array(z.object({ membroId: z.uuid(), tom: z.string() })).optional(),
});
export type Musica = z.infer<typeof Musica>;

export const ListaMusicas = z.object({ itens: z.array(Musica) });
export type ListaMusicas = z.infer<typeof ListaMusicas>;

export const SalvarMusica = z.object({
  titulo: z.string().trim().min(1).max(160),
  autores: z.array(z.string().trim().min(1).max(120)).max(10).default([]),
  tomOriginal: Tom.nullable().optional(),
  bpm: z.number().int().min(30).max(300).nullable().optional(),
  temas: z.array(Tema).max(TEMAS.length).default([]),
  /** De onde veio a música (exigência de direitos): gravação, partitura, autor que liberou etc. */
  origemDeclarada: z.string().trim().min(3).max(300),
});
export type SalvarMusica = z.input<typeof SalvarMusica>;

export const CriarMusicaIgreja = SalvarMusica.extend({
  /** Primeira versão, criada junto e marcada como principal. */
  versao: z.object(camposVersao).optional(),
  /** As demais versões da mesma música. A principal continua sendo a primeira. */
  outrasVersoes: z.array(z.object(camposVersao)).max(20).optional(),
});
export type CriarMusicaIgreja = z.input<typeof CriarMusicaIgreja>;

/** A lista que a igreja já tem, de uma vez. Entram todas ou nenhuma. */
export const MAXIMO_LOTE_MUSICAS = 300;
export const CriarMusicasEmLote = z.object({ itens: z.array(CriarMusicaIgreja).min(1).max(MAXIMO_LOTE_MUSICAS) });
export type CriarMusicasEmLote = z.input<typeof CriarMusicasEmLote>;
export const MusicasCriadas = z.object({ ids: z.array(z.uuid()) });

/** Põe e tira o mesmo momento de várias músicas da igreja. Os outros momentos de cada uma ficam. */
export const MarcarMomentos = z.object({
  mudancas: z.array(z.object({
    tema: Tema,
    por: z.array(z.uuid()).max(1000).default([]),
    tirar: z.array(z.uuid()).max(1000).default([]),
  })).min(1).max(TEMAS.length),
});
export type MarcarMomentos = z.input<typeof MarcarMomentos>;
/** Quantas músicas mudaram de verdade. */
export const MomentosMarcados = z.object({ mudaram: z.number().int() });

/** Título, artista e versão lidos de um link colado, para preencher o cadastro. */
export const DadosDoLink = z.object({
  servico: ServicoMusica,
  url: z.string(),
  titulo: z.string().nullable(),
  interprete: z.string().nullable(),
  versao: z.string().nullable(),
});
export type DadosDoLink = z.infer<typeof DadosDoLink>;

/** Gravação achada na busca, para preencher o cadastro. Só dados: nunca letra, cifra ou áudio. */
export const MusicaEncontrada = z.object({
  titulo: z.string(), interprete: z.string().nullable(), versao: z.string().nullable(), duracaoSegundos: z.number().int().nullable(),
});
export type MusicaEncontrada = z.infer<typeof MusicaEncontrada>;
export const ListaMusicasEncontradas = z.object({ itens: z.array(MusicaEncontrada) });

// ---------- Repertórios ----------

export const ItemRepertorio = z.object({
  musicaId: z.uuid(),
  titulo: z.string(),
  tom: z.string().nullable(),
  ordem: z.number().int(),
  /** Versão escolhida para este repertório. Nula = a igreja não indicou. */
  versao: z.object({
    id: z.uuid(), nome: z.string(), interprete: z.string().nullable(), tom: z.string().nullable(),
    bpm: z.number().int().nullable(), compasso: z.string().nullable(), duracaoSegundos: z.number().int().nullable(),
    links: z.array(LinkMusica), mapa: z.array(ParteMapa), observacoes: z.string().nullable(),
  }).nullable(),
  /** Quem canta a música neste repertório. */
  canta: z.object({ id: z.uuid(), nome: z.string() }).nullable().optional(),
  /** Combinado só para este repertório: "começa só com voz", "emenda na próxima". O que vale sempre fica na versão. */
  recado: z.string().nullable().optional(),
  /** Ordem das partes só neste repertório. Só vem quando é diferente da versão; `versao.mapa` já vem com ela. */
  arranjo: z.array(ParteMapa).optional(),
  /** Número do hino no Cantor Cristão. Só vem quando a música tem. */
  hino: z.number().int().optional(),
});
export type ItemRepertorio = z.infer<typeof ItemRepertorio>;

/** Página do repertório para o músico de fora, que abre sem conta. Nulo sem repertório ou depois que o link venceu. */
export const LinkConvidado = z.object({ url: z.string().nullable() });
export type LinkConvidado = z.infer<typeof LinkConvidado>;

const HINO_NA_ORIGEM = /cantor crist[ãa]o,?\s*(?:n[ºo°.]*\s*)?(\d{1,3})(?!\d)/iu;

/** Número do hino no Cantor Cristão, lido da origem da música ("Cantor Cristão nº 15"). */
export function numeroNoHinario(origemDeclarada: string): number | null {
  const n = Number(HINO_NA_ORIGEM.exec(origemDeclarada)?.[1]);
  return n > 0 ? n : null;
}
export const nomeNoHinario = (numero: number) => `Cantor Cristão nº ${numero}`;

/** Onde dá para ouvir, do que abre sem conta para o que pede. Cifra e outros sites ficam só no app. */
const PARA_OUVIR: ServicoMusica[] = ['youtube', 'youtube_music', 'spotify'];

/** O repertório em texto simples (WhatsApp e e-mail): tom, quem canta, versão e um link para ouvir. */
export function linhasDoRepertorio(repertorio: ItemRepertorio[]): string[] {
  return [...repertorio].sort((a, b) => a.ordem - b.ordem).flatMap((m, i) => {
    const v = m.versao;
    const tom = m.tom ?? v?.tom;
    const linha = `${i + 1}. ${m.titulo}${tom ? ` (${tom})` : ''}${m.hino ? ` · ${nomeNoHinario(m.hino)}` : ''}${m.canta ? ` · ${m.canta.nome.split(' ')[0]} canta` : ''}`;
    const recado = [...(m.arranjo ? [`    🎼 ${mapaEscrito(m.arranjo)}`] : []), ...(m.recado ? [`    📝 ${m.recado}`] : [])];
    if (!v) return [linha, ...recado];
    const ouvir = PARA_OUVIR.map((s) => v.links.find((l) => l.servico === s)).find((l) => !!l);
    return [linha, `    ${v.interprete && v.interprete !== v.nome ? `${v.nome} · ${v.interprete}` : v.nome}`, ...recado, ...(ouvir ? [`    ▶ ${ouvir.url}`] : [])];
  });
}

export const MAXIMO_RECADO_MUSICA = 200;

const itens = z.array(z.object({
  musicaId: z.uuid(),
  versaoId: z.uuid().nullable().optional(),
  tom: z.string().trim().max(8).optional(),
  /** Membro da igreja que canta. */
  cantaId: z.uuid().nullable().optional(),
  /** Uma linha só: vai também na mensagem do grupo e no e-mail. */
  recado: z.string().trim().max(MAXIMO_RECADO_MUSICA).transform((t) => t.replace(/\s+/g, ' ')).nullable().optional(),
  /** Ordem das partes só neste repertório, no lugar do mapa da versão. Precisa de versão. Nulo = a da versão. */
  arranjo: z.array(ParteMapa).max(40).nullable().optional(),
})).max(30);

export const DefinirRepertorio = z.object({ itens });
export type DefinirRepertorio = z.infer<typeof DefinirRepertorio>;

export const SalvarRepertorio = z.object({ nome: z.string().trim().min(2).max(80), itens });
export type SalvarRepertorio = z.infer<typeof SalvarRepertorio>;

/** Repertório pronto (sem culto) ou o que já foi usado num culto; os dois servem de ponto de partida. */
export const Repertorio = z.object({
  id: z.uuid(),
  nome: z.string(),
  cultoId: z.uuid().nullable(),
  cultoData: z.string().nullable(),
  itens: z.array(ItemRepertorio),
});
export type Repertorio = z.infer<typeof Repertorio>;
export const ListaRepertorios = z.object({ itens: z.array(Repertorio) });
export type ListaRepertorios = z.infer<typeof ListaRepertorios>;
