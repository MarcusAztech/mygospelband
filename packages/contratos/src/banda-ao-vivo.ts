import { z } from 'zod';
import { notaDaParte, pulsosDoCompasso, type ItemRepertorio, type ParteMapa } from './musicas.js';

/*
 * Faixa guia e banda sincronizada. O andamento de uma música é um plano curto: em que hora começou a parte atual
 * e o que vem depois. Com o mesmo plano e o mesmo relógio, cada aparelho calcula sozinho o compasso em que a banda
 * está, sem receber nada a cada batida. Quem comanda faz a conta do plano novo e a API só repassa.
 * Todas as horas são em ms, no relógio do servidor.
 */

/** Uma passada de uma parte do mapa. "Refrão, 2 vezes" vira duas. */
export const ParteAndamento = z.object({
  nome: z.string().min(1).max(40),
  /** Nulo = o mapa não diz: a parte dura até alguém mandar seguir. */
  compassos: z.number().int().min(1).max(64).nullable(),
  observacao: z.string().max(200).optional(),
  /** Semitons que o tom muda no começo desta passada, para a banda saber antes de chegar nela. */
  mudaTom: z.number().int().min(-6).max(6).optional(),
  vez: z.number().int().min(1).max(16).optional(),
  de: z.number().int().min(2).max(16).optional(),
});
export type ParteAndamento = z.infer<typeof ParteAndamento>;

/** 40 partes no mapa, com até 16 vezes cada. */
const MAXIMO_DE_PARTES = 640;

export const Andamento = z.object({
  /** Ordem da música no repertório do culto. */
  musica: z.number().int().min(1).max(100),
  titulo: z.string().max(200),
  bpm: z.number().min(30).max(300),
  compasso: z.string().regex(/^(4\/4|3\/4|2\/4|6\/8|12\/8|5\/4|7\/8)$/),
  partes: z.array(ParteAndamento).min(1).max(MAXIMO_DE_PARTES),
  /** Hora do primeiro tempo da parte atual. A contagem vem antes. */
  inicio: z.number(),
  /** Compassos de contagem antes de `inicio`. Zero depois que a música andou. */
  contagem: z.number().int().min(0).max(4),
  parte: z.number().int().min(0),
  /** A parte que vem depois da atual. Igual ao número de partes = a música acaba. */
  proxima: z.number().int().min(0),
  /** Quando a passada atual não dura o que está no mapa. */
  compassosDesta: z.number().int().min(1).max(100_000).nullable(),
  /** Fica repetindo a parte atual até alguém soltar. */
  segurar: z.boolean(),
}).refine((a) => a.parte < a.partes.length && a.proxima <= a.partes.length, { message: 'Parte fora da música.' });
export type Andamento = z.infer<typeof Andamento>;

/** Quem comanda manda o plano inteiro. Nulo = parou. */
export const ComandarBanda = z.object({ andamento: Andamento.nullable() });
export type ComandarBanda = z.infer<typeof ComandarBanda>;

export const EstadoBanda = ComandarBanda.extend({
  /** Muda a cada comando. "0" = o servidor não sabe de nada (ninguém começou ou ele reiniciou), o que é diferente de parado. */
  versao: z.string(),
  /** Quem mandou o último comando. */
  por: z.object({ id: z.uuid(), nome: z.string() }).nullable(),
});
export type EstadoBanda = z.infer<typeof EstadoBanda>;

/** Hora do servidor em ms, para os aparelhos acertarem o relógio. */
export const Hora = z.object({ agora: z.number() });

// ---------- Contas ----------

function notaDaPassada(p: ParteMapa, passada: number): Pick<ParteAndamento, 'observacao' | 'mudaTom'> {
  const observacao = notaDaParte(passada ? { ...p, mudaTom: undefined } : p).slice(0, 200);
  return { ...(observacao ? { observacao } : {}), ...(p.mudaTom && !passada ? { mudaTom: p.mudaTom } : {}) };
}

/** Tempo para o comando chegar a todos: o que acontece antes disso já está decidido. */
export const MARGEM_MS = 300;
/** Folga antes da contagem, para os outros aparelhos pegarem o primeiro clique. */
const FOLGA_MS = 700;

export function partesDoAndamento(mapa: ParteMapa[]): ParteAndamento[] {
  // Sem mapa, a música é uma parte só, que vai até alguém parar.
  if (mapa.length === 0) return [{ nome: 'Música', compassos: null }];
  return mapa.flatMap((p) => Array.from({ length: p.vezes }, (_, i) => ({
    nome: p.parte, compassos: p.compassos ?? null,
    // O tom muda na primeira passada, e não de novo a cada repetição.
    ...notaDaPassada(p, i), ...(p.vezes > 1 ? { vez: i + 1, de: p.vezes } : {}),
  })));
}

export const msDoPulsoDe = (a: Pick<Andamento, 'bpm'>) => 60_000 / a.bpm;
export const msDoCompassoDe = (a: Pick<Andamento, 'bpm' | 'compasso'>) => msDoPulsoDe(a) * pulsosDoCompasso(a.compasso);

/** Começa a música, na parte escolhida, depois de um compasso de contagem (dois quando o compasso é curto). Nulo sem BPM. */
export function comecarAndamento(item: Pick<ItemRepertorio, 'ordem' | 'titulo' | 'versao'>, parte: number, agora: number): Andamento | null {
  const v = item.versao;
  if (!v?.bpm) return null;
  const partes = partesDoAndamento(v.mapa);
  const base = { bpm: v.bpm, compasso: v.compasso ?? '4/4' };
  const contagem = pulsosDoCompasso(base.compasso) < 3 ? 2 : 1;
  const de = Math.max(0, Math.min(partes.length - 1, parte));
  return {
    ...base, musica: item.ordem, titulo: item.titulo, partes, contagem, parte: de, proxima: de + 1, compassosDesta: null, segurar: false,
    inicio: agora + FOLGA_MS + contagem * msDoCompassoDe(base),
  };
}

export type Lugar =
  /** `faltam`: tempos até a música começar. */
  | { fase: 'contagem'; faltam: number; parte: number; pulso: number; fim: number }
  | {
    fase: 'tocando'; parte: number;
    /** Compasso dentro da parte e tempo dentro do compasso, contados do zero. */
    compasso: number; pulso: number;
    /** Quantos compassos esta passada tem; nulo = até alguém mandar seguir. */
    compassos: number | null;
    comeco: number; fim: number | null;
    /** A parte seguinte; igual ao número de partes = acaba. A mesma, quando está segurando. */
    depois: number;
  }
  | { fase: 'fim' };

/** Folga para a conta com vírgula não jogar o primeiro tempo no compasso anterior. */
const QUASE = 0.001;

export function ondeEsta(a: Andamento, agora: number): Lugar {
  const pulsoMs = msDoPulsoDe(a);
  const compassoMs = msDoCompassoDe(a);
  const pulsos = pulsosDoCompasso(a.compasso);
  const passou = agora - a.inicio + QUASE;
  if (passou < 0) {
    const n = Math.floor(passou / pulsoMs);
    return { fase: 'contagem', faltam: -n, parte: a.parte, pulso: ((n % pulsos) + pulsos) % pulsos, fim: a.inicio };
  }
  let parte = a.parte;
  let comeco = a.inicio;
  let depois = a.proxima;
  let compassos = a.compassosDesta ?? a.partes[parte]!.compassos;
  if (a.segurar) {
    if (compassos !== null) comeco += Math.floor((agora - comeco + QUASE) / (compassos * compassoMs)) * compassos * compassoMs;
    depois = parte;
  } else {
    while (compassos !== null && agora + QUASE >= comeco + compassos * compassoMs) {
      comeco += compassos * compassoMs;
      if (depois >= a.partes.length) return { fase: 'fim' };
      parte = depois;
      depois = parte + 1;
      compassos = a.partes[parte]!.compassos;
    }
  }
  const nesta = agora - comeco + QUASE;
  return {
    fase: 'tocando', parte, comeco, compassos, depois, fim: compassos === null ? null : comeco + compassos * compassoMs,
    compasso: Math.floor(nesta / compassoMs), pulso: Math.floor(nesta / pulsoMs) % pulsos,
  };
}

/** Hora em que a música acaba; nulo se alguém ainda precisa mandar seguir. */
export function fimDoAndamento(a: Andamento): number | null {
  if (a.segurar) return null;
  let total = a.compassosDesta ?? a.partes[a.parte]!.compassos;
  for (let i = a.proxima; i < a.partes.length && total !== null; i += 1) {
    const c = a.partes[i]!.compassos;
    total = c === null ? null : total + c;
  }
  return total === null ? null : a.inicio + total * msDoCompassoDe(a);
}

/** O mesmo andamento, contado a partir da parte que estará tocando quando o comando chegar a todos. */
function trazerParaAgora(a: Andamento, agora: number): { a: Andamento; tocando: Extract<Lugar, { fase: 'tocando' }> | null } | null {
  const l = ondeEsta(a, agora + MARGEM_MS);
  if (l.fase === 'fim') return null;
  if (l.fase === 'contagem') return { a, tocando: null };
  return {
    tocando: l,
    a: {
      ...a, inicio: l.comeco, contagem: 0, parte: l.parte, proxima: a.segurar ? a.proxima : l.depois,
      compassosDesta: l.comeco === a.inicio ? a.compassosDesta : null,
    },
  };
}

/** Quando a parte atual acabar, vai para `alvo`. Na parte sem tamanho, no próximo compasso que dê tempo de avisar. Nulo = a música já acabou. */
export function irParaParte(a: Andamento, alvo: number, agora: number): Andamento | null {
  const r = trazerParaAgora(a, agora);
  if (!r || alvo < 0 || alvo > a.partes.length) return null;
  if (!r.tocando) return alvo === a.partes.length ? null : { ...r.a, parte: alvo, proxima: alvo + 1, compassosDesta: null, segurar: false };
  const { compassos, comeco } = r.tocando;
  // Dois tempos de sobra: é o que a voz precisa para dizer o nome da parte antes de ela entrar.
  const quandoDer = agora + MARGEM_MS + 2 * msDoPulsoDe(a);
  const sair = () => Math.floor((quandoDer - comeco + QUASE) / msDoCompassoDe(a)) + 1;
  return { ...r.a, proxima: alvo, segurar: false, compassosDesta: compassos === null ? sair() : r.a.compassosDesta };
}

/** Segura a parte atual, repetindo, ou solta: ela termina a passada e a música segue. */
export function segurarParte(a: Andamento, segurar: boolean, agora: number): Andamento | null {
  const r = trazerParaAgora(a, agora);
  if (!r) return null;
  // Segurar uma parte sem tamanho desfaz o "seguir" que já tinha sido pedido.
  const semTamanho = a.partes[r.a.parte]!.compassos === null;
  return { ...r.a, segurar, compassosDesta: segurar && semTamanho ? null : r.a.compassosDesta };
}

export interface Pulso { em: number; forte: boolean; contagem: boolean }

/** Os cliques entre duas horas (a segunda não entra). Toda parte tem compassos inteiros, então a grade é uma só. */
export function pulsosEntre(a: Andamento, de: number, ate: number): Pulso[] {
  const pulsoMs = msDoPulsoDe(a);
  const pulsos = pulsosDoCompasso(a.compasso);
  const fim = fimDoAndamento(a);
  const saida: Pulso[] = [];
  for (let k = Math.max(-a.contagem * pulsos, Math.ceil((de - a.inicio) / pulsoMs - QUASE)); ; k += 1) {
    const em = a.inicio + k * pulsoMs;
    if (em >= ate - QUASE || (fim !== null && em >= fim - QUASE)) return saida;
    saida.push({ em, forte: k % pulsos === 0, contagem: k < 0 });
  }
}

/** O que a voz diz e a partir de que hora: um compasso antes da mudança. A chave muda quando a mudança muda. */
export function avisoDaVoz(a: Andamento, agora: number): { chave: string; em: number; ate: number; texto: string } | null {
  const l = ondeEsta(a, agora);
  if (l.fase === 'fim' || l.fim === null) return null;
  const alvo = l.fase === 'contagem' ? l.parte : l.depois;
  const texto = l.fase === 'tocando' && a.segurar ? 'Repete' : a.partes[alvo]?.nome ?? 'Termina';
  return { chave: `${Math.round(l.fim)}|${texto}`, em: l.fim - msDoCompassoDe(a), ate: l.fim, texto };
}
