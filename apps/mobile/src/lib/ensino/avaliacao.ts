import type { Exercicio } from '@mgb/contratos';

/*
 * Avaliação dos exercícios de teclado. Funções puras: recebem os toques (nota MIDI e
 * instante em ms) e devolvem o que mostrar e a nota de 0 a 100. A mesma lógica serve
 * para o teclado MIDI e para o tecladinho da tela.
 */

/** `tela`: veio do tecladinho da tela, onde não dá para segurar várias teclas com o mouse. */
export type Toque = { tipo: 'toque' | 'solta'; nota: number; t: number; tela?: boolean };

export interface Estado {
  /** Notas que o aluno deve tocar agora (para acender no tecladinho). */
  alvo: number[];
  /** Notas acertadas no passo atual (acorde montado até agora). */
  acertadas: number[];
  /** Última nota errada, para piscar em laranja. */
  errada: number | null;
  /** Passo atual / total (nota da sequência ou acorde da progressão). */
  passo: number;
  total: number;
  terminou: boolean;
  /** 0 a 100, quando terminou. */
  nota: number;
  /** Frase curta do que aconteceu, no tom do Tico. */
  retorno: string;
}

const NOMES = ['Dó', 'Dó#', 'Ré', 'Mi♭', 'Mi', 'Fá', 'Fá#', 'Sol', 'Lá♭', 'Lá', 'Si♭', 'Si'];
export const nomeNota = (n: number) => NOMES[((n % 12) + 12) % 12]!;

/** Tolerância para considerar notas de um acorde "juntas". */
const JANELA_ACORDE_MS = 150;

/** Passos de notas ou de acordes: cada passo é um conjunto de notas que precisam soar juntas. */
function passosDe(ex: Exercicio): number[][] {
  switch (ex.tipo) {
    case 'notas': return ex.notas.map((n) => [n]);
    case 'acorde': return [ex.notas];
    case 'progressao': return ex.acordes.map((a) => a.notas);
    default: return [];
  }
}

/**
 * Notas, acordes e progressões. Erro = nota fora do passo atual.
 * Num acorde, as notas certas precisam chegar dentro de 150 ms umas das outras;
 * se chegarem espalhadas, o passo conta, mas com desconto.
 */
export function avaliarSequencia(ex: Exercicio, toques: Toque[]): Estado {
  const passos = passosDe(ex);
  let passo = 0;
  let erros = 0;
  let espalhados = 0;
  let errada: number | null = null;
  let retorno = '';
  const presas = new Map<number, number>(); // nota → instante em que foi tocada
  let peloTeclado = false; // passo montado no tecladinho da tela: não exige notas juntas

  for (const tq of toques) {
    if (passo >= passos.length) break;
    if (tq.tipo === 'solta') { if (!tq.tela) presas.delete(tq.nota); continue; }
    const alvo = passos[passo]!;
    if (!alvo.includes(tq.nota)) {
      erros++;
      errada = tq.nota;
      retorno = `Essa foi ${nomeNota(tq.nota)}. Procure ${alvo.map(nomeNota).join(', ')}.`;
      continue;
    }
    errada = null;
    presas.set(tq.nota, tq.t);
    if (tq.tela) peloTeclado = true;
    const tempos = alvo.map((n) => presas.get(n));
    if (tempos.every((x) => x !== undefined)) {
      const espalhou = !peloTeclado && alvo.length > 1 && Math.max(...(tempos as number[])) - Math.min(...(tempos as number[])) > JANELA_ACORDE_MS;
      if (espalhou) espalhados++;
      retorno = espalhou ? 'Certo, mas as notas chegaram separadas. Aperte junto.' : 'Isso!';
      passo++;
      presas.clear();
      peloTeclado = false;
    } else {
      retorno = alvo.length > 1 ? 'Agora as outras notas do acorde.' : retorno;
    }
  }

  const terminou = passo >= passos.length;
  const atual = passos[Math.min(passo, passos.length - 1)] ?? [];
  const nota = terminou ? Math.max(0, Math.round(100 * passos.length / (passos.length + erros) - espalhados * 8)) : 0;
  return {
    alvo: terminou ? [] : atual,
    acertadas: terminou ? [] : atual.filter((n) => presas.has(n)),
    errada, passo, total: passos.length, terminou, nota, retorno,
  };
}

/** Resultado do exercício de ritmo: média do erro em ms e tendência (adiantar ou atrasar). */
export interface Ritmo { nota: number; erroMedioMs: number; tendenciaMs: number; acertos: number; retorno: string }

/**
 * Ritmo: compara cada toque com a batida mais perto. Batidas sem toque contam como erro de meio tempo.
 * Até 40 ms de erro médio vale 100; cada 4 ms a mais tira 1 ponto.
 */
export function avaliarRitmo(bpm: number, batidas: number, inicio: number, toques: Toque[], nota: number): Ritmo {
  const intervalo = 60_000 / bpm;
  const batidasEm = Array.from({ length: batidas }, (_, i) => inicio + i * intervalo);
  const usados = toques.filter((t) => t.tipo === 'toque' && t.nota === nota).map((t) => t.t);
  const erros: number[] = [];
  const sinais: number[] = [];
  let acertos = 0;
  for (const b of batidasEm) {
    let melhor: number | null = null;
    for (const t of usados) if (Math.abs(t - b) < intervalo / 2 && (melhor === null || Math.abs(t - b) < Math.abs(melhor - b))) melhor = t;
    if (melhor === null) erros.push(intervalo / 2);
    else { erros.push(melhor - b); sinais.push(melhor - b); acertos++; }
  }
  const erroMedioMs = Math.round(erros.reduce((s, e) => s + Math.abs(e), 0) / erros.length);
  const tendenciaMs = Math.round(sinais.reduce((s, e) => s + e, 0) / Math.max(1, sinais.length));
  const pontos = Math.max(0, Math.min(100, Math.round(100 - Math.max(0, erroMedioMs - 40) / 4)));
  const retorno = acertos < batidas / 2 ? 'Faltaram batidas. Toque em todo clique, mesmo errando.'
    : erroMedioMs <= 40 ? 'Cravado no tempo. Pode tocar com a banda.'
      : tendenciaMs < -25 ? `Você adiantou ${-tendenciaMs} ms em média. Respira e espera o clique.`
        : tendenciaMs > 25 ? `Você atrasou ${tendenciaMs} ms em média. Antecipe um tiquinho.`
          : `Erro médio de ${erroMedioMs} ms. Está perto, mais uma vez.`;
  return { nota: pontos, erroMedioMs, tendenciaMs, acertos, retorno };
}

/** Distância em cents entre a frequência cantada e a nota alvo, ignorando a oitava. */
export function centsDaNota(frequencia: number, alvoMidi: number): number {
  const midi = 69 + 12 * Math.log2(frequencia / 440);
  let d = (midi - alvoMidi) * 100;
  d = ((d % 1200) + 1200) % 1200;
  return d > 600 ? d - 1200 : d;
}

/** Canto: fatia do tempo cantado dentro da tolerância, por nota. */
export function avaliarCanto(amostrasPorNota: number[][], tolerancia: number): { nota: number; retorno: string; porNota: number[] } {
  const porNota = amostrasPorNota.map((cents) => {
    if (cents.length === 0) return 0;
    return Math.round(100 * cents.filter((c) => Math.abs(c) <= tolerancia).length / cents.length);
  });
  const nota = Math.round(porNota.reduce((s, n) => s + n, 0) / Math.max(1, porNota.length));
  const todas = amostrasPorNota.flat();
  const media = todas.length ? todas.reduce((s, c) => s + c, 0) / todas.length : 0;
  const retorno = todas.length === 0 ? 'Não ouvi nada. Confira se o microfone está liberado e cante mais perto.'
    : nota >= 85 ? 'Afinadíssimo. Sério, não tenho do que reclamar.'
      : media > 25 ? 'Ficou um pouco acima (sustenido). Relaxe a garganta e desça de leve.'
        : media < -25 ? 'Ficou um pouco abaixo (bemol). Apoie mais o ar e suba de leve.'
          : 'A nota balançou. Segure firme, com ar constante.';
  return { nota, retorno, porNota };
}
